import { z } from 'zod'
import { listInput, version } from './admin-tour.validators.ts'

export const contentKinds = ['destinations', 'experiences', 'journal'] as const
export type ContentKind = typeof contentKinds[number]
const text = (max: number) => z.string().trim().min(1).max(max)
const slug = text(100).toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const seo = (max: number) => text(max).nullable()
const definitions = {
  destinations: { name: text(160), region: text(100), shortDescription: text(600),
    detailedDescription: text(12000), travelSeason: text(300), attractions: z.array(text(300)).max(40) },
  experiences: { title: text(160), category: text(100), shortDescription: text(600), detailedDescription: text(12000) },
  journal: { title: text(160), category: text(100), excerpt: text(600),
    content: z.string().max(40000).refine(value => value.trim().length > 0, 'Article body is required.'),
    seoTitle: seo(100), seoDescription: seo(200) },
}

export const contentListInput = listInput.extend({ sort: z.enum(['updated', 'title']).default('updated') })
export type ContentListInput = z.infer<typeof contentListInput>
export const contentCreateInput = (kind: ContentKind) => z.strictObject({ ...definitions[kind], slug })
export const contentEditInput = (kind: ContentKind) => z.strictObject(definitions[kind]).partial()
  .extend(version.shape).refine(value => Object.keys(value).length > 1, 'Provide a field to update.')
