import { imageFor } from './photography'
import { useId, useState } from 'react'
import { ArrowUpRight, Check, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Destination, Experience, JournalPost, Tour } from '../types/content'

export function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>
}

export function ButtonLink({ to, children, secondary = false, className = '' }: { to: string; children: React.ReactNode; secondary?: boolean; className?: string }) {
  return <Link to={to} className={`journey-link inline-flex min-h-12 items-center justify-center gap-3 px-5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2 focus:ring-offset-forest ${secondary ? 'border border-gold/60 text-ivory hover:bg-ivory/10' : 'bg-lime text-forest hover:bg-white'} ${className}`}>{children}<ArrowUpRight size={16} aria-hidden="true" /></Link>
}

export function SectionHeading({ eyebrow, title, intro, light = false }: { eyebrow: string; title: string; intro?: string; light?: boolean }) {
  return <div className={`max-w-2xl ${light ? 'text-ivory' : 'text-forest'}`}><p className="eyebrow">{eyebrow}</p><h2 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">{title}</h2>{intro && <p className={`mt-5 max-w-xl leading-7 ${light ? 'text-ivory/70' : 'text-forest/70'}`}>{intro}</p>}</div>
}

// Original placeholder artwork. Keep IDs unique across cards and SSR hydration.
export function Landscape({ variant = 0 }: { variant?: number }) {
  const sky = useId()
  const colours = [
    ['#79a795', '#ffdb95', '#bb995e', '#698363', '#37685b'],
    ['#649793', '#ffebbc', '#83a793', '#4d8176', '#24564e'],
    ['#d78d66', '#ffe0a0', '#d59566', '#966758', '#4d5b4b'],
  ][variant % 3]
  return <svg viewBox="0 0 900 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="landscape">
    <defs><linearGradient id={sky} x2="0" y2="1">
      <stop stopColor={colours[0]} /><stop offset=".58" stopColor={colours[1]} />
    </linearGradient></defs>
    <path fill={`url(#${sky})`} d="M0 0H900V600H0Z" />
    <circle cx={variant ? 455 : 560} cy="181" r="81" fill="#fff2bc"/>
    <g fill="#fff6d6" opacity=".55">
      <path d="M252 147q104-15 150-5l141 6zM480 212q115-13 170-5l149 6zM330 191l94-6 69 6z"/>
    </g>
    <g stroke="#183f37" strokeWidth="2" fill="none" strokeLinecap="round">
      {[ [372,118], [406,105], [425,129], [343,143] ].map(([x,y]) =>
        <path key={x} transform={`translate(${x} ${y}) rotate(-12)`} d="M0 0q8-2 12 6Q16 0 24 0"/>)}
    </g>
    <path fill={colours[2]} d="M0 270L182 162L331 263L421 218L459 233L522 254L590 224L642 190L682 205L720 189L900 127V600H0Z"/>
    <path fill={colours[3]} d="M0 202L183 177Q270 220 368 247T565 307L660 267L732 232L778 241L900 175V600H0Z"/>
    <path fill={colours[4]} d="M0 295Q145 215 255 267T468 339Q560 374 691 294T900 247V600H0Z"/>
    <path fill="#a7b894" d="M135 354Q311 305 482 389T900 320V600H0Z"/>
    {variant % 3 === 0 ? <g transform="rotate(-5 520 360)">
      <path fill="#624c38" d="M182 324h610v30H182z"/>
      {Array.from({length:9}, (_,i) => <g key={i} transform={`translate(${190+i*66} 348)`}>
        <path fill="#76583e" d="M0 0h67v190H53V40C53 0 8 0 8 40V190H0Z"/>
        <path fill="#c69c69" d="M0 0h66v180H60V41C60 -3 6 -3 6 41V180H0Z"/>
      </g>)}
      <path fill="#e2bb80" d="M182 328h610v14H182z"/>
      {[370,444,518].map(x=><g key={x} transform={`translate(${x} 301)`}>
        <rect width="72" height="22" rx="4" fill="#9d4127"/>
        <path d="M0 3h72M0 16h72" stroke="#ffcc7d" strokeWidth="3"/>
        <path d="M5 10h64" stroke="#173e36" strokeWidth="7" strokeDasharray="8 3"/>
      </g>)}
    </g> : <g fill="#f8dc93"><path d="M241 392h307l-84 5zM365 418h288l-90 6zM282 441h223l-124 5z"/></g>}
    <path fill="#245849" d="M0 300Q229 312 342 421T900 374V600H0Z"/>
    <path fill="#153f35" d="M0 540Q370 525 544 448T900 308V600H0Z"/>
    <g fill="#092e28">
      {[ [790,495,1], [688,570,.67], [170,494,.8] ].map(([x,y,s]) =>
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0Q-35-152 -76-314Q-20-178 25 0Z"/>
          {[-103,-73,-44,-8,25,58,89,126].map(angle=>
            <g key={angle} transform={`translate(-74 -308) rotate(${angle})`}>
              <path d="M0 0Q67-94 140-13Q80-66 0 0"/>
              <path d="M8-10l16 25-6-23 16 16-8-28 20 23-7-31L55-6l-4-29 16 27-4-32 14 31-1-31 16 30-3-29 18 33-6-30 22 34-8-25 23 25-15-27Q70-71 8-10"/>
            </g>)}
        </g>)}
      <path d="M0 456Q278 403 480 540Q650 470 900 421V600H0Z"/>
    </g>
  </svg>
}

