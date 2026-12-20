import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { z } from 'zod'
import { Container, Notice } from '../components/ui'
import { fetchDestination, fetchDestinations, fetchExperience, fetchExperiences, fetchPost, fetchJournal, fetchTour, fetchTours } from '../services/api'
import { usePublicData } from '../hooks/use-public-data'

import * as Views from './ShowcaseViews'
import { PageIntro } from './ShowcaseViews'
export { AboutPage, ContactPage, LegalPage, NotFoundPage } from './ShowcaseViews'

export function HomePage() {
  const tours = usePublicData(fetchTours)
  const places = usePublicData(fetchDestinations)
  const posts = usePublicData(fetchJournal)
  const experiences = usePublicData(fetchExperiences)
  function status(result: { loading: boolean; error?: string; data?: { data: unknown[] } }, name: string) {
    if (result.loading) return `Loading ${name}…`
    if (result.error) return 'This collection is temporarily unavailable. Refresh to retry.'
    if (!result.data?.data.length) return `Our ${name} are awaiting publication.`
  }
  return <Views.HomeView tours={tours.data?.data ?? []} destinations={places.data?.data ?? []}
    journalPosts={posts.data?.data ?? []} experiences={experiences.data?.data ?? []}
    states={{
      tours: status(tours, 'journeys'), places: status(places, 'destination guides'),
      experiences: status(experiences, 'experiences'), journal: status(posts, 'journal articles'),
    }} />
}

export function ToursPage() {
  const choices = usePublicData(fetchTours)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [duration, setDuration] = useState('All')
  const [destination, setDestination] = useState('All')
  const state = usePublicData((signal) => fetchTours(signal, {
    query,
    category: category === 'All' ? undefined : category,
    duration: duration === 'All' ? undefined : duration as 'short' | 'medium' | 'long',
    destination: destination === 'All' ? undefined : destination,
  }), [query, category, destination, duration])
  return <Views.TourResults {...{query, setQuery, category, setCategory, duration, setDuration, destination, setDestination, state}} tours={choices.data?.data ?? []} options={choices.data?.data} />
}

export function TourDetailPage() {
  const { slug = '' } = useParams()
  const state = usePublicData((signal) => fetchTour(slug, signal), [slug])
  return <Views.TourDetailView state={state} />
}

export function DestinationsPage() {
  const state = usePublicData(fetchDestinations, [])
  return <Views.DestinationsView state={state} />
}

export function DestinationDetailPage() {
  const { slug = '' } = useParams()
  const state = usePublicData((signal) => fetchDestination(slug, signal), [slug])
  return <Views.DestinationDetailView state={state} />
}

export function ExperiencesPage() {
  const state = usePublicData(fetchExperiences, [])
  return <Views.ExperiencesView state={state} />
}

export function ExperienceDetailPage() {
  const { slug = '' } = useParams()
  const state = usePublicData((signal) => fetchExperience(slug, signal), [slug])
  return <Views.ExperienceDetailView state={state} />
}

export function BlogPage() {
  const state = usePublicData(fetchJournal, [])
  return <Views.BlogView state={state} />
}

export function BlogDetailPage() {
  const { slug = '' } = useParams()
  const state = usePublicData((signal) => fetchPost(slug, signal), [slug])
  return <Views.BlogDetailView state={state} />
}

