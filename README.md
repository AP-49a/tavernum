# Tavernum

*Where work comes together.*

Tavernum is a proposed workforce management platform for small and medium-sized businesses. It brings employee records, attendance, shifts, leave, payroll, tasks, and workforce reporting into one workspace. The initial audience is Indian businesses with roughly 5–100 employees, including retailers, restaurants, coaching centres, gyms, creative agencies, and service businesses.

The goal is to make everyday people operations easier for teams that currently rely on paper registers, spreadsheets, and separate tools.

## Current preview

This repository contains a frontend prototype with a responsive marketing site, an interactive product tour, and demo forms for login, business registration, password reset, and workspace onboarding. The product tour includes a searchable employee directory, attendance charts, a shift calendar, and a sample payroll breakdown. The landing page also demonstrates leave approval and lets visitors compare illustrative monthly and annual plans.

The previews use mock records and frontend validation. Use sample details in the forms. Live authentication, data storage, employee access, billing, and payroll processing are outside this preview.

| Route | What to explore |
| --- | --- |
| `/` | Marketing site, industry examples, pricing, and FAQs |
| `/#platform` | Interactive business dashboard preview |
| `/login` | Demo sign-in form |
| `/register` | Demo business registration |
| `/forgot-password` | Demo password reset request |
| `/onboarding` | Demo workspace setup |
| `/contact`, `/privacy`, `/terms` | Public information pages for the preview |

## Run locally

Use Node.js 20.19+ from the Node 20 line or Node.js 22.12+, with npm. The frontend runs without environment variables or a database.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173/).

Build and preview the production output locally.

```sh
npm run build
npm run preview
```

The build type-checks the app and writes the production assets to `dist/`.

## Codebase

The frontend uses React, TypeScript, Vite, Tailwind CSS, React Router, Framer Motion, Lucide React, and Recharts.

| Location | Contents |
| --- | --- |
| [`src/App.tsx`](src/App.tsx) | Routes, navigation, footer, and public information pages |
| [`src/pages/`](src/pages/) | Marketing page and demo account flows |
| [`src/components/`](src/components/) | Shared interface elements, dashboard previews, and charts |
| [`src/data/demo.ts`](src/data/demo.ts) | Sample workforce records and metrics |
| [`src/data/marketing.ts`](src/data/marketing.ts) | Illustrative plans, prices, and FAQs |
| [`src/theme.css`](src/theme.css) | Brand tokens, typography, and responsive styles |

## Planned product

| Module | Intended capabilities |
| --- | --- |
| Tavernum People | Employee profiles, onboarding and offboarding, roles, departments, and employment records |
| Tavernum Time | Check-ins, check-outs, working hours, absences, overtime, and corrections |
| Tavernum Shifts | Shift calendars, employee availability, allocation, and recurring templates |
| Tavernum Leave | Time-off requests, manager approvals, balances, and holiday calendars |
| Tavernum Pay | Attendance-based salary calculations, adjustments, payroll reviews, and payslips |
| Tavernum Tasks | Task assignment, priorities, deadlines, and completion tracking |
| Tavernum Insights | Reports on attendance, leave, labour costs, and team activity |
| Tavernum Hire | Recruitment workflows and digital onboarding checklists in a later phase |

The proposed product has four roles. Business owners configure their workspace and oversee operations. Managers coordinate assigned teams. Employees use a portal for their own attendance, shifts, leave, tasks, and payslips. Platform administrators oversee business accounts and support.

## Roadmap

1. **Core product.** Add authenticated business workspaces with organization-level data isolation and role-based permissions. The proposed backend uses Node.js, Express, PostgreSQL, and Prisma.
2. **MVP workflows.** Connect the business dashboard and employee portal to employee records, attendance, scheduling, leave, basic salary calculations, notifications, and reports.
3. **Pilot.** Test the workflows with local businesses and validate demand, usability, pricing, and employee limits before launching subscriptions.
4. **Expansion.** Evaluate advanced payroll, recruitment, multi-location operations, integrations, and native mobile apps after the core workflows are established.

Architecture, subscription plans, and employee limits are preliminary. Security implementation and statutory payroll requirements still need validation before a commercial launch.
