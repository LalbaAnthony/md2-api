import { afterEach, describe, expect, it } from "vitest";
import { CONVERSION_QUEUE_FACTOR } from "../../src/constants.ts";
import { createFormatRegistry } from "../../src/formats/registry.ts";
import { createReadinessState } from "../../src/lib/readiness.ts";
import { buildServer } from "../../src/server.ts";
import { buildTestServer, startTestServer, testConfig } from "../helpers/build-test-server.ts";
import { fakeBackend } from "../helpers/format-fixtures.ts";
import type { ErrorResponseBody } from "../../src/types/errors.ts";
import type { FormatBackend } from "../../src/types/format.ts";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";

const ALLOWED_ORIGIN = "https://md2.dev-it.app";
const REFUSED_ORIGIN = "https://refused.example";

const EXPOSED_HEADERS: readonly string[] = [
  "Content-Disposition",
  "X-Request-Id",
  "X-Convert-Ms",
  "X-Output-Format",
  "X-Conversion-Warnings",
  "Retry-After",
  "RateLimit-Limit",
  "RateLimit-Remaining",
  "RateLimit-Reset",
];

const DOCX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const SMALL_DOCUMENT = { markdown: "# Title\n\nBody.\n", format: "docx" };

const GATED_CONCURRENCY = 1;

let app: FastifyInstance | null = null;

afterEach(async () => {
  await app?.close();
  app = null;
});

const productionEnvironment = (overrides: Record<string, string> = {}): Record<string, string> => ({
  NODE_ENV: "production",
  CORS_ORIGINS: ALLOWED_ORIGIN,
  ...overrides,
});

const start = async (overrides: Record<string, string> = {}): Promise<FastifyInstance> => {
  app = await startTestServer(productionEnvironment(overrides));
  return app;
};

const headerEntries = (value: unknown): readonly string[] =>
  typeof value === "string"
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    : [];

const expectCorsHeaders = (response: LightMyRequestResponse, origin = ALLOWED_ORIGIN): void => {
  expect(response.headers["access-control-allow-origin"]).toBe(origin);
  expect(headerEntries(response.headers["access-control-expose-headers"])).toEqual(EXPOSED_HEADERS);
  expect(headerEntries(response.headers["vary"])).toContain("Origin");
  expect(response.headers["access-control-allow-credentials"]).toBeUndefined();
};

const expectErrorCode = (response: LightMyRequestResponse, code: string): ErrorResponseBody => {
  const body: ErrorResponseBody = response.json();
  expect(body.error.code).toBe(code);
  return body;
};

const listThemes = (server: FastifyInstance, origin = ALLOWED_ORIGIN) =>
  server.inject({ method: "GET", url: "/v1/themes", headers: { origin } });

const convert = (server: FastifyInstance, payload: object, origin = ALLOWED_ORIGIN) =>
  server.inject({ method: "POST", url: "/v1/convert", headers: { origin }, payload });

const preflight = (server: FastifyInstance, origin = ALLOWED_ORIGIN) =>
  server.inject({
    method: "OPTIONS",
    url: "/v1/convert",
    headers: {
      origin,
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    },
  });

const expectNoRateLimitHeaders = (response: LightMyRequestResponse): void => {
  expect(response.headers["ratelimit-limit"]).toBeUndefined();
  expect(response.headers["ratelimit-remaining"]).toBeUndefined();
  expect(response.headers["ratelimit-reset"]).toBeUndefined();
};

const createGate = () => {
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    opened,
    open: () => {
      release();
    },
  };
};

const gatedBackend = (opened: Promise<void>): FormatBackend => {
  const base = fakeBackend("docx", DOCX_MEDIA_TYPE, true);
  return {
    ...base,
    convert: async (request) => {
      await opened;
      return base.convert(request);
    },
  };
};

const startWithGatedConversions = async (opened: Promise<void>): Promise<FastifyInstance> => {
  const config = testConfig(productionEnvironment({ MAX_CONCURRENCY: String(GATED_CONCURRENCY) }));
  const silent = (): void => undefined;
  const formats = createFormatRegistry({
    config,
    logger: { debug: silent, info: silent, warn: silent, error: silent },
    candidates: [gatedBackend(opened)],
  });
  app = await buildServer(config, { readiness: createReadinessState(), formats });
  await app.ready();
  return app;
};

const saturateConversions = async (server: FastifyInstance) => {
  const capacity = GATED_CONCURRENCY + GATED_CONCURRENCY * CONVERSION_QUEUE_FACTOR;
  const admitted = Array.from({ length: capacity }, async () => convert(server, SMALL_DOCUMENT));
  const extra = convert(server, SMALL_DOCUMENT);
  const all = [...admitted, extra];
  const overloaded = await Promise.race(all);
  return { overloaded, all };
};

const drain = async (
  gate: { readonly open: () => void },
  all: readonly Promise<LightMyRequestResponse>[],
): Promise<readonly number[]> => {
  gate.open();
  const settled = await Promise.all(all);
  return settled.map((response) => response.statusCode);
};

