# Architecture decisions

## ADR-001: React + Vite + TypeScript

Phase 01 uses React 19, Vite 7, and TypeScript 5.9 for a small, fast client foundation with stable local development and a straightforward path to future pages. TypeScript uses strict checking and Vite's bundler module resolution.

## ADR-002: Prelaunch-only scope

The first phase contains only a static brand landing page and an email link. Booking flows, payment processing, customer accounts, analytics with personal data, and production deployment are explicitly out of scope until requirements are confirmed.

## ADR-003: Minimal dependency surface

Only the React runtime and development tooling are included. A design system, backend, database, and third-party commercial services will be evaluated after Phase 01 approval.
