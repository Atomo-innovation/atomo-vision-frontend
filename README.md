# Atomo Vision Frontend

React + TypeScript frontend for the **Atomo Vision** platform — a camera management and surveillance system. Built with Vite, styled with Tailwind CSS, and deployed via Docker + Nginx.

---

## Tech Stack

| Category       | Tool                                 |
| -------------- | ------------------------------------ |
| Framework      | React 18 + TypeScript                |
| Bundler        | Vite 5                               |
| Routing        | React Router 7                       |
| Server State   | TanStack Query 5                     |
| HTTP Client    | Axios                                |
| Forms          | React Hook Form + Zod                |
| Styling        | Tailwind CSS 3                       |
| Icons          | Lucide React                         |
| Client State   | Zustand                              |
| Testing        | Vitest + Testing Library             |
| API Mocking    | MSW (Mock Service Worker)            |
| E2E Testing    | Playwright                           |
| Linting        | ESLint 8                             |
| Formatting     | Prettier                             |

---

## Prerequisites

- **Node.js** ≥ 20 (tested with v22)
- **Yarn** (package manager)
- A running **FastAPI** backend at the URL specified in `.env`

---

## Getting Started

### 1. Clone and install

```bash
git clone <repo-url>
cd atomo-vision-frontend
yarn install
```

### 2. Configure environment

Copy the example env file and edit as needed:

```bash
cp .env.example .env
```

| Variable                     | Description                                  | Default                              |
| ---------------------------- | -------------------------------------------- | ------------------------------------ |
| `VITE_APP_API_URL`           | FastAPI backend URL                          | `http://localhost:8000`              |
| `VITE_REALTIME_WS_URL`      | WebSocket URL for real-time detections       | `ws://localhost:8000/ws/detections`  |
| `VITE_APP_ENABLE_API_MOCKING`| `true` enables MSW browser mocks            | `false`                              |

> **Note:** Environment variables are validated at startup via Zod in `src/config/env.ts`. The app will fail fast with a clear error if required variables are missing or invalid.

### 3. Start the dev server

```bash
yarn dev
```

