import { describe, expect, it } from "vitest";
import { BRAND_MARK_DATA_URI, BRAND_MARK_SVG } from "../../src/openapi/brand.ts";

const DATA_URI_PREFIX = "data:image/svg+xml,";

describe("brand mark (ADR 0011)", () => {
  it("is embedded as a data URI that decodes to the mark", () => {
    expect(BRAND_MARK_DATA_URI.startsWith(DATA_URI_PREFIX)).toBe(true);
    expect(decodeURIComponent(BRAND_MARK_DATA_URI.slice(DATA_URI_PREFIX.length))).toBe(
      BRAND_MARK_SVG,
    );
  });
});
