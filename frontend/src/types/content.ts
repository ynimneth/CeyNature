export type Tour = {
  id: string
  slug: string
  title: string
  duration: string
  category: string
  description: string
  destinations: string[]
  highlights: string[]
  itinerary: string[]
  inclusions: string[]
  exclusions: string[]
  season: string
  accessibility: string
  travelStyle: string
  illustrative: boolean
}

export type Destination = {
  slug: string
  name: string
  region: string
  introduction: string
  attractions: string[]
  experiences: string[]
  season: string
}

export type Experience = {
  slug: string
  title: string
  description: string
  destinations: string[]
  tone: string
}

export type JournalPost = {
  slug: string
  title: string
  excerpt: string
  category: string
  readTime: string
}
