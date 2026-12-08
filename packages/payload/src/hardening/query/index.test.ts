import type { Payload, PayloadRequest, SanitizedConfig } from "payload";
import { beforeEach, expect, it, vi } from "vitest";

import { bindQueries, queryAsUser } from "./index";

// Hoisted rather than imported: outside `query.ts`, importing `getPayload`
// fails lint, and the mock is all this file needs of it.
const { createLocalReqMock, getPayloadMock } = vi.hoisted(() => ({
  createLocalReqMock: vi.fn(),
  getPayloadMock: vi.fn<(options: { config: unknown }) => Promise<Payload>>(),
}));
vi.mock("payload", () => ({
  createLocalReq: createLocalReqMock,
  getPayload: getPayloadMock,
}));

// An application's real config would need its environment and its database adapter.
const { queryAsPublic, signedInRequest } = bindQueries({
  loadConfig: () =>
    Promise.resolve({
      default: { stub: "config" } as unknown as SanitizedConfig,
    }),
});

const stubLocalApi = () => {
  const payload = {
    count: vi.fn().mockResolvedValue({ totalDocs: 0 }),
    find: vi.fn().mockResolvedValue({ docs: [] }),
    findByID: vi.fn().mockResolvedValue({ id: 7 }),
    findGlobal: vi.fn().mockResolvedValue({ id: 1 }),
  };
  return { payload, typed: payload as unknown as Payload };
};

const adminOfA = {
  id: 4,
  collection: "users",
  scope: "business",
  capability: "admin",
};

const requestFrom = ({ payload }: { payload: Payload }) =>
  ({ payload, user: adminOfA }) as unknown as PayloadRequest;

beforeEach(() => {
  vi.clearAllMocks();
});

it("queryAsUser enforces access as the request's user, on the request", async () => {
  const { payload, typed } = stubLocalApi();
  const req = requestFrom({ payload: typed });
  const query = queryAsUser({ req });

  expect(payload.find).not.toHaveBeenCalled();

  await query.find({ collection: "media", depth: 0 });
  await query.findByID({ collection: "users", id: 7 });
  await query.count({ collection: "businesses" });

  expect(payload.find).toHaveBeenCalledExactlyOnceWith({
    collection: "media",
    depth: 0,
    overrideAccess: false,
    req,
    user: adminOfA,
  });
  expect(payload.findByID).toHaveBeenCalledExactlyOnceWith({
    collection: "users",
    id: 7,
    overrideAccess: false,
    req,
    user: adminOfA,
  });
  expect(payload.count).toHaveBeenCalledExactlyOnceWith({
    collection: "businesses",
    overrideAccess: false,
    req,
    user: adminOfA,
  });
  expect(getPayloadMock).not.toHaveBeenCalled();
});

it("queryAsPublic enforces access with no user and no request", async () => {
  const { payload, typed } = stubLocalApi();
  getPayloadMock.mockResolvedValue(typed);

  expect(getPayloadMock).not.toHaveBeenCalled();

  const query = await queryAsPublic();
  await query.find({ collection: "pages", limit: 1 });
  await query.findByID({ collection: "pages", id: 1 });
  await query.count({ collection: "pages" });
  await query.findGlobal({ slug: "header-nav" });

  expect(getPayloadMock).toHaveBeenCalledExactlyOnceWith({
    config: { stub: "config" },
  });
  for (const [method, options] of [
    [payload.find, { collection: "pages", limit: 1 }],
    [payload.findByID, { collection: "pages", id: 1 }],
    [payload.count, { collection: "pages" }],
    [payload.findGlobal, { slug: "header-nav" }],
  ] as const) {
    expect(method).toHaveBeenCalledExactlyOnceWith({
      ...options,
      overrideAccess: false,
      req: undefined,
      user: undefined,
    });
  }
});

it("never lets a caller's own overrideAccess, req or user through", async () => {
  const { payload, typed } = stubLocalApi();
  getPayloadMock.mockResolvedValue(typed);
  const req = requestFrom({ payload: typed });
  const otherReq = { user: { id: 99 } } as unknown as PayloadRequest;
  const smuggled = { overrideAccess: true, req: otherReq, user: { id: 99 } };

  expect(payload.find).not.toHaveBeenCalled();

  // @ts-expect-error -- the type refuses these; this checks the runtime backstop behind it.
  await queryAsUser({ req }).find({ collection: "media", ...smuggled });
  // @ts-expect-error -- as above, for the public wrapper.
  await (await queryAsPublic()).find({ collection: "pages", ...smuggled });

  expect(payload.find).toHaveBeenNthCalledWith(1, {
    collection: "media",
    overrideAccess: false,
    req,
    user: adminOfA,
  });
  expect(payload.find).toHaveBeenNthCalledWith(2, {
    collection: "pages",
    overrideAccess: false,
    req: undefined,
    user: undefined,
  });
});

it("refuses overrideAccess, req and user at compile time, on every method", async () => {
  const { payload, typed } = stubLocalApi();
  getPayloadMock.mockResolvedValue(typed);
  const req = requestFrom({ payload: typed });
  const asUser = queryAsUser({ req });
  const asPublic = await queryAsPublic();

  // `pnpm check-types` fails if any of these compiles. They also run, and
  // the wrapper's own values are still what reach Payload.
  // @ts-expect-error -- overrideAccess is the wrapper's to set.
  await asUser.find({ collection: "media", overrideAccess: true });
  // @ts-expect-error -- req is the wrapper's to set.
  await asUser.findByID({ collection: "media", id: 1, req });
  // @ts-expect-error -- user is the wrapper's to set.
  await asUser.count({ collection: "media", user: adminOfA });
  // @ts-expect-error -- overrideAccess is the wrapper's to set.
  await asPublic.count({ collection: "pages", overrideAccess: true });
  // @ts-expect-error -- req is the wrapper's to set.
  await asPublic.find({ collection: "pages", req });
  // @ts-expect-error -- user is the wrapper's to set.
  await asPublic.findByID({ collection: "pages", id: 1, user: adminOfA });

  const calls = [payload.find, payload.findByID, payload.count].flatMap(
    ({ mock }) => mock.calls,
  );
  expect(calls).toHaveLength(6);
  for (const [options] of calls)
    expect(options).toMatchObject({ overrideAccess: false });
});

it("signedInRequest builds a request for the user the headers sign in, carrying the headers", async () => {
  const auth = vi.fn().mockResolvedValue({ permissions: {}, user: adminOfA });
  const payload = { auth } as unknown as Payload;
  const built = { user: adminOfA } as unknown as PayloadRequest;
  getPayloadMock.mockResolvedValue(payload);
  createLocalReqMock.mockResolvedValue(built);
  const headers = new Headers({ cookie: "payload-token=abc" });

  expect(auth).not.toHaveBeenCalled();

  const { req } = await signedInRequest({ headers });

  expect(auth).toHaveBeenCalledExactlyOnceWith({ headers });
  expect(createLocalReqMock).toHaveBeenCalledExactlyOnceWith(
    { req: { headers }, user: adminOfA },
    payload,
  );
  expect(req).toBe(built);
});

it("signedInRequest is null when the headers sign nobody in", async () => {
  // Payload's auth resolves to an object for nobody, not to null.
  const auth = vi.fn().mockResolvedValue({ permissions: {}, user: null });
  getPayloadMock.mockResolvedValue({ auth } as unknown as Payload);

  expect(await signedInRequest({ headers: new Headers() })).toEqual({
    req: null,
  });
  expect(createLocalReqMock).not.toHaveBeenCalled();
});
