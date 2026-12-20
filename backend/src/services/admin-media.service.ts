import { constants } from 'node:fs'
import { checkVolume } from '../config/volume.ts'
import { lstat, mkdir, open, realpath, readdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import sharp from 'sharp'
import { getPrismaClient } from './prisma.ts'
import { env } from '../config/env.ts'
import { Prisma } from '../generated/prisma/client.ts'
import { TourError } from './admin-tour.service.ts'

const select = { id:true, originalName:true, sourceMimeType:true, byteSize:true, width:true, height:true,
  altText:true, caption:true, credit:true, rights:true, createdAt:true, updatedAt:true, archivedAt:true,
  _count:{select:{tours:true,destinations:true,experiences:true,blogPosts:true}} } as const
type Metadata = {altText:string;caption?:string|null;credit?:string|null;rights?:string|null}
export const attachmentTarget = { tours:'Tour', destinations:'Destination', experiences:'Experience', journal:'BlogPost' } as const
const bad = (message:string) => new TourError(400,'MEDIA_INVALID',message)
const missing = () => new TourError(404,'MEDIA_NOT_FOUND','Media asset not found.')
const busy = () => new TourError(409,'MEDIA_CONFLICT','This media asset changed or is unavailable.')

function sourceType(buffer: Buffer) {
  if(buffer.length<12) throw bad('The file is not a supported raster image.')
  if(buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) {
    for(let i=8;i+12<=buffer.length;){
      if(buffer.toString('ascii',i+4,i+8)==='acTL') throw bad('Animated images are unavailable.')
      i+=12+buffer.readUInt32BE(i)
    }
    return 'image/png'
  }
  if(buffer[0]===255&&buffer[1]===216&&buffer[2]===255) return 'image/jpeg'
  if(buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP') {
    for(let i=12;i+8<=buffer.length;){
      if(['ANIM','ANMF'].includes(buffer.toString('ascii',i,i+4))) throw bad('Animated images are unavailable.')
      const size=buffer.readUInt32LE(i+4)
      i+=8+size+(size%2)
    }
    return 'image/webp'
  }
  throw bad('Choose a JPEG, PNG or WebP raster image.')
}

async function render(buffer: Buffer) {
  const mime=sourceType(buffer)
  try {
    const image=sharp(buffer,{limitInputPixels:env.MEDIA_MAX_IMAGE_PIXELS,failOn:'warning',pages:1})
    const meta=await image.metadata()
    const expected={ 'image/png':'png','image/jpeg':'jpeg','image/webp':'webp' } as const
    if(meta.format!==expected[mime] || !meta.width || !meta.height || meta.width>8192 || meta.height>8192 ||
      meta.width*meta.height>env.MEDIA_MAX_IMAGE_PIXELS || (meta.pages??1)>1) throw bad('Image dimensions or format are unsupported.')
    const display=await image.clone().autoOrient().resize(2400,2400,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer({resolveWithObject:true})
    const thumb=await image.clone().autoOrient().resize(400,400,{fit:'inside',withoutEnlargement:true}).webp({quality:75}).toBuffer()
    return {mime,display,thumb}
  }catch(error){
    if(error instanceof TourError) throw error
    throw bad('The image is malformed or exceeds decoding limits.')
  }
}

const isWithin=(parent:string,child:string)=>{
  const value=relative(parent,child)
  return value===''||(!value.startsWith('..')&&!isAbsolute(value))
}

export function createMediaService(client=getPrismaClient, directory=env.MEDIA_STORAGE_DIR) {
  const root=resolve(directory)
  const privateWorkspace=resolve('.media-storage')
  const workspace=resolve('.')
  if(isWithin(root,workspace) || (isWithin(workspace,root)&&!isWithin(privateWorkspace,root))) {
    throw new Error('Media storage must be outside the project or under the private media directory.')
  }
  async function checkRoot(){
    checkVolume()
    const chain:string[]=[]
    for(let dir=root;dirname(dir)!==dir;dir=dirname(dir)) chain.unshift(dir)
    for(const dir of chain){
      const info=await lstat(dir).catch(async(error:NodeJS.ErrnoException)=>{
        if(env.proxies.length || error.code!=='ENOENT')throw error
        await mkdir(dir,{mode:0o700}).catch((failure:NodeJS.ErrnoException)=>{
          if(failure.code!=='EEXIST')throw failure
        })
        return lstat(dir)
      })
      if(!info.isDirectory()||info.isSymbolicLink())throw new Error('Media directory is unsafe.')
    }
    if(!isWithin(root,await realpath(root)) || !isWithin(await realpath(root),root)) throw new Error('Media directory identity changed.')
  }
  const file=(key:string,variant:'display'|'thumb')=>{
    if(!/^[a-f0-9]{32}$/.test(key)) throw new Error('Invalid storage key.')
    return join(root,key+'-'+variant+'.webp')
  }
  const normalizeName=(name:string)=>Array.from(name, character =>
    character.charCodeAt(0)<32 || character.charCodeAt(0)===127 || '<>:"/\\|?*'.includes(character)
      ? '_' : character).join('').trim().slice(0,180)||'Image'
  const lock=(tx:Prisma.TransactionClient,id:string)=>tx.$queryRaw`SELECT id FROM "MediaAsset" WHERE id=${id} FOR UPDATE`

  return {
    async list(search:string,status:'active'|'archived'|'all',format:string|undefined,sort:'newest'|'name',page:number,limit:number) {
      const where:Prisma.MediaAssetWhereInput={
        archivedAt:status==='all'?undefined:status==='active'?null:{not:null},sourceMimeType:format,
        OR:search?[{originalName:{contains:search,mode:'insensitive'}},{altText:{contains:search,mode:'insensitive'}}]:undefined,
      }
      const db=client()
      const [data,total]=await db.$transaction([
        db.mediaAsset.findMany({where,select,skip:(page-1)*limit,take:limit,
          orderBy:[sort==='name'?{originalName:'asc'}:{createdAt:'desc'},{id:'asc'}]}),
        db.mediaAsset.count({where}),
      ],{isolationLevel:'RepeatableRead'})
      return {data,total}
    },
    async detail(id:string) {
      const item=await client().mediaAsset.findUnique({where:{id},select})
      if(!item)throw missing()
      return item
    },
    async upload(input:Buffer,name:string,metadata:Metadata,actorId:string) {
      const result=await render(input)
      await checkRoot()
      const storageKey=randomBytes(16).toString('hex')
      const paths:[string,Buffer][]=[
        [file(storageKey,'display'),result.display.data],[file(storageKey,'thumb'),result.thumb],
      ]
      const written:string[]=[]
      try {
        return await client().$transaction(async tx=>{
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(17482561, 2)`
          // Count physical bytes as well as pending or orphaned derivatives.
          let bytes=0
          for(const name of await readdir(root)){
            const info=await lstat(join(root,name))
            if(info.isSymbolicLink()||!info.isFile())throw new Error('Unexpected item in media storage.')
            bytes+=info.size
          }
          if(bytes+result.display.data.length+result.thumb.length>env.MEDIA_STORAGE_MAX_BYTES) {
            throw new TourError(409,'MEDIA_QUOTA','Private media storage has reached its quota.')
          }
          for(const [path,content] of paths){
            const handle=await open(path,'wx',0o600)
            written.push(path)
            try{await writeFile(handle,content)}finally{await handle.close()}
          }
          const asset=await tx.mediaAsset.create({data:{...metadata,storageKey,originalName:normalizeName(name),
            sourceMimeType:result.mime,byteSize:result.display.data.length,thumbnailByteSize:result.thumb.length,
            width:result.display.info.width,height:result.display.info.height,uploadedById:actorId},select})
          await tx.auditLog.create({data:{actorId,action:'MEDIA_UPLOADED',entityType:'MediaAsset',entityId:asset.id}})
          return asset
        })
      }catch(error){
        // Keep files if an ambiguous database failure leaves a committed row.
        const committed=await client().mediaAsset.findUnique({where:{storageKey},select:{id:true}}).catch(()=>undefined)
        if(committed===null){
          const cleanup=await Promise.allSettled(written.map(path=>unlink(path)))
          if(cleanup.some(item=>item.status==='rejected'))console.error('Private media cleanup incomplete.')
        }else if(written.length&&!committed)console.error('Private media reconciliation required.')
        throw error
      }
    },
    async image(id:string,variant:'display'|'thumb'){
      const row=await client().mediaAsset.findUnique({where:{id},select:{storageKey:true,byteSize:true,thumbnailByteSize:true}})
      if(!row)throw missing()
      await checkRoot()
      const path=file(row.storageKey,variant)
      const info=await lstat(path).catch(()=>null)
      if(!info?.isFile()||info.isSymbolicLink()||!isWithin(root,await realpath(path)))throw missing()
      const handle=await open(path,constants.O_RDONLY | (process.platform==='win32'?0:constants.O_NOFOLLOW))
      try {
        const actual=await handle.stat()
        if(!actual.isFile()||actual.dev!==info.dev||actual.ino!==info.ino||
          actual.size!==(variant==='thumb'?row.thumbnailByteSize:row.byteSize))throw missing()
        return await handle.readFile()
      }finally{await handle.close()}
    },
    change(id:string,version:string,actorId:string,operation:'edit'|'archive'|'restore',metadata?:Metadata){
      return client().$transaction(async tx=>{
        await lock(tx,id)
        const row=await tx.mediaAsset.findUnique({where:{id},select})
        if(!row)throw missing()
        if(row.updatedAt.toISOString()!==version || (operation==='restore')!==Boolean(row.archivedAt))throw busy()
        if(operation==='archive'&&Object.values(row._count).some(Boolean)){
          throw new TourError(409,'MEDIA_IN_USE','Clear the content references before archiving this asset.')
        }
        const result=await tx.mediaAsset.update({where:{id},select,data:{...metadata,
          archivedAt:operation==='archive'?new Date():operation==='restore'?null:undefined,
          updatedAt:new Date(Math.max(Date.now(),row.updatedAt.getTime()+1))}})
        await tx.auditLog.create({data:{actorId,action:operation==='edit'?'MEDIA_UPDATED':operation==='archive'?'MEDIA_ARCHIVED':'MEDIA_RESTORED',entityType:'MediaAsset',entityId:id}})
        return result
      })
    },
    attachment(kind:keyof typeof attachmentTarget,id:string,mediaId:string|null,version:string,actorId:string){
      const table=Prisma.raw('"'+attachmentTarget[kind]+'"')
      return client().$transaction(async tx=>{
        if(mediaId){
          await lock(tx,mediaId)
          const asset=await tx.mediaAsset.findUnique({where:{id:mediaId},select:{archivedAt:true}})
          if(!asset||asset.archivedAt)throw busy()
        }
        const at=new Date(version)
        const next=new Date(Math.max(Date.now(),at.getTime()+1))
        const updated=await tx.$executeRaw`UPDATE ${table} SET "coverMediaId"=${mediaId},"updatedAt"=${next}
          WHERE id=${id} AND "updatedAt"=${at} AND "publicationStatus"='DRAFT'`
        if(!updated)throw new TourError(409,'CONTENT_CONFLICT','This draft changed or is unavailable. Refresh and try again.')
        await tx.auditLog.create({data:{actorId,action:'MEDIA_COVER_UPDATED',entityType:attachmentTarget[kind],entityId:id}})
        return {coverMediaId:mediaId,updatedAt:next}
      })
    },
    async reconcile(){
      await checkRoot()
      return client().$transaction(async tx=>{
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(17482561, 2)`
        const rows=await tx.mediaAsset.findMany({select:{storageKey:true}})
        const expected=new Set(rows.flatMap(({storageKey})=>[storageKey+'-display.webp',storageKey+'-thumb.webp']))
        const actual=new Set<string>()
        let unsafe=0
        for(const leaf of await readdir(root)){
          const info=await lstat(join(root,leaf))
          if(info.isSymbolicLink()||!info.isFile())unsafe++
          else actual.add(leaf)
        }
        return {missing:[...expected].filter(name=>!actual.has(name)).length,
          untracked:[...actual].filter(name=>!expected.has(name)).length,unsafe}
      })
    },
  }
}
