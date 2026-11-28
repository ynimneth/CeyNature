import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.ts'

describe('GET /api/v1/health', () => {
  it('returns a prelaunch health response without a database', async () => {
    const response = await request(createApp()).get('/api/v1/health')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'ok', prelaunch: true })
  })
})
