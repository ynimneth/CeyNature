import type { Request, Response } from 'express'
import { findBlogPost, findDestination, findExperience, findTour, listBlogPosts, listDestinations, listExperiences, listTours } from '../repositories/public-content.repository.ts'
import { sendError, sendPaginated, sendSuccess } from '../utils/api-response.ts'
import { publicListQuerySchema, publicSlugSchema } from '../validators/public-content.validators.ts'

function parseListQuery(request: Request) {
  return publicListQuerySchema.parse(request.query)
}

function parseSlug(request: Request) {
  return publicSlugSchema.parse(request.params)
}

export async function getTours(request: Request, response: Response) {
  const query = parseListQuery(request)
  const result = await listTours(query)
  sendPaginated(response, result.data, query.page, query.limit, result.total)
}

export async function getTour(request: Request, response: Response) {
  const { slug } = parseSlug(request)
  const tour = await findTour(slug)
  if (!tour) return sendError(response, 404, 'TOUR_NOT_FOUND', 'The requested tour was not found.')
  return sendSuccess(response, tour)
}

export async function getDestinations(request: Request, response: Response) {
  const query = parseListQuery(request)
  const result = await listDestinations(query)
  sendPaginated(response, result.data, query.page, query.limit, result.total)
}

export async function getDestination(request: Request, response: Response) {
  const { slug } = parseSlug(request)
  const destination = await findDestination(slug)
  if (!destination) return sendError(response, 404, 'DESTINATION_NOT_FOUND', 'The requested destination was not found.')
  return sendSuccess(response, destination)
}

export async function getExperiences(request: Request, response: Response) {
  const query = parseListQuery(request)
  const result = await listExperiences(query)
  sendPaginated(response, result.data, query.page, query.limit, result.total)
}

export async function getExperience(request: Request, response: Response) {
  const { slug } = parseSlug(request)
  const experience = await findExperience(slug)
  if (!experience) return sendError(response, 404, 'EXPERIENCE_NOT_FOUND', 'The requested experience was not found.')
  return sendSuccess(response, experience)
}

export async function getBlogPosts(request: Request, response: Response) {
  const query = parseListQuery(request)
  const result = await listBlogPosts(query)
  sendPaginated(response, result.data, query.page, query.limit, result.total)
}

export async function getBlogPost(request: Request, response: Response) {
  const { slug } = parseSlug(request)
  const post = await findBlogPost(slug)
  if (!post) return sendError(response, 404, 'BLOG_POST_NOT_FOUND', 'The requested journal article was not found.')
  return sendSuccess(response, post)
}
