# Delivery status

The lots of section 19 of `../md2-project/api/specifications.md`, and what each one delivered.

Lot 0 is complete: tree, strict toolchain, conformance tooling, unit system, error hierarchy, configuration, minimal server with `/healthz` and `/readyz`, containers and CI.

Lot 1 is complete: the theme interface and its proven Zod mirror, the token helpers, the theme registry with its production and development behaviours, the `default` theme, and the `/themes` and `/themes/:id` routes.

Lot 2 is complete: the backend contract, the format registry, content negotiation, the `debug-json` backend and the `/formats` and `/formats/:id` routes.

Lot 3 is complete: `parse`, the front matter, link and anchor passes, the flattening to the intermediate representation for paragraphs, headings, thematic breaks and the full inline set, a minimal DOCX backend with compiled styles and numbering, `POST /convert` and `POST /convert/:themeId`, the OpenAPI document with Swagger UI, and the first golden snapshots.

Lot 4 is complete: list numbering with one instance per root list, nine levels of nesting, loose and tight lists, multi block items and task lists.

Lot 5 is complete: Shiki tokenisation in the pipeline, semantic scopes projected to theme colours by the backend, the single cell table wrapper, line numbers, the language label, tab expansion and the plain text fallback for an unknown language.

Lot 6 is complete: deterministic column widths that fill the usable width exactly, fixed layout, repeated header row, stripes, column alignment, inline formatting in cells and numbered captions.

Lot 7 is complete: image resolution from data URIs, local files and guarded remote fetches, SVG rasterisation, resizing, the bounds of section 16, the `::figure` directive and numbered captions.

Lot 8 is complete: nested quotes, every callout variant, the page break, landscape and column directives, strict attribute validation, and degradation with a warning outside strict mode.

Lot 9 is complete: headers and footers laid out with tab stops, page numbers and counts, the chapter field, the title page with its own section, and the table of contents field.

Lot 10 is complete: footnotes numbered in order of first reference, multi block notes, and the LaTeX to MathML chain with the documented source fallback for DOCX.

Lot 11 is complete: the `corporate`, `academic` and `technical` themes beside `default`, the DOCX theme extension and its schema, the `kitchen-sink` corpus that all four themes render without a single warning in strict mode, the `/preview` page with its theme and format selectors, and `docs/theming.md`, `docs/formats.md` and `docs/adding-a-format.md`.

Lot 12 is complete: the DOCX to PDF to PNG chain in the test image, `pixelmatch` comparison against versioned baselines with a per pixel threshold of 0.1 and a page tolerance of 0.1 percent, the matrix of four themes across four reference documents, regeneration by `npm run test:visual -- --update`, and the CI step that runs it in the container.

Lot 13 is complete: the attack surface of section 12.1 audited row by row in `tests/contract/security-surface.test.ts` and `docs/security.md`, the conversion log line held to the fields of section 12.3 with a test that proves the markdown never reaches a log, a `NESTING_TOO_DEEP` code so that the nesting bound answers 422 as the specification requires, the load and soak tooling under `tools/`, and `docs/api.md`, `docs/perf.md`, `docs/security.md` and `docs/ooxml-notes.md`.

`under-pressure`, `helmet`, the graceful shutdown and the readiness probes landed with the lots that needed them and are covered by the contract suite.

Every lot of section 19 is delivered. What remains open is listed in `docs/adr/` as a deviation with its reason, and the extensions of section 19.1 are deliberately out of the V1.
