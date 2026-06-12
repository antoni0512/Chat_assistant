# CLIC AI — Product Requirements Document

## Original Problem Statement
Design a modern enterprise web application called "CLIC AI" — an internal engineering platform used by developers to automate KB code rule creation, upload menu Excel files, track automation executions, view reports, search SKUs, and interact with an AI assistant. Style: Professional enterprise SaaS, similar to ChatGPT, GitHub Copilot Workspace, Notion AI. Layout: three-column (sidebar / workspace / context panel).

## User Personas
- **Software developers** — primary users running automation, reviewing reports.
- **Rule developers** — uploading menus, validating KB rule generation.
- **Automation engineers** — monitoring execution history, success rates.

## Core Requirements (Static)
1. Three-column layout: left navigation, center workspace, right context panel
2. Dashboard with KPI cards, charts, recent executions/reports
3. Automation: Excel upload + run + summary cards + report download
4. Assistant: ChatGPT-style chat with history + suggested prompts
5. Reports listing, Execution History timeline
6. Settings (account, appearance, security)
7. Light + Dark theme toggle
8. JWT-based authentication

## Architecture
- **Backend:** FastAPI + MongoDB (motor), JWT (PyJWT + bcrypt), seeded admin + sample data
- **Frontend:** React 19 + react-router-dom v7, Tailwind + Shadcn UI, recharts, lucide-react, sonner
- **Auth:** Bearer token in localStorage (Authorization header)
- **State:** AuthContext + ThemeProvider (custom light/dark via `class` strategy)

## What's Been Implemented (Feb 12, 2026)
### Backend (`/app/backend/server.py`)
- JWT auth: register / login / me / logout
- Admin auto-seeded: `admin@clic.ai` / `admin123`
- Sample data seeder: 14 days of executions, rules, reports
- Endpoints: `/dashboard/stats`, `/executions`, `/reports`, `/automation/upload`, `/automation/run`, `/context`, `/search/sku`, `/assistant/chat`
- Assistant is mock-based with keyword routing (today's changes, SKU lookup, modified files, git changes, synonyms, reports) — ready for Ollama swap

### Frontend
- Pages: Login, Dashboard, Automation, Assistant, Reports, History, Settings
- Layout: AppLayout (sidebar + workspace + context panel)
- **Assistant page redesigned to match ChatGPT-style** (per user screenshot, Feb 12):
  - Internal chat-history sidebar with New chat, Search, Pinned prompts, Chats list
  - Empty state with centered "How can I help, [Name]?" + pill input + suggestion chips
  - Top bar with model identity ("clic-mock-local · ready for Ollama")
  - Chat persisted in localStorage (`clic_chats_v1`)
- Theme: light + dark toggle (custom ThemeProvider)
- All sidebar nav items have `data-testid` attributes

## Prioritized Backlog (P0/P1/P2 — Remaining)
### P0 — Critical for handoff
- Integrate user's existing backend (Ollama local LLM) — replace `/api/assistant/chat` mock with proxy/passthrough to user's KB-aware service
- Wire real Excel parsing into `/api/automation/run` once backend is connected

### P1 — Functional enhancements
- Streaming responses in chat (SSE) for ChatGPT-like token streaming
- Multi-turn context: send `history` from chat to LLM
- Chat rename + pin/unpin user chats
- SKU search in top bar (global)
- Report PDF export (currently JSON)

### P2 — Polish
- Sidebar collapse (icon-only)
- Diff viewer for modified KB files
- Activity timeline on Dashboard
- Bulk re-run of failed executions
- User invitation flow (currently single admin)

## Test Credentials
See `/app/memory/test_credentials.md`
- `admin@clic.ai` / `admin123`
