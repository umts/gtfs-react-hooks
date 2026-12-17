import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import useGtfsScheduleCsv from "../lib/useGtfsScheduleCsv.js";
import renderHookWithQueryClient, { fetchResponse } from "./renderHookWithQueryClient.js";

import parsedFile from "./fixtures/routes.json";
const rawFile = new Uint8Array(fs.readFileSync("test/fixtures/routes.txt"));

describe("useGtfsScheduleCsv", () => {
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
    const { result } = renderHookWithQueryClient(() => useGtfsScheduleCsv("/routes.txt", 1000));

    expect(result.current.data).toBeUndefined();
  });

  it("retains parsed data on request errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(fetchResponse(rawFile))
        .mockResolvedValueOnce(fetchResponse(undefined, 503)),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsScheduleCsv("/routes.txt", 1000));
    await vi.waitFor(() => expect(result.current.data).toEqual(parsedFile.routes));

    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toEqual(parsedFile.routes);
  });

  it("returns parsed route data when resolved to a csv file", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse(rawFile))),
    );
    const { result } = renderHookWithQueryClient(() => useGtfsScheduleCsv("/routes.txt", 1000));
    await vi.waitFor(() => expect(result.current.data).toEqual(parsedFile.routes));
  });

  it("periodically re-resolves according to the given timeout and retry values", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(fetchResponse(rawFile))
      .mockResolvedValueOnce(fetchResponse(undefined, 503))
      .mockResolvedValueOnce(fetchResponse(rawFile));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsScheduleCsv("/routes.txt", 5000, 1000),
    );

    await vi.waitFor(() => expect(result.current.data).toEqual(parsedFile.routes));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // create a problem and wait for the next regular refresh
    await vi.advanceTimersByTimeAsync(5000);

    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toEqual(parsedFile.routes);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // fix problem and wait for the next retry refresh
    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current.data).toEqual(parsedFile.routes));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
