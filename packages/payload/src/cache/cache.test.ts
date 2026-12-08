import type { Config } from "payload";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("next/cache", () => next);

import { clearCache, EVERY_ROUTE, readCacheClears } from "./clear";
import {
  clearCacheOnWrite,
  collectionClearingHooks,
  findUnclearedWrites,
} from "./on-write";

const request = () => {
  const logger = { debug: vi.fn(), error: vi.fn() };
  return {
    req: { context: {}, payload: { logger } } as never,
    logger,
  };
};

beforeEach(() => {
  next.revalidatePath.mockReset();
  next.revalidateTag.mockReset();
});

describe("clearCache", () => {
  it("clears a path and a tag, and records both", () => {
    const { req } = request();
    clearCache({
      clears: [EVERY_ROUTE, { tag: "pages:1" }],
      req,
      subject: "pages",
    });
    expect(next.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(next.revalidateTag).toHaveBeenCalledWith("pages:1", "max");
    expect(readCacheClears(req).map(({ outcome }) => outcome)).toEqual([
      "cleared",
      "cleared",
    ]);
  });

  it("skips quietly outside a Next request, and tries no further clear", () => {
    next.revalidatePath.mockImplementation(() => {
      throw new Error("Invariant: static generation store missing");
    });
    const { req, logger } = request();
    clearCache({
      clears: [EVERY_ROUTE, { tag: "pages:1" }],
      req,
      subject: "pages",
    });
    expect(next.revalidateTag).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
    expect(readCacheClears(req).map(({ outcome }) => outcome)).toEqual([
      "outsideRequest",
      "outsideRequest",
    ]);
  });

  it("logs any other failure without throwing", () => {
    next.revalidateTag.mockImplementation(() => {
      throw new Error("boom");
    });
    const { req, logger } = request();
    expect(() =>
      clearCache({ clears: [{ tag: "x" }], req, subject: "pages" }),
    ).not.toThrow();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(readCacheClears(req)[0]?.outcome).toBe("failed");
  });
});

describe("collectionClearingHooks", () => {
  const { afterChange } = collectionClearingHooks({
    slug: "pages",
    clears: () => [EVERY_ROUTE],
  });
  const run = (
    doc: Record<string, unknown>,
    previousDoc?: Record<string, unknown>,
  ) => {
    const { req } = request();
    afterChange({
      doc,
      previousDoc,
      req,
      operation: "update",
    } as never);
    return readCacheClears(req).length;
  };

  it("clears nothing for a draft saved over a draft", () => {
    expect(run({ _status: "draft" }, { _status: "draft" })).toBe(0);
  });

  it("clears on publish, and on a first draft over a published document", () => {
    expect(run({ _status: "published" }, { _status: "draft" })).toBe(1);
    expect(run({ _status: "draft" }, { _status: "published" })).toBe(1);
  });

  it("clears on a collection with no drafts", () => {
    expect(run({}, {})).toBe(1);
  });
});

describe("clearCacheOnWrite", () => {
  const config = {
    collections: [
      { slug: "pages", fields: [] },
      { slug: "users", fields: [] },
    ],
    globals: [{ slug: "home-page", fields: [] }],
  } as unknown as Config;

  it("runs after every other plugin", () => {
    const plugin = clearCacheOnWrite({ clears: () => [] }) as unknown as {
      order: number;
    };
    expect(plugin.order).toBeGreaterThan(1_000_000);
  });

  it("covers every collection and global but those skipped", async () => {
    expect(findUnclearedWrites({ config, skip: ["users"] })).toEqual([
      "collection pages",
      "global home-page",
    ]);
    const built = await clearCacheOnWrite({
      clears: () => [EVERY_ROUTE],
      skip: ["users"],
    })(config);
    expect(findUnclearedWrites({ config: built, skip: ["users"] })).toEqual([]);
    expect(findUnclearedWrites({ config: built })).toEqual([
      "collection users",
    ]);
  });
});
