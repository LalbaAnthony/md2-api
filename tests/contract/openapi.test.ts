import { afterEach, describe, expect, it } from "vitest";
import { BRAND_MARK_SVG } from "../../src/openapi/brand.ts";
import { SWAGGER_UI_FAVICON_FILENAME } from "../../src/openapi/register.ts";
import { startTestServer } from "../helpers/build-test-server.ts";
import type { FastifyInstance } from "fastify";

let app: FastifyInstance | null = null;

afterEach(async () => {
  if (app !== null) {
    await app.close();
    app = null;
  }
});

interface OpenApiDocument {
  readonly openapi: string;
  readonly info: { readonly title: string; readonly version: string };
  readonly paths: Record<string, Record<string, unknown>>;
  readonly tags: readonly { readonly name: string }[];
}

const fetchDocument = async (instance: FastifyInstance): Promise<OpenApiDocument> => {
  const response = await instance.inject({ method: "GET", url: "/openapi.json" });
  expect(response.statusCode).toBe(200);
  return response.json();
};

describe("GET /openapi.json", () => {
  it("serves an OpenAPI 3.1 document", async () => {
    app = await startTestServer();
    const document = await fetchDocument(app);
    expect(document.openapi).toBe("3.1.0");
    expect(document.info.title).toBe("md2");
  });

  it("describes every public route", async () => {
    app = await startTestServer();
    const document = await fetchDocument(app);
    expect(Object.keys(document.paths).sort()).toEqual([
      "/healthz",
      "/readyz",
      "/v1/convert",
      "/v1/convert/{themeId}",
      "/v1/formats",
      "/v1/formats/{id}",
      "/v1/themes",
      "/v1/themes/{id}",
    ]);
  });

  it("stays available in production", async () => {
    app = await startTestServer({ NODE_ENV: "production" });
    const document = await fetchDocument(app);
    expect(document.openapi).toBe("3.1.0");
  });

  it("describes the conversion request body from the route schema", async () => {
    app = await startTestServer();
    const document = await fetchDocument(app);
    const post = document.paths["/v1/convert"]?.["post"];
    expect(JSON.stringify(post)).toContain("markdown");
  });

  it("declares the documented tags", async () => {
    app = await startTestServer();
    const document = await fetchDocument(app);
    expect(document.tags.map((tag) => tag.name)).toEqual([
      "conversion",
      "themes",
      "formats",
      "operations",
    ]);
  });
});

describe("GET /docs", () => {
  it("serves Swagger UI outside production", async () => {
    app = await startTestServer();
    const response = await app.inject({ method: "GET", url: "/docs/" });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("swagger");
  });

  it("links and serves the md2 favicon (ADR 0011)", async () => {
    app = await startTestServer();
    const page = await app.inject({ method: "GET", url: "/docs/" });
    expect(page.body).toContain(`/theme/${SWAGGER_UI_FAVICON_FILENAME}"`);
    expect(page.body).not.toContain("favicon-32x32.png");
    const favicon = await app.inject({
      method: "GET",
      url: `/docs/static/theme/${SWAGGER_UI_FAVICON_FILENAME}`,
    });
    expect(favicon.statusCode).toBe(200);
    expect(favicon.headers["content-type"]).toBe("image/svg+xml");
    expect(favicon.body).toBe(BRAND_MARK_SVG);
  });

  it("is absent in production by default", async () => {
    app = await startTestServer({ NODE_ENV: "production" });
    const response = await app.inject({ method: "GET", url: "/docs/" });
    expect(response.statusCode).toBe(404);
  });

  it("can be enabled explicitly in production", async () => {
    app = await startTestServer({ NODE_ENV: "production", ENABLE_SWAGGER_UI: "true" });
    const response = await app.inject({ method: "GET", url: "/docs/" });
    expect(response.statusCode).toBe(200);
  });
});
