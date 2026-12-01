import { describe, expect, it } from 'vitest'
import { destinations, experiences, journalPosts, tours } from './data/content'

describe('Phase 02 local content', () => {
  it('provides the five agreed draft journeys with unique routes', () => {
    expect(tours).toHaveLength(5)
    expect(new Set(tours.map((tour) => tour.slug)).size).toBe(tours.length)
    expect(tours.every((tour) => tour.illustrative)).toBe(true)
  })

  it('keeps destination, experience and journal links addressable', () => {
    expect(destinations.length).toBeGreaterThanOrEqual(11)
    expect(experiences.length).toBeGreaterThanOrEqual(7)
    expect(journalPosts).toHaveLength(3)
    expect([...destinations, ...experiences, ...journalPosts].every((item) => item.slug.length > 0)).toBe(true)
  })
})
