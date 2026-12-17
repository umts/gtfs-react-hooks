import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import useGtfsSchedule from "../lib/useGtfsSchedule.js";
import renderHookWithQueryClient, { fetchResponse } from "./renderHookWithQueryClient.js";

import parsedSchedule from "./fixtures/schedule.json";
const rawSchedule = new Uint8Array(fs.readFileSync("test/fixtures/schedule.zip"));

describe("useGtfsSchedule", () => {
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
    const { result } = renderHookWithQueryClient(() => useGtfsSchedule("/schedule.zip", 1000));

    expect(result.current.data).toBeUndefined();
  });

  it("retains cached schedule data on request errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(fetchResponse(rawSchedule))
        .mockResolvedValueOnce(fetchResponse(undefined, 503)),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsSchedule("/schedule.zip", 1000));
    await vi.waitFor(() => expect(result.current.data).toEqual(parsedSchedule));

    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toEqual(parsedSchedule);
  });

  it("returns parsed schedule data when resolved to a Uint8Array", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse(rawSchedule))),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsSchedule("/schedule.zip", 1000));

    await vi.waitFor(() => expect(result.current.data).toEqual(parsedSchedule));
  });

  it("periodically re-resolves according to the given timeout and retry values", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(fetchResponse(rawSchedule))
      .mockResolvedValueOnce(fetchResponse(undefined, 503))
      .mockResolvedValueOnce(fetchResponse(rawSchedule));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsSchedule("/schedule.zip", 5000, 1000),
    );

    await vi.waitFor(() => expect(result.current.data).toEqual(parsedSchedule));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // create a problem and wait for the next regular refresh
    await vi.advanceTimersByTimeAsync(5000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toEqual(parsedSchedule);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // fix problem and wait for the next retry refresh
    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.data).toEqual(parsedSchedule));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
