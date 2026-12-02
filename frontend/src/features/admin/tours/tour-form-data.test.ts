import { expect, it } from 'vitest'
import { suggestTourSlug, swapItineraryDays } from './tour-form-data'

it('suggests a bounded URL-safe slug from a draft title', () => {
  expect(suggestTourSlug('  Hill Country & Coast!  ')).toBe('hill-country-coast')
  expect(suggestTourSlug('a'.repeat(99) + ' b')).toBe('a'.repeat(99))
})

it('moves itinerary items in order without mutating the saved list or replacing their identities', () => {
  const first = { id: 'first' }, second = { id: 'second' }
  const saved = [first, second]
  const moved = swapItineraryDays(saved, 1, 0)
  expect(moved).toEqual([second, first])
  expect(moved[0]).toBe(second)
  expect(saved).toEqual([first, second])
  expect(swapItineraryDays(saved, 0, -1)).toBe(saved)
})
