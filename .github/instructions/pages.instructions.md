---
description: "Use when creating or modifying page-level components and route handlers"
applyTo: "**/app/**/page.tsx,**/app/**/page.ts,**/pages/**"
---

# Page Standards

## Data Fetching
- Fetch data at the page level, pass to child components as props.
- Use server components / server-side data fetching when the framework supports it.
- Handle loading and error states explicitly — never show a blank page.

## Layout
- Pages compose layout from shared layout components, not by duplicating structure.
- Use the framework's layout/template system (Next.js layouts, Nuxt layouts, SvelteKit layouts).

## SEO & Metadata
- Every page defines a title and meta description.
- Use the framework's metadata API (Next.js `generateMetadata`, Nuxt `useHead`, etc.).
- Dynamic pages generate metadata from fetched data.

## Authentication
- Protected pages check auth state before rendering content.
- Redirect unauthenticated users to the login page.
- Show appropriate loading state while checking auth — never flash protected content.

## Tenant Context
- Pages that display tenant-specific data must use the tenant context from auth/session.
- Never allow URL manipulation to access another tenant's data.

## Error Boundaries
- Wrap page content in error boundaries to prevent full-page crashes.
- Provide user-friendly error UI with a retry mechanism.