function variantFor(label: string) {
  return [...label].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 3
}

export function TravelImage({ placement, label, className = '', priority = false, sizes }: {
  placement: string
  label: string
  className?: string
  priority?: boolean
  sizes?: string
}) {
  const photo = imageFor(placement)
  const [failed, setFailed] = useState<string>()
  if (!photo || failed === photo.large) return <AssetPlaceholder label={label} className={className} />
  return <div className={`travel-photo ${className}`}>
    <img alt={photo.alt} src={photo.large} width={photo.width} height={Math.round(photo.width * .667)}
      srcSet={`${photo.small} 720w, ${photo.large} ${photo.width}w`}
      sizes={sizes ?? '(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 400px'}
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(photo.large)} />
  </div>
}

function AssetPlaceholder({ label, className = '', tone = 'forest' }: { label: string; className?: string; tone?: 'forest' | 'gold' | 'nature' | 'ivory' }) {
  return <div className={`asset-placeholder asset-${tone} ${className}`} role="img" aria-label={`${label}. Temporary placeholder; approved photography required before launch.`}><Landscape variant={variantFor(label)} /><span>Illustration · Photo pending</span></div>
}

export function TourCard({ tour }: { tour: Tour }) {
  return <article className="tour-card group overflow-hidden bg-white"><TravelImage placement={tour.slug} label={tour.title} className="aspect-[4/3] transition duration-500 group-hover:scale-[1.02]" /><div className="p-6"><div className="flex justify-between gap-4 text-xs uppercase tracking-[0.15em] text-nature"><span>{tour.category}</span><span>{tour.duration}</span></div><h3 className="mt-4 font-display text-3xl">{tour.title}</h3><p className="mt-3 text-sm leading-6 text-forest/70">{tour.description}</p><Link className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-forest underline decoration-gold decoration-2 underline-offset-4" to={`/tours/${tour.slug}`}>View draft journey <ArrowUpRight size={15} aria-hidden="true" /></Link></div></article>
}

export function DestinationCard({ destination }: { destination: Destination }) {
  return <Link to={`/destinations/${destination.slug}`} className="place-card group block focus:outline-none focus:ring-2 focus:ring-gold"><TravelImage placement={destination.slug} label={destination.name} sizes="(max-width: 767px) 100vw, 65vw" className="aspect-[5/3]" /><div className="mt-5 flex items-start justify-between gap-5"><div><p className="eyebrow">{destination.region}</p><h3 className="mt-2 font-display text-3xl transition group-hover:text-nature">{destination.name}</h3></div><MapPin className="mt-2 shrink-0 text-forest" size={20} aria-hidden="true" /></div><p className="mt-3 text-sm leading-6 text-forest/70">{destination.introduction}</p></Link>
}

export function ExperienceCard({ experience }: { experience: Experience }) {
  return <Link to={`/experiences/${experience.slug}`} className="experience-card group block p-6 text-ivory transition hover:bg-ivory/10 focus:outline-none focus:ring-2 focus:ring-gold"><TravelImage placement={experience.slug} label={experience.title} className="mb-6 aspect-[5/3]" /><p className="eyebrow text-gold">{experience.tone}</p><h3 className="mt-4 font-display text-3xl">{experience.title}</h3><p className="mt-3 text-sm leading-6 text-ivory/70">{experience.description}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">Explore <ArrowUpRight size={15} aria-hidden="true" /></span></Link>
}

export function JournalCard({ post }: { post: JournalPost }) {
  return <Link to={`/blog/${post.slug}`} className="journal-card group block border-t border-forest/20 pt-5 focus:outline-none focus:ring-2 focus:ring-gold"><TravelImage placement={post.slug} label={post.title} className="mb-5 aspect-[16/9]" /><div className="flex justify-between gap-4 text-xs uppercase tracking-[0.15em] text-nature"><span>{post.category}</span><span>{post.readTime}</span></div><h3 className="mt-4 font-display text-3xl transition group-hover:text-nature">{post.title}</h3><p className="mt-3 text-sm leading-6 text-forest/70">{post.excerpt}</p></Link>
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <div className="travel-notice flex gap-3 bg-sage p-4 text-sm leading-6 text-forest"><Check className="mt-1 shrink-0 text-nature" size={17} aria-hidden="true" /><p>{children}</p></div>
}

export function DataState({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <div className="travel-state bg-sage p-8 text-sm text-forest" role="status">Loading draft content…</div>
  if (error) return <div className="travel-state bg-red-50 p-8 text-sm text-red-900" role="alert">{error} Refresh the page to retry.</div>
  return null
}