The app runs at [http://localhost:3000](http://localhost:3000) by default (Vite dev server).

---

## Available Scripts

| Command            | Description                           |
| ------------------ | ------------------------------------- |
| `yarn dev`         | Start Vite dev server                 |
| `yarn build`       | Type-check + production build         |
| `yarn preview`     | Preview the production build locally  |
| `yarn test`        | Run unit tests with Vitest            |
| `yarn test-e2e`    | Run end-to-end tests with Playwright  |
| `yarn lint`        | Lint source files with ESLint         |
| `yarn check-types` | TypeScript type checking (no emit)    |

---

## Project Structure

```
src/
├── app/                    # App shell — providers, router, route pages
│   ├── provider.tsx        #   React context providers
│   ├── router.tsx          #   Route definitions
│   └── routes/
│       ├── setup/          #   Setup wizard pages
│       └── app/            #   Post-setup app pages
├── assets/                 # Static assets (logo, etc.)
├── components/             # Shared UI components
│   ├── errors/             #   Error boundaries
│   ├── seo/                #   <Head> / meta tags
│   └── ui/                 #   Button, Form, Link, Spinner, etc.
├── config/
│   ├── env.ts              #   Zod-validated environment config
│   └── paths.ts            #   Centralized route paths
├── features/               # Feature modules (domain-driven)
│   ├── auth/               #   Login, register, session
│   ├── company/            #   Company registration
│   ├── company-branch/     #   Branch registration
│   ├── company-address/    #   Address + country/state lookups
│   ├── device/             #   Device registration
│   ├── user/               #   User registration
│   ├── setup/              #   Wizard layout + stepper
│   ├── app-shell/          #   App layout + sidebar
│   ├── home/               #   Dashboard — events + camera grid
│   ├── cameras/            #   Camera list, discover, connect, add
│   ├── devices/            #   Device management
│   ├── users/              #   User management
│   └── settings/           #   App settings
├── hooks/                  # Shared custom hooks
├── lib/
│   ├── api-client.ts       #   Axios instance + interceptors
│   ├── auth.tsx            #   Auth context + react-query-auth
│   ├── auth-tokens.ts      #   JWT token storage (localStorage)
│   └── react-query.ts      #   TanStack Query client config
├── testing/                # Test utilities + MSW mocks
├── types/                  # Shared TypeScript types
└── utils/                  # Shared utility functions
```

### Feature Module Pattern

Each feature follows this structure (create only what you need):

```
src/features/<name>/
├── api/           # Fetchers + React Query hooks
├── components/    # Feature-specific UI
├── hooks/         # Reusable hooks (2+ consumers)
├── stores/        # Zustand stores
├── types/         # Feature-local types
└── utils/         # Feature-local helpers
```

---

## Application Flow

### Setup Wizard

First-time onboarding flow:

1. **Device Role** → `/setup/device-role` — Master / slave selection
2. **Login** → `/setup/login` — User authentication
3. **Company** → `/setup/company` — Company registration
4. **Branch** → `/setup/company-branch` — Branch setup
5. **Address** → `/setup/company-address` — Address + country/state
6. **Device** → `/setup/device` — Device registration
7. **User** → `/setup/user` — User creation

### Post-Setup App

After onboarding, the main application provides:

| Route                    | Page                |
| ------------------------ | ------------------- |
| `/app/home`              | Dashboard           |
| `/app/cameras`           | Camera list         |
| `/app/cameras/:cameraId` | Live camera feed    |
| `/app/devices`           | Device management   |
| `/app/devices/:deviceId` | Device details      |
| `/app/settings`          | Settings            |

---

## Docker Deployment

The app ships as a multi-stage Docker image:

1. **Build stage** — Node 20 Alpine compiles the Vite app to static assets
2. **Runtime stage** — Nginx 1.27 Alpine serves the build with reverse proxy

### Build and run

```bash
# Build the image
docker build -t atomo-vision-frontend .

# Run the container
docker run -p 80:80 -p 81:81 \
  -e BACKEND_UPSTREAM=host.docker.internal:8000 \
  -e GO2RTC_UPSTREAM=192.168.1.21:1984 \
  -e MEDIAMTX_UPSTREAM=192.168.1.35:8889 \
  -e NATS_WS_UPSTREAM=192.168.1.31:9222 \
  atomo-vision-frontend
```

> An `amd64`-specific Dockerfile (`Dockerfile.amd64`) is also available for cross-platform builds.

### Nginx Proxy Routes

The Nginx config (`nginx.conf`) is templated with `envsubst` at container start:

| Location       | Upstream                  | Purpose                        |
| -------------- | ------------------------- | ------------------------------ |
| `/v1/`         | `BACKEND_UPSTREAM`        | FastAPI backend                |
| `/api/v1/`     | `BACKEND_UPSTREAM`        | FastAPI backend (alt prefix)   |
| `/go2rtc/`     | `GO2RTC_UPSTREAM`         | go2rtc streaming API           |
| `/mediamtx/`   | `MEDIAMTX_UPSTREAM`       | MediaMTX streaming API         |
| `/nats-ws/`    | `NATS_WS_UPSTREAM`        | NATS WebSocket connection      |
| `/`            | Static files              | React SPA fallback             |

---

## Path Aliases

TypeScript path aliases are configured in `tsconfig.json`:

```json
{
  "paths": {
    "@/*": ["./src/*"]
  }
}
```

Import from `src/` using the `@/` prefix:

```typescript
import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
```

---

## Architecture Principles

- **Feature-first organization** — domain logic lives in `src/features/`, not scattered across the app
- **Thin route files** — pages only set titles, check auth, and render feature components
- **Centralized paths** — all URLs are defined in `src/config/paths.ts` via `getHref()` helpers
- **Unidirectional dependencies** — `shared → features → app` (features never import each other)
- **Validated environment** — Zod schema in `env.ts` ensures the app fails fast on misconfiguration
- **JWT auth** — access + refresh tokens in `localStorage`, Axios interceptors handle `401` redirects

---

## License

Private — Atomo Innovation
