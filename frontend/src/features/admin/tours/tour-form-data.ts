export function suggestTourSlug(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/, '')
}

export function swapItineraryDays<T>(days: T[], index: number, target: number): T[] {
  if (index < 0 || index >= days.length || target < 0 || target >= days.length) return days
  const ordered = [...days]
  ordered[index] = days[target]
  ordered[target] = days[index]
  return ordered
}
