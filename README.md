# md2-api

HTTP service converting Markdown into styled Word documents. Rendering is driven entirely by a theme, the output format is chosen through a backend registry. Anonymous, no storage, TypeScript and Fastify.

Part of MD2, three repositories kept side by side in the same parent directory: `md2-api` (this service), `md2-front` (the browser application) and `md2-project` (the specifications). The binding specification is `../md2-project/api/specifications.md`.

## Quick start

Requires Docker with Compose v2. First run: `cp .env.example .env`.

```bash
docker compose --profile dev up dev
```

The API answers on `http://localhost:3000` (`PORT`), with the Node inspector on port 9229 (`DEBUG_PORT`). `/readyz` reports readiness, `/docs` serves Swagger UI, `/preview` is a conversion page with theme and format selectors, and the business routes live under `/v1`, such as `/v1/themes`. `src/`, `themes/` and `tests/` are bind mounted read only and the server runs under `tsx watch`.

Without Docker: Node.js 22 or later, `npm ci`, then `npm run dev`, which listens on port 3000 and reads no env file.

## Scripts

| Script                                   | Purpose                                                             |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `npm run dev`                            | `tsx watch` on port 3000, without env file                          |
| `npm start`                              | run the compiled `dist/index.js`                                    |
| `npm run build`                          | compile into `dist/`                                                |
| `npm run typecheck`                      | `tsc` over the sources and the tests, without emitting              |
| `npm run lint`                           | ESLint, zero warning, local rules of `tools/eslint-rules/` included |
| `npm run format`                         | Prettier write; `npm run format:check` only checks                  |
| `npm run check:charset`                  | no emoji, en dash or em dash in any tracked file                    |
| `npm run openapi:export`                 | regenerate `docs/openapi.json` from the output of `npm run build`   |
| `npm test`                               | every suite runnable outside Docker, visual tests skipped           |
| `npm run test:unit`                      | unit and architecture tests (Vitest)                                |
| `npm run test:contract`                  | HTTP contract tests through `app.inject()`                          |
| `npm run test:golden`                    | golden snapshot tests, `-- --update` to regenerate                  |
| `npm run test:visual`                    | visual regression, meaningful inside the test image only            |
| `npm run test:all`                       | the reference command: every test in the test container             |
| `npm run test:watch`                     | Vitest in watch mode                                                |
| `npm run perf:load`, `npm run perf:soak` | load test and soak test (`docs/perf.md`)                            |

## Conventions

Enforced mechanically by ESLint, the architecture tests and the git hooks, not by review: no comment under `src/` or `tests/`, no emoji, en dash or em dash in any tracked file or commit message, every type under `src/types/`, no `any` and no type assertion outside the sanctioned boundaries, no layout length as a bare `number`, the `docx` package imported by its backend only. The full list is in `docs/development.md`, branches and commit messages in `docs/git.md`.

Git hooks live in `.githooks/` and are activated by `npm run prepare` (run automatically by `npm ci`), which points `core.hooksPath` at that directory. `pre-commit` runs the character set check and the full lint; `commit-msg` runs the character set check on the message.

## Configuration

Every variable is listed in `.env.example` with a working development value and validated at startup by `src/config.ts`, which refuses to start on any violation. `.env.prod.example` holds the production values, the shape of the `ENV_PROD` deployment secret (`docs/deployment.md`). Each variable is described in `docs/development.md`.

The server always listens on port 3000 inside its container: `PORT` and `DEBUG_PORT` are the host ports Compose publishes it on. Both are required for every service, `test` and `prod` included, because Compose interpolates the whole file whatever the profile. `dev` reads `.env`, `prod` reads `.env.prod`.

## Deployment

One environment, production, at `https://md2-api.dev-it.app`. Every push to `main` runs the whole CI, pushes the image to `docker.io/lalbaanthony/md2-api` and redeploys it over SSH. Production image, pipeline, secrets, release tags and rollback: `docs/deployment.md`.

## Documentation

| File                      | Contents                                                                  |
| ------------------------- | ------------------------------------------------------------------------- |
| `docs/development.md`     | stack, layout, commands, enforced conventions, environment, traps         |
| `docs/architecture.md`    | pipeline, layering, error handling, containers                            |
| `docs/api.md`             | routes, request shape, headers and every error code                       |
| `docs/openapi.json`       | the committed OpenAPI document, checked in CI                             |
| `docs/theming.md`         | every theme section, its units and its refusals                           |
| `docs/formats.md`         | the active formats, their capabilities and negotiation                    |
| `docs/adding-a-format.md` | the six steps that add a backend                                          |
| `docs/units.md`           | every unit, every conversion, every trap                                  |
| `docs/ooxml-notes.md`     | what the DOCX backend had to learn about WordprocessingML                 |
| `docs/security.md`        | the attack surface audit, one vector at a time                            |
| `docs/perf.md`            | measured figures, the load test and the soak                              |
| `tests/visual/README.md`  | running the visual regression and regenerating its baselines              |
| `docs/deployment.md`      | production image, continuous deployment, secrets, release tags, rollback  |
| `docs/delivery.md`        | the lots of the specification and what each one delivered                 |
| `docs/git.md`             | branches, pull requests and commit messages                               |
| `docs/adr/`               | architecture decision records, deviations from the specification included |
