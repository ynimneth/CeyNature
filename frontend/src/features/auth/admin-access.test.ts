import { expect, it } from 'vitest'
import { adminAccess } from './admin-access'

it('requires session verification and denies roles outside the route allowlist', () => {
  expect(adminAccess({ status: 'loading' }, ['OWNER'])).toBe('loading')
  expect(adminAccess({ status: 'anonymous' }, ['OWNER'])).toBe('anonymous')
  expect(adminAccess({ status: 'error' }, ['OWNER'])).toBe('error')
  const user = { id: 'fixture', name: 'Editor', email: 'editor@example.test', role: 'EDITOR' as const }
  expect(adminAccess({ status: 'authenticated', user }, ['OWNER'])).toBe('forbidden')
  expect(adminAccess({ status: 'authenticated', user }, ['OWNER', 'EDITOR'])).toBe('allowed')
})
