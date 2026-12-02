import type { ContentKind } from '../../../services/admin-content-api'

type Field = { name: string; label: string; max: number; multiline?: boolean; optional?: boolean; list?: boolean }
const short = { name: 'shortDescription', label: 'Short description', max: 600, multiline: true }
const full = { name: 'detailedDescription', label: 'Full description', max: 12000, multiline: true }
const title = { name: 'title', label: 'Title', max: 160 }
const category = { name: 'category', label: 'Category', max: 100 }
export const modules: Record<ContentKind, { heading: string; singular: string; fields: Field[] }> = {
  destinations: { heading: 'Destinations', singular: 'destination', fields: [
    { name: 'name', label: 'Name', max: 160 }, { name: 'region', label: 'Region', max: 100 }, short, full,
    { name: 'travelSeason', label: 'Travel season', max: 300 },
    { name: 'attractions', label: 'Attractions (one per line)', max: 12040, list: true, optional: true, multiline: true },
  ] },
  experiences: { heading: 'Experiences', singular: 'experience', fields: [title, category, short, full] },
  journal: { heading: 'Travel Journal', singular: 'article', fields: [
    title, category, { name: 'excerpt', label: 'Excerpt', max: 600, multiline: true },
    { name: 'content', label: 'Article body', max: 40000, multiline: true },
    { name: 'seoTitle', label: 'SEO title', max: 100, optional: true },
    { name: 'seoDescription', label: 'SEO description', max: 200, optional: true, multiline: true },
  ] },
}
