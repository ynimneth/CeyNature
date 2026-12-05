import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { SiteLayout } from './components/layout/SiteLayout'
import { AboutPage, BlogDetailPage, BlogPage, ContactPage, DestinationDetailPage, DestinationsPage, ExperienceDetailPage, ExperiencesPage, HomePage, LegalPage, NotFoundPage, TailorMadePage, TourDetailPage, ToursPage } from './pages/PublicPages'

import { AuthProvider } from './features/auth/AuthProvider'
import { AdminLoginPage, ProtectedAdminRoute } from './features/auth/AdminPages'

import { AdminLayout } from './features/admin/AdminLayout'
import { DashboardPage } from './features/admin/DashboardPage'

import { TourListPage } from './features/admin/tours/TourListPage'
import { TourCreatePage, TourRecordPage } from './features/admin/tours/TourPages'

import { ContentList } from './features/admin/content/ContentList'
import { ContentRecord } from './features/admin/content/ContentRecord'

import { MediaListPage, MediaRecordPage } from './features/admin/operations/MediaPages'
import { AccountListPage, AccountRecordPage, CredentialsPage } from './features/admin/operations/AccountPages'
import { AuditListPage, AuditDetailPage } from './features/admin/operations/AuditPages'
const BusinessCreate = lazy(() => import('./features/admin/business/BusinessPages').then(module => ({ default: module.BusinessCreate })))
const BusinessList = lazy(() => import('./features/admin/business/BusinessPages').then(module => ({ default: module.BusinessList })))
const BusinessRecord = lazy(() => import('./features/admin/business/BusinessPages').then(module => ({ default: module.BusinessRecord })))
const BusinessDashboard = lazy(() => import('./features/admin/business/BusinessDashboard').then(module => ({ default: module.BusinessDashboard })))

export function App() {
  return <BrowserRouter><Routes><Route element={<AuthProvider />}><Route path="/admin/login" element={<AdminLoginPage />} /><Route path="/admin/activate" element={<CredentialsPage mode="activation"/>}/><Route element={<ProtectedAdminRoute roles={['OWNER', 'ADMIN', 'EDITOR']} />}><Route path="/admin" element={<AdminLayout />}><Route index element={<DashboardPage />} /><Route path="media" element={<MediaListPage/>}/><Route path="media/upload" element={<MediaRecordPage mode="upload"/>}/>
  <Route path="media/:id" element={<MediaRecordPage mode="detail"/>}/><Route path="media/:id/edit" element={<MediaRecordPage mode="edit"/>}/>
  <Route path="password" element={<CredentialsPage mode="password"/>}/>
  <Route element={<Suspense fallback={<p role="status">Loading business workspace…</p>}><ProtectedAdminRoute roles={['OWNER', 'ADMIN']}/></Suspense>}>
    <Route path="business" element={<BusinessDashboard/>}/>
    {(['customers', 'inquiries', 'follow-ups', 'suppliers'] as const).map(kind => <Route key={kind} path={kind}>
      <Route index element={<BusinessList key={kind} kind={kind}/>}/>
      <Route path="new" element={<BusinessCreate key={kind} kind={kind}/>}/>
      <Route path=":id" element={<BusinessRecord kind={kind}/>}/>
    </Route>)}
  </Route>
  <Route element={<ProtectedAdminRoute roles={['OWNER']}/>}>
    <Route path="users" element={<AccountListPage/>}/><Route path="users/new" element={<AccountRecordPage mode="new"/>}/>
    <Route path="users/:id" element={<AccountRecordPage mode="detail"/>}/><Route path="users/:id/edit" element={<AccountRecordPage mode="edit"/>}/>
    <Route path="audit-logs" element={<AuditListPage/>}/><Route path="audit-logs/:id" element={<AuditDetailPage/>}/>
  </Route>{(['destinations', 'experiences', 'journal'] as const).map(kind => <Route key={kind} path={kind}>
    <Route index element={<ContentList key={kind} kind={kind} />} />
    <Route path="new" element={<ContentRecord kind={kind} mode="new" />} />
    <Route path=":id" element={<ContentRecord kind={kind} mode="detail" />} />
    <Route path=":id/edit" element={<ContentRecord kind={kind} mode="edit" />} />
    <Route path=":id/preview" element={<ContentRecord kind={kind} mode="preview" />} />
  </Route>)}<Route path="tours" element={<TourListPage />} /><Route path="tours/new" element={<TourCreatePage />} /><Route path="tours/:id" element={<TourRecordPage mode="detail" />} /><Route path="tours/:id/edit" element={<TourRecordPage mode="edit" />} /><Route path="tours/:id/preview" element={<TourRecordPage mode="preview" />} /></Route></Route></Route><Route element={<SiteLayout />}><Route path="/" element={<HomePage />} /><Route path="/tours" element={<ToursPage />} /><Route path="/tours/:slug" element={<TourDetailPage />} /><Route path="/destinations" element={<DestinationsPage />} /><Route path="/destinations/:slug" element={<DestinationDetailPage />} /><Route path="/experiences" element={<ExperiencesPage />} /><Route path="/experiences/:slug" element={<ExperienceDetailPage />} /><Route path="/tailor-made" element={<TailorMadePage />} /><Route path="/about" element={<AboutPage />} /><Route path="/blog" element={<BlogPage />} /><Route path="/blog/:slug" element={<BlogDetailPage />} /><Route path="/contact" element={<ContactPage />} /><Route path="/privacy" element={<LegalPage title="Privacy, thoughtfully" kind="Privacy" />} /><Route path="/terms" element={<LegalPage title="Terms for a future journey" kind="Terms and conditions" />} /><Route path="/cancellation" element={<LegalPage title="Cancellation policy" kind="Cancellation" />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes></BrowserRouter>
}
