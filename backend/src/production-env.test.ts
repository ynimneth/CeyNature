import { describe, expect, it } from 'vitest'
import { parseEnvironment } from './config/env.ts'

const production = {
  NODE_ENV: 'production',
  DEPLOYMENT_MODE: 'local-preview',
  TRUST_PROXY: 'false',
  FRONTEND_ORIGIN: 'https://preview.invalid',
  PORT: '4179',
  PRELAUNCH_MODE: 'true',
  DATABASE_URL: 'postgresql://probe:unused@127.0.0.1:1/ceynature_auth_test_phase04b',
}

describe('local production boundaries', () => {
  it('keeps development defaults separate', () => {
    expect(parseEnvironment({})).toMatchObject({ NODE_ENV: 'development', PORT: 4000, PRELAUNCH_MODE: true })
    expect(parseEnvironment(production)).toMatchObject({ PORT: 4179, PRELAUNCH_MODE: true })
  })

  it('requires explicit settings and rejects non-HTTPS or non-origin values', () => {
    for (const key of ['NODE_ENV', 'DEPLOYMENT_MODE', 'TRUST_PROXY', 'PORT', 'FRONTEND_ORIGIN', 'DATABASE_URL', 'PRELAUNCH_MODE']) {
      expect(() => parseEnvironment({ ...production, [key]: undefined })).toThrow()
    }
    for (const FRONTEND_ORIGIN of ['http://localhost:5173', 'https://preview.invalid/', 'https://preview.invalid/path',
      'https://*.invalid', 'https://*', 'https://localhost', 'https://user@preview.invalid', 'https://preview.invalid:0']) {
      expect(() => parseEnvironment({ ...production, FRONTEND_ORIGIN })).toThrow()
    }
    for (const PORT of ['0', '65536', 'bogus']) {
      expect(() => parseEnvironment({ ...production, PORT })).toThrow()
    }
  })

  it('fails closed on cloud modes, implicit proxy trust and contradictory profiles', () => {
    for (const override of [{ NODE_ENV: 'development' }, { DEPLOYMENT_MODE: 'cloud' },
      { TRUST_PROXY: 'true' }, { TRUST_PROXY: '1' }, { TRUST_PROXY: '*' }]) {
      expect(() => parseEnvironment({ ...production, ...override })).toThrow()
    }
  })

  it('rejects disabled or ambiguous launch configuration', () => {
    for (const PRELAUNCH_MODE of ['false', '1', 'TRUE', '']) {
      expect(() => parseEnvironment({ ...production, PRELAUNCH_MODE })).toThrow()
    }
  })

  it('rejects development, external and redirected database targets', () => {
    const url = production.DATABASE_URL
    for (const DATABASE_URL of [url.replace('ceynature_auth_test_phase04b', 'ceynature_db'),
      url.replace('127.0.0.1', 'external.invalid'), url + '?host=external.invalid', url + '#fragment']) {
      expect(() => parseEnvironment({ ...production, DATABASE_URL })).toThrow()
    }
  })
})