describe("an allowed origin", () => {
  it("reads the theme catalogue", async () => {
    const server = await start();
    const response = await listThemes(server);
    expect(response.statusCode).toBe(200);
    expectCorsHeaders(response);
  });

  it("reads a converted document and every conversion header", async () => {
    const server = await start();
    const response = await convert(server, SMALL_DOCUMENT);
    expect(response.statusCode).toBe(200);
    expectCorsHeaders(response);
    expect(response.headers["content-disposition"]).toBeDefined();
    expect(response.headers["x-request-id"]).toBeDefined();
    expect(response.headers["x-convert-ms"]).toBeDefined();
    expect(response.headers["x-output-format"]).toBe("docx");
    expect(response.headers["x-conversion-warnings"]).toBeDefined();
  });

  it("reads a validation error and its request id", async () => {
    const server = await start();
    const response = await convert(server, {});
    expect(response.statusCode).toBe(400);
    expectCorsHeaders(response);
    const body = expectErrorCode(response, "VALIDATION_ERROR");
    expect(body.error.requestId).toBe(response.headers["x-request-id"]);
  });

  it("reads the refusal of an unknown theme", async () => {
    const server = await start();
    const response = await server.inject({
      method: "GET",
      url: "/v1/themes/unknown",
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(response.statusCode).toBe(404);
    expectCorsHeaders(response);
    expectErrorCode(response, "THEME_NOT_FOUND");
  });

  it("reads the answer of an unknown route", async () => {
    const server = await start();
    const response = await server.inject({
      method: "GET",
      url: "/v1/unknown-route",
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(response.statusCode).toBe(404);
    expectCorsHeaders(response);
  });

  it("reads the refusal of an oversized body", async () => {
    const server = await start({ MAX_MARKDOWN_BYTES: "64" });
    const response = await convert(server, { markdown: "x".repeat(4096) });
    expect(response.statusCode).toBe(413);
    expectCorsHeaders(response);
    expectErrorCode(response, "PAYLOAD_TOO_LARGE");
  });

  it("reads the refusal of a document the pipeline rejects", async () => {
    const server = await start();
    const response = await convert(server, {
      markdown: "<div>Injected</div>\n",
      options: { strict: true },
    });
    expect(response.statusCode).toBe(422);
    expectCorsHeaders(response);
  });

  it("reads a rate limit refusal and its budget headers", async () => {
    const server = await start({ RATE_LIMIT_ENABLED: "true", RATE_LIMIT_CONVERT_MAX: "1" });
    await convert(server, SMALL_DOCUMENT);
    const response = await convert(server, SMALL_DOCUMENT);
    expect(response.statusCode).toBe(429);
    expectCorsHeaders(response);
    expectErrorCode(response, "RATE_LIMITED");
    expect(response.headers["retry-after"]).toBeDefined();
    expect(response.headers["ratelimit-limit"]).toBeDefined();
    expect(response.headers["ratelimit-remaining"]).toBeDefined();
    expect(response.headers["ratelimit-reset"]).toBeDefined();
  });

  it("reads the refusal of a conversion beyond the queue", async () => {
    const gate = createGate();
    const server = await startWithGatedConversions(gate.opened);
    const { overloaded, all } = await saturateConversions(server);
    try {
      expect(overloaded.statusCode).toBe(503);
      expectCorsHeaders(overloaded);
      expectErrorCode(overloaded, "OVERLOADED");
      expect(overloaded.headers["retry-after"]).toBeDefined();
    } finally {
      const statuses = await drain(gate, all);
      expect(statuses.filter((status) => status === 200)).toHaveLength(all.length - 1);
    }
  });

  it("reads an unexpected server error", async () => {
    app = await buildTestServer(productionEnvironment());
    app.get("/probe/internal", () => {
      throw new Error("internal probe failure");
    });
    await app.ready();
    const response = await app.inject({
      method: "GET",
      url: "/probe/internal",
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(response.statusCode).toBe(500);
    expectCorsHeaders(response);
    expectErrorCode(response, "INTERNAL");
  });

  it("reads the answer of a root probe", async () => {
    const server = await start();
    const response = await server.inject({
      method: "GET",
      url: "/healthz",
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(response.statusCode).toBe(200);
    expectCorsHeaders(response);
  });
});

describe("a preflight", () => {
  it("is answered without credentials and outside the rate limiter", async () => {
    const server = await start();
    const response = await preflight(server);
    expect(response.statusCode).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    expect(headerEntries(response.headers["access-control-allow-methods"])).toContain("POST");
    expect(headerEntries(response.headers["access-control-allow-headers"])).toContain(
      "content-type",
    );
    expect(response.headers["access-control-allow-credentials"]).toBeUndefined();
    expectNoRateLimitHeaders(response);
  });

  it("never consumes the conversion budget", async () => {
    const server = await start({ RATE_LIMIT_ENABLED: "true", RATE_LIMIT_CONVERT_MAX: "2" });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await preflight(server)).statusCode).toBe(204);
    }
    const response = await convert(server, SMALL_DOCUMENT);
    expect(response.statusCode).toBe(200);
    expect(response.headers["ratelimit-remaining"]).toBe("1");
  });

  it("is answered while the conversion queue is full", async () => {
    const gate = createGate();
    const server = await startWithGatedConversions(gate.opened);
    const { overloaded, all } = await saturateConversions(server);
    try {
      expect(overloaded.statusCode).toBe(503);
      const response = await preflight(server);
      expect(response.statusCode).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    } finally {
      await drain(gate, all);
    }
  });
});

describe("a refused origin", () => {
  it("never receives Access-Control-Allow-Origin", async () => {
    const server = await start();
    const responses = [
      await listThemes(server, REFUSED_ORIGIN),
      await convert(server, {}, REFUSED_ORIGIN),
      await preflight(server, REFUSED_ORIGIN),
    ];
    for (const response of responses) {
      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    }
  });
});

describe("configuration", () => {
  it("keeps cross origin reads off in production without declared origins", async () => {
    app = await startTestServer({ NODE_ENV: "production" });
    const response = await listThemes(app);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows any origin outside production", async () => {
    app = await startTestServer({ NODE_ENV: "development" });
    const origin = "https://any.example";
    const response = await listThemes(app, origin);
    expect(response.statusCode).toBe(200);
    expectCorsHeaders(response, origin);
  });
});
