import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout'
import { AboutPage, BlogDetailPage, BlogPage, ContactPage, DestinationDetailPage, DestinationsPage, ExperienceDetailPage, ExperiencesPage, HomePage, LegalPage, NotFoundPage, TailorMadePage, TourDetailPage, ToursPage } from './pages/PublicPages'

import { AuthProvider } from './features/auth/AuthProvider'
import { AdminLoginPage, ProtectedAdminRoute } from './features/auth/AdminPages'

import { AdminLayout } from './features/admin/AdminLayout'
import { DashboardPage } from './features/admin/DashboardPage'

export function App() {
  return <BrowserRouter><Routes><Route element={<AuthProvider />}><Route path="/admin/login" element={<AdminLoginPage />} /><Route element={<ProtectedAdminRoute roles={['OWNER', 'ADMIN', 'EDITOR']} />}><Route path="/admin" element={<AdminLayout />}><Route index element={<DashboardPage />} /></Route></Route></Route><Route element={<SiteLayout />}><Route path="/" element={<HomePage />} /><Route path="/tours" element={<ToursPage />} /><Route path="/tours/:slug" element={<TourDetailPage />} /><Route path="/destinations" element={<DestinationsPage />} /><Route path="/destinations/:slug" element={<DestinationDetailPage />} /><Route path="/experiences" element={<ExperiencesPage />} /><Route path="/experiences/:slug" element={<ExperienceDetailPage />} /><Route path="/tailor-made" element={<TailorMadePage />} /><Route path="/about" element={<AboutPage />} /><Route path="/blog" element={<BlogPage />} /><Route path="/blog/:slug" element={<BlogDetailPage />} /><Route path="/contact" element={<ContactPage />} /><Route path="/privacy" element={<LegalPage title="Privacy, thoughtfully" kind="Privacy" />} /><Route path="/terms" element={<LegalPage title="Terms for a future journey" kind="Terms and conditions" />} /><Route path="/cancellation" element={<LegalPage title="Cancellation policy" kind="Cancellation" />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes></BrowserRouter>
}
