# SignalDesk

**Product Feedback & Roadmap Platform**

SignalDesk is a SaaS platform that helps software companies collect, organize, prioritize, and manage customer feedback in one centralized place.

It provides a dedicated workspace where users can submit feature requests, report issues, vote on existing suggestions, and participate in discussions.

Product teams can review feedback, manage its lifecycle, and communicate development progress through a transparent public roadmap.

**The goal is simple:** Turn scattered customer feedback into actionable product insights.

## Project Technical Direction

Signal-desk must be developed entirely within the JavaScript/TypeScript ecosystem.

TypeScript is the primary development language for both frontend and backend.

The project follows a Modular Monolith architecture with GraphQL as its primary API communication layer.

The architecture must prioritize:

Maintainability and clean code.

Strong type safety.

Modular and reusable components.

Clear separation of responsibilities.

Scalability without premature complexity.

Testability.

Developer experience.

Production readiness.

The initial implementation must remain a single deployable backend application. Microservices are explicitly out of scope unless future requirements justify architectural separation.

## Technology Stack

### Frontend
1. TypeScript
2. React/Next.js 
3. Tailwind CSS
4. Apollo Client
5. GraphQL Code Generator
6. Zod for client-side validation where appropriate.

### Backend
1. Node.js
2. TypeScript
3. Apollo Server
4. Express as the HTTP integration layer
5. GraphQL SDL (Schema Definition Language)
6. Mongoose
7. Zod for runtime validation.

### Database and Infrastructure
1. MongoDB
2. Redis for caching and background processing when needed.
3. BullMQ for background jobs.
4. Docker and Docker Compose.
5. Turborepo for monorepo orchestration.
6. Bun for package management and workspace operations, subject to dependency compatibility.
7. Node.js is the production backend runtime. Bun must not be assumed to replace Node.js as the runtime without compatibility testing.

### Testing and Quality
1. Vitest for unit and integration testing.
2. Playwright for end-to-end testing.
3. ESLint for linting.
4. Prettier for formatting.
5. TypeScript strict mode.
6. GitHub Actions for CI/CD.

## System Architecture

The system follows a Modular Monolith architecture.

The application consists of two main applications:

1. Web application.
2. Backend API application.

The backend is organized into independent business modules. Each module owns its business logic, validation, GraphQL operations and data access responsibilities.

### High-level architecture

Client:
Next.js + React + TypeScript
|
| GraphQL
|
API:
Apollo Server + Express
|
|
Application Modules:
Resolvers
Services
Repositories
Validation
|
|
Data Access:
Mongoose
|
|
MongoDB

Supporting infrastructure:
Redis / BullMQ / External Services

GraphQL is the primary interface between frontend and backend.

REST endpoints are permitted only for infrastructure-specific requirements such as health checks, webhooks or integrations where GraphQL is unsuitable.

## Project Structure

SignalDesk uses a monorepo structure managed by Turborepo.

The repository is organized into applications, shared packages, and project documentation.

```text
signal-desk/
├── apps/
│   ├── web/                         # Next.js frontend application
│   └── api/                         # Node.js GraphQL backend
│
├── packages/
│   ├── graphql/                     # Shared GraphQL definitions
│   ├── typescript-config/           # Shared TypeScript configurations
│   └── eslint-config/               # Shared ESLint configuration
│
├── docs/                            # Project documentation
├── docker/                          # Docker-related configurations
├── .github/                         # GitHub Actions workflows
│
├── docker-compose.yml
├── package.json
├── turbo.json
├── tsconfig.json
├── bun.lock
└── README.md
```

### Backend Organization

The backend follows a modular structure based on business domains.

Each module encapsulates its own GraphQL definitions, resolvers, services, repositories, and validation schemas.

```text
apps/api/src/
├── modules/
│   ├── auth/
│   ├── users/
│   ├── workspaces/
│   ├── memberships/
│   ├── feedback/
│   ├── votes/
│   └── comments/
│
├── shared/
│   ├── database/
│   │   └── models/                  # Mongoose models and shared domain enums
│   ├── graphql/
│   └── common/
│
├── infrastructure/
├── config/
└── server.ts
```

### Database Setup

The API uses MongoDB through Mongoose. Run `bun install`, copy `.env.example` to
`.env`, then start the local database with `bun run db:up`. Set `MONGODB_URI` in
`.env` to the connection string for the database; the example is configured for
the local Docker Compose service. `connectToDatabase` connects to MongoDB and
waits for the model indexes to initialize. Run `bun run typecheck` to validate
the API source.

The initial models are User, Workspace, Membership, Feedback, Vote, and Comment.
Workspace-owned records carry a `workspaceId`; membership and vote uniqueness
is enforced with compound indexes, and each workspace slug and user email is
unique. Feedback statuses and membership roles are defined alongside the models
in `apps/api/src/shared/database/models`.

### Frontend Organization

The frontend follows a feature-based architecture to keep application features modular and reusable.

```text
apps/web/src/
├── app/                             # Next.js App Router
├── components/                      # Shared UI components
├── features/
│   ├── auth/
│   ├── workspaces/
│   ├── feedback/
│   ├── roadmap/
│   ├── comments/
│   └── votes/
│
├── hooks/
├── lib/
├── providers/
└── styles/
```

The structure may evolve as the application grows, while maintaining clear boundaries between business modules and shared infrastructure.

### Running the frontend

The web app is a Next.js App Router application in `apps/web`. Copy
`apps/web/.env.example` to `apps/web/.env.local` if the GraphQL API is not running
at `http://localhost:4000/graphql`. Then start MongoDB and the API in separate
terminals, followed by the web app:

```sh
bun run db:up
bun run dev
bun run web:dev
```

Open `http://localhost:3000`. Create an account and workspace to start a board,
or open a public board with `http://localhost:3000/?workspace=<workspace-slug>`.
The frontend talks to the GraphQL API directly; authentication tokens are kept
in browser local storage. Use `bun run web:typecheck` and `bun run web:build`
to check the frontend.

### Local demo data

The demo seed creates a clearly labeled `SignalDesk Demo (Synthetic Data)`
workspace with example feedback, votes, comments, and a demo owner. It only
runs against the local development `signaldesk` database and is safe to rerun;
it does not clear unrelated records. The sign-in dialog displays the shared
demo-owner credentials, and each seed run resets the owner to that demo-only
password.

```sh
docker compose up --build -d
```

Compose starts MongoDB, seeds the demo workspace before starting the API, then
serves the web app. Open `http://localhost:3000/?workspace=signaldesk-demo` to
browse the board. Stop the demo with `docker compose down`; the database volume
is preserved.
