# ADR 0011, the md2 brand mark on the HTML pages

Status: accepted.
Date: 2026-12-03

## Context

md2 has one brand asset, the favicon of `md2-front` (`public/favicon.svg`): a navy tile holding a white M and a light blue 2. The project owner extended it to the whole brand identity (md2-front ADR 0004) and asked that the two HTML pages of this service carry it. Specification section 9.4 describes `/preview` as a standalone page with no front-end dependency, a single static file; section 10.5 describes `/docs` as Swagger UI. Neither says anything about a favicon or a brand mark: `/preview` had none, `/docs` showed the Swagger favicons. The decisions below are the project owner's.

## Decision

- `src/openapi/brand.ts` holds `BRAND_MARK_SVG`, byte for byte the favicon of `md2-front`, and `BRAND_MARK_DATA_URI`, its `data:image/svg+xml` URI.
- `/preview` links `BRAND_MARK_DATA_URI` as its icon and shows it, 24 px, with `alt="md2"`, at the start of its `h1`, which reads "md2 preview" to assistive technology. The page stays a single file: the mark is inlined, no route is added.
- `/docs` passes the mark to `@fastify/swagger-ui` as `theme.favicon` (`favicon.svg`, `image/svg+xml`, `sizes="any"`), served at `/docs/static/theme/favicon.svg` in place of the Swagger PNG favicons. The Swagger UI top bar and its logo are unchanged.
- `README.md` carries no logo.
- `tests/unit/brand.test.ts` checks that the data URI decodes to `BRAND_MARK_SVG`; `tests/contract/preview.test.ts` and `tests/contract/openapi.test.ts` check the favicon and the heading of each page.

## Consequences

- The mark exists twice: `md2-front/public/favicon.svg` and `BRAND_MARK_SVG`. Nothing keeps them in step, since `md2-front` is a separate repository: a change to the favicon is copied here by hand.
- The favicon draws a dark mode edge through an internal `<style>` and a `prefers-color-scheme` query. When the response serving it carries a Content-Security-Policy without `'unsafe-inline'` for styles, a browser that applies that policy to an SVG image drops the edge and shows the light rendering.
- `/docs/static/theme/favicon.svg` is a new path under `/docs`, hidden from the OpenAPI document like the rest of Swagger UI; `docs/openapi.json` is unchanged.
- `/preview` grows by the size of the encoded mark, about 1 kB.

## Alternatives considered

- A `GET /favicon.svg` route at the root: a new public path for a cosmetic need, and `/preview` would stop being self contained.
- Replacing the Swagger UI logo in the top bar as well: not asked; the page stays recognisably Swagger UI.
