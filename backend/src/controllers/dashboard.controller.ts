import type { RequestHandler } from 'express'
import type { DashboardRepository } from '../repositories/dashboard.repository.ts'
import { getDashboard, type DashboardResponse } from '../services/dashboard.service.ts'
import { sendSuccess } from '../utils/api-response.ts'

export function dashboardController(repository: DashboardRepository): RequestHandler {
  return async (request, response) => {
    const dashboard: DashboardResponse = await getDashboard(repository, request.auth!.user.role)
    sendSuccess(response, dashboard)
  }
}
