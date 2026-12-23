import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import useGtfsRealtime from "../lib/useGtfsRealtime.js";
import renderHookWithQueryClient, { fetchResponse } from "./renderHookWithQueryClient.js";

import parsedRealtime from "./fixtures/realtime.json";
const rawRealtime = new Uint8Array(fs.readFileSync("test/fixtures/realtime.proto"));

describe("useGtfsRealtime", () => {
  it("returns undefined when unresolved", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, { signal }) =>
          new Promise((resolve) => {
            signal.addEventListener("abort", () => resolve(fetchResponse(undefined, 503)), {
              once: true,
            });
          }),
      ),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsRealtime("/realtime.proto", 1000));

    expect(result.current.data).toBeUndefined();
  });

  it("returns undefined when resolved to undefined", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(fetchResponse(rawRealtime))
        .mockResolvedValueOnce(fetchResponse(undefined, 503)),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsRealtime("/realtime.proto", 1000));
    await vi.waitFor(() => expect(result.current.data.toJSON()).toEqual(parsedRealtime));

    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data.toJSON()).toEqual(parsedRealtime);
  });

  it("returns parsed realtime data when resolved to a Uint8Array", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse(rawRealtime))),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsRealtime("/realtime.proto", 1000));

    await vi.waitFor(() =>
      expect(result.current.data).toBeInstanceOf(GtfsRealtimeBindings.transit_realtime.FeedMessage),
    );
    expect(result.current.data.toJSON()).toEqual(parsedRealtime);
  });

  it("periodically re-resolves according to the given timeout and retry values", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(fetchResponse(rawRealtime))
      .mockResolvedValueOnce(fetchResponse(undefined, 503))
      .mockResolvedValueOnce(fetchResponse(rawRealtime));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsRealtime("/realtime.proto", 5000, 1000),
    );

    await vi.waitFor(() => expect(result.current.data.toJSON()).toEqual(parsedRealtime));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // create a problem and wait for the next regular refresh
    await vi.advanceTimersByTimeAsync(5000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data.toJSON()).toEqual(parsedRealtime);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // fix problem and wait for the next retry refresh
    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.data.toJSON()).toEqual(parsedRealtime));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
