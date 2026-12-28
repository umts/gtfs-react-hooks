import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useGtfsSchedule from "../lib/useGtfsSchedule.js";
import renderHookWithQueryClient, { fetchResponse } from "./renderHookWithQueryClient.js";

const { parseCsvAsync, unzipAsync } = vi.hoisted(() => ({
  parseCsvAsync: vi.fn(),
  unzipAsync: vi.fn(),
}));

vi.mock("../lib/parsers.js", () => ({ parseCsvAsync, unzipAsync }));

describe("useGtfsSchedule progressive parsing", () => {
  it("makes each file available as soon as it has been parsed", async () => {
    const deferredParsers = new Map();
    parseCsvAsync.mockImplementation(
      (text) =>
        new Promise((resolveParsed) => {
          deferredParsers.set(text, resolveParsed);
        }),
    );
    unzipAsync.mockResolvedValue({
      "routes.txt": new TextEncoder().encode("routes"),
      "agency.txt": new TextEncoder().encode("agency"),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse(new Uint8Array([1])))),
    );

    const { result } = renderHookWithQueryClient(() => useGtfsSchedule("/schedule.zip", 10000));

    await vi.waitFor(() => {
      expect(deferredParsers.size).toBe(2);
    });

    act(() => deferredParsers.get("routes")([{ routeId: "1" }]));
    await vi.waitFor(() => expect(result.current.data).toEqual({ routes: [{ routeId: "1" }] }));

    act(() => deferredParsers.get("agency")([{ agencyId: "A" }]));
    await vi.waitFor(() =>
      expect(result.current.data).toEqual({
        routes: [{ routeId: "1" }],
        agency: [{ agencyId: "A" }],
      }),
    );
  });
});