const journeySchema = z.object({ dates: z.string().min(1, 'Add a preferred date or tell us your dates are flexible.'), travellers: z.coerce.number().int().min(1, 'At least one traveller is required.'), interests: z.array(z.string()).min(1, 'Choose at least one interest.'), style: z.string().min(1, 'Choose a travel style.'), demoName: z.string().min(2, 'Enter a demonstration name.'), consent: z.literal(true, { error: 'This demonstration requires consent to continue.' }) })
const interestOptions = ['Wildlife', 'Nature', 'Culture', 'Beaches', 'Adventure', 'Food', 'Wellness', 'Romantic travel']
export function TailorMadePage() { const [step, setStep] = useState(1); const [complete, setComplete] = useState(false); const [values, setValues] = useState({ dates: '', travellers: 2, interests: [] as string[], style: '', demoName: '', consent: false }); const [error, setError] = useState(''); const toggleInterest = (value: string) => setValues((current) => ({ ...current, interests: current.interests.includes(value) ? current.interests.filter((item) => item !== value) : [...current.interests, value] })); const next = () => { setError(''); if (step < 4) return setStep((current) => current + 1); const result = journeySchema.safeParse(values); if (!result.success) return setError(result.error.issues[0]?.message ?? 'Please check the form.'); setComplete(true) }; if (complete) return <><PageIntro eyebrow="Demo complete" title="A thoughtful beginning." intro="Your synthetic preferences stayed in this browser session and were not sent, stored or submitted." /><Container className="py-16 sm:py-24"><Notice>This is a prelaunch demonstration. No commercial inquiry, email, booking or payment was created.</Notice><Link className="mt-8 inline-flex font-semibold underline decoration-gold decoration-2 underline-offset-4" to="/">Return home →</Link></Container></>; return <><PageIntro scene="planner" eyebrow={`Step ${step} of 4`} title="Shape a journey around you." intro="A local-only demonstration planner. Do not enter real personal or sensitive information." /><Container className="max-w-3xl py-16 sm:py-24"><div role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step} className="mb-5 flex gap-2" aria-label={`Step ${step} of 4`}>{[1, 2, 3, 4].map((item) => <div key={item} className={`h-1 flex-1 ${item <= step ? 'bg-forest' : 'bg-forest/15'}`} />)}</div><form onSubmit={(event) => { event.preventDefault(); next() }} className="border border-forest/15 bg-white/30 p-6 sm:p-10">{step === 1 && <fieldset><legend className="font-display text-3xl">Travel preferences</legend><div className="mt-8 grid gap-5"><label className="field-label">Preferred dates or flexibility<input className="form-control" value={values.dates} onChange={(event) => setValues({ ...values, dates: event.target.value })} placeholder="Example: October, dates flexible" /></label><label className="field-label">Number of travellers<input className="form-control" type="number" min="1" value={values.travellers} onChange={(event) => setValues({ ...values, travellers: Number(event.target.value) })} /></label></div></fieldset>}{step === 2 && <fieldset><legend className="font-display text-3xl">Travel interests</legend><p className="mt-3 text-sm text-forest/65">Choose any that feel right.</p><div className="mt-8 grid gap-3 sm:grid-cols-2">{interestOptions.map((interest) => <label key={interest} className={`flex cursor-pointer items-center gap-3 border p-4 text-sm ${values.interests.includes(interest) ? 'border-nature bg-nature/10' : 'border-forest/15'}`}><input type="checkbox" checked={values.interests.includes(interest)} onChange={() => toggleInterest(interest)} />{interest}</label>)}</div></fieldset>}{step === 3 && <fieldset><legend className="font-display text-3xl">Travel style</legend><div className="mt-8 grid gap-3">{['Slow and restorative', 'Curious and cultural', 'Nature first', 'Active and open'].map((style) => <label key={style} className="flex cursor-pointer items-center gap-3 border border-forest/15 p-4 text-sm"><input type="radio" name="style" checked={values.style === style} onChange={() => setValues({ ...values, style })} />{style}</label>)}</div><p className="mt-6 text-sm text-forest/60">Budget, currency and accessibility preferences will be added in a later approved iteration.</p></fieldset>}{step === 4 && <fieldset><legend className="font-display text-3xl">Demonstration review</legend><label className="field-label mt-8">Demonstration name<input className="form-control" value={values.demoName} onChange={(event) => setValues({ ...values, demoName: event.target.value })} placeholder="Use a synthetic name" /></label><label className="mt-6 flex gap-3 text-sm leading-6"><input type="checkbox" checked={values.consent} onChange={(event) => setValues({ ...values, consent: event.target.checked })} />I understand this is a local demonstration and no inquiry will be submitted.</label></fieldset>}{error && <p className="mt-6 text-sm font-semibold text-red-800" role="alert">{error}</p>}<div className="mt-10 flex justify-between gap-4"><button type="button" className="button-secondary" disabled={step === 1} onClick={() => setStep((current) => current - 1)}>Back</button><button type="submit" className="button-primary">{step === 4 ? 'Complete demo' : 'Next step'}</button></div></form></Container></> }
