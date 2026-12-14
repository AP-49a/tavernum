# Tavernum development defaults

Use [Tavernum’s technical architecture](docs/Tavernum_Tech_Stack.md) as the source of truth for technology choices, application boundaries, and tooling. Apply the architecture to the implementation phase the user requests.

- Use strict TypeScript and pnpm workspaces for the target repository. Keep `landing-page/`, `frontend/`, and `backend/` independently runnable and deployable.
- Use React, Vite, React Router, and Tailwind CSS for the web apps. Use NestJS with the Express adapter, versioned REST with OpenAPI, PostgreSQL, and Prisma for the backend.
- Follow the architecture document for state, forms, validation, testing, and session authentication. Introduce optional services when their corresponding features need them.
- Preserve working functionality and the visual design during incremental migrations. Use the commands in the README for the current repository layout and update them when the layout changes.
