import { Router } from 'express'
import { getBlogPost, getBlogPosts, getDestination, getDestinations, getExperience, getExperiences, getTour, getTours } from '../controllers/public-content.controller.ts'

export const publicContentRouter = Router()

publicContentRouter.get('/tours', getTours)
publicContentRouter.get('/tours/:slug', getTour)
publicContentRouter.get('/destinations', getDestinations)
publicContentRouter.get('/destinations/:slug', getDestination)
publicContentRouter.get('/experiences', getExperiences)
publicContentRouter.get('/experiences/:slug', getExperience)
publicContentRouter.get('/blog', getBlogPosts)
publicContentRouter.get('/blog/:slug', getBlogPost)
