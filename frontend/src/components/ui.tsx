import { ArrowUpRight, Check, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Destination, Experience, JournalPost, Tour } from '../types/content'

export function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>
}

export function ButtonLink({ to, children, secondary = false, className = '' }: { to: string; children: React.ReactNode; secondary?: boolean; className?: string }) {
  return <Link to={to} className={`inline-flex min-h-12 items-center justify-center gap-3 px-5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2 focus:ring-offset-forest ${secondary ? 'border border-gold/60 text-ivory hover:bg-ivory/10' : 'bg-gold text-forest hover:bg-[#e2c17d]'} ${className}`}>{children}<ArrowUpRight size={16} aria-hidden="true" /></Link>
}

export function SectionHeading({ eyebrow, title, intro, light = false }: { eyebrow: string; title: string; intro?: string; light?: boolean }) {
  return <div className={`max-w-2xl ${light ? 'text-ivory' : 'text-forest'}`}><p className="eyebrow">{eyebrow}</p><h2 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">{title}</h2>{intro && <p className={`mt-5 max-w-xl leading-7 ${light ? 'text-ivory/70' : 'text-forest/70'}`}>{intro}</p>}</div>
}

export function AssetPlaceholder({ label, className = '', tone = 'forest' }: { label: string; className?: string; tone?: 'forest' | 'gold' | 'nature' | 'ivory' }) {
  return <div className={`asset-placeholder asset-${tone} ${className}`} role="img" aria-label={`${label}. Temporary placeholder; approved photography required before launch.`}><span className="max-w-[15rem] text-center text-xs uppercase tracking-[0.18em]">{label}<br /><small className="mt-2 block normal-case tracking-normal opacity-70">Photography placeholder — owner/licensed asset required</small></span></div>
}

export function TourCard({ tour }: { tour: Tour }) {
  return <article className="group overflow-hidden border border-forest/15 bg-ivory"><AssetPlaceholder label={tour.title} tone="nature" className="aspect-[4/3] transition duration-500 group-hover:scale-[1.02]" /><div className="p-6"><div className="flex justify-between gap-4 text-xs uppercase tracking-[0.15em] text-nature"><span>{tour.category}</span><span>{tour.duration}</span></div><h3 className="mt-4 font-display text-3xl">{tour.title}</h3><p className="mt-3 text-sm leading-6 text-forest/70">{tour.description}</p><Link className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-forest underline decoration-gold decoration-2 underline-offset-4" to={`/tours/${tour.slug}`}>View draft journey <ArrowUpRight size={15} aria-hidden="true" /></Link></div></article>
}

export function DestinationCard({ destination }: { destination: Destination }) {
  return <Link to={`/destinations/${destination.slug}`} className="group block border-b border-forest/20 pb-5 focus:outline-none focus:ring-2 focus:ring-gold"><div className="flex items-start justify-between gap-5"><div><p className="eyebrow">{destination.region}</p><h3 className="mt-2 font-display text-3xl transition group-hover:text-nature">{destination.name}</h3></div><MapPin className="mt-2 text-gold" size={20} aria-hidden="true" /></div><p className="mt-3 text-sm leading-6 text-forest/70">{destination.introduction}</p></Link>
}

export function ExperienceCard({ experience }: { experience: Experience }) {
  return <Link to={`/experiences/${experience.slug}`} className="group block border border-ivory/20 p-6 text-ivory transition hover:bg-ivory/10 focus:outline-none focus:ring-2 focus:ring-gold"><p className="eyebrow text-gold">{experience.tone}</p><h3 className="mt-4 font-display text-3xl">{experience.title}</h3><p className="mt-3 text-sm leading-6 text-ivory/70">{experience.description}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold">Explore <ArrowUpRight size={15} aria-hidden="true" /></span></Link>
}

export function JournalCard({ post }: { post: JournalPost }) {
  return <Link to={`/blog/${post.slug}`} className="group block border-t border-forest/20 pt-5 focus:outline-none focus:ring-2 focus:ring-gold"><div className="flex justify-between gap-4 text-xs uppercase tracking-[0.15em] text-nature"><span>{post.category}</span><span>{post.readTime}</span></div><h3 className="mt-4 font-display text-3xl transition group-hover:text-nature">{post.title}</h3><p className="mt-3 text-sm leading-6 text-forest/70">{post.excerpt}</p></Link>
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <div className="flex gap-3 border border-gold/50 bg-gold/10 p-4 text-sm leading-6 text-forest"><Check className="mt-1 shrink-0 text-nature" size={17} aria-hidden="true" /><p>{children}</p></div>
}

export function DataState({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <div className="border border-forest/15 p-8 text-sm text-forest/65" role="status">Loading draft content…</div>
  if (error) return <div className="border border-red-900/30 bg-red-50 p-8 text-sm text-red-900" role="alert">{error} Refresh the page to retry.</div>
  return null
}
