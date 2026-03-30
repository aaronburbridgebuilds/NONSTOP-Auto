# NONSTOP Auto

AI-Powered Marketing & Sales Automation Platform for Home Service Businesses.

An independent, full-stack alternative to GoHighLevel-based solutions like Nonstop Automation / FunnelPros — built from scratch with zero platform dependency.

## What This Is

A complete automation platform that handles the entire customer lifecycle for home service businesses (HVAC, roofing, solar, plumbing, electrical, etc.):

- **CRM & Pipeline Management** — Contact management with Kanban pipeline boards
- **Multi-Channel Messaging** — SMS (Twilio), Email (SendGrid), unified conversation inbox
- **Voice AI** — AI-powered call answering, lead qualification, and appointment booking (Vapi.ai)
- **Workflow Automation Engine** — Event-driven automations (triggers → conditions → actions)
- **Calendar & Scheduling** — Appointment booking with availability management
- **Funnel Builder** — Landing pages and lead capture forms
- **CRM Integrations** — Two-way sync with ServiceTitan, Housecall Pro, Jobber, JobNimbus, AccuLynx
- **Campaign Engine** — Nurture sequences, reactivation, review requests, referral programs
- **Analytics Dashboard** — Lead tracking, pipeline funnels, source attribution
- **Multi-Tenant** — White-label capable, each client gets their own workspace

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js + TypeScript |
| Backend | Express.js |
| Frontend | Next.js 14 + React + Tailwind CSS |
| Database | PostgreSQL (Prisma ORM) |
| Queue/Jobs | BullMQ (Redis) |
| Voice AI | Vapi.ai |
| SMS | Twilio |
| Email | SendGrid |
| Monorepo | Turborepo |

## Quick Start

```bash
# 1. Start infrastructure
docker-compose up -d

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your API keys

# 4. Run database migrations
cd packages/database && npx prisma migrate dev && cd ../..

# 5. Seed demo data
cd packages/database && npx tsx seed.ts && cd ../..

# 6. Start development
npm run dev
```

**Demo Login:** `demo@nonstop.auto` / `demo1234`

## Project Structure

```
packages/
  database/          — Prisma schema, migrations, seed data
  shared/            — Shared types, constants, utilities
  workflow-engine/   — Core automation engine (standalone)

apps/
  api/               — Express.js REST API
  web/               — Next.js frontend (dashboard + public funnels)
  worker/            — BullMQ job processors (workflows, campaigns, sync)

templates/           — Pre-built industry templates (HVAC, roofing, solar, etc.)
```

## Competitive Audit

See [AUDIT-NonstopAutomation.md](./AUDIT-NonstopAutomation.md) for a comprehensive reverse engineering of Nonstop Automation's offers, workflows, technology stack, and business model.
