import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import renderHookWithQueryClient, { fetchResponse } from "./renderHookWithQueryClient.js";
import useGtfsQuery from "../lib/useGtfsQuery.js";

const parseText = (data) => new TextDecoder().decode(data);

describe("useGtfsQuery", () => {
  it("returns undefined while unresolved", () => {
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
    const { result } = renderHookWithQueryClient(() => useGtfsQuery("feed", 1000, 1000, "test"));
    expect(result.current.data).toBeUndefined();
  });

  it("returns parsed data when resolved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse("data"))),
    );
    const { result } = renderHookWithQueryClient(() =>
      useGtfsQuery("feed", 5000, 1000, "test", parseText),
    );
    await vi.waitFor(() => expect(result.current.data).toBe("data"));
  });

  it("returns raw bytes when no parser is supplied", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(fetchResponse("data"))),
    );
    const { result } = renderHookWithQueryClient(() =>
      useGtfsQuery("feed", 5000, 1000, "identity"),
    );
    await vi.waitFor(() => expect(Array.from(result.current.data)).toEqual([100, 97, 116, 97]));
  });

  it("fetches immediately when the URL changes", async () => {
    const fetchMock = vi.fn((url) => Promise.resolve(fetchResponse(url)));
    vi.stubGlobal("fetch", fetchMock);
    const { result, rerender } = renderHookWithQueryClient(
      ({ url }) => useGtfsQuery(url, 86_400_000, 1000, "source", parseText),
      { initialProps: { url: "feed-a" } },
    );

    await vi.waitFor(() => expect(result.current.data).toBe("feed-a"));
    rerender({ url: "feed-b" });
    await vi.waitFor(() => expect(result.current.data).toBe("feed-b"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not fetch when only timing options change", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(fetchResponse("data")));
    vi.stubGlobal("fetch", fetchMock);
    const { result, rerender } = renderHookWithQueryClient(
      ({ timeout, retry }) => useGtfsQuery("feed", timeout, retry, "timing", parseText),
      { initialProps: { timeout: 5000, retry: 1000 } },
    );

    await vi.waitFor(() => expect(result.current.data).toBe("data"));
    rerender({ timeout: 6000, retry: 2000 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries request errors on the retry interval", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce(fetchResponse("data"));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsQuery("feed", 5000, 1000, "retry", parseText),
    );

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(result.current.data).toBe("data"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not start overlapping refreshes while a retry is pending", async () => {
    let finishPendingRequest;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(fetchResponse("initial"))
      .mockResolvedValueOnce(fetchResponse(undefined, 503))
      .mockImplementationOnce(
        () =>
          new Promise((resolveRequest) => {
            finishPendingRequest = resolveRequest;
          }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsQuery("feed", 5000, 1000, "overlap", parseText),
    );

    await vi.waitFor(() => expect(result.current.data).toBe("initial"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toBe("initial");
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    await vi.advanceTimersByTimeAsync(4000);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await act(async () => {
      finishPendingRequest(fetchResponse("recovered"));
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current.data).toBe("recovered"));
  });

  it("periodically re-fetches according to timeout and retry values", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(fetchResponse("data"))
      .mockResolvedValueOnce(fetchResponse(undefined, 503))
      .mockResolvedValueOnce(fetchResponse("data"))
      .mockResolvedValueOnce(fetchResponse("data"));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHookWithQueryClient(() =>
      useGtfsQuery("feed", 5000, 1000, "periodic", parseText),
    );

    await vi.waitFor(() => expect(result.current.data).toBe("data"));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(result.current.failureCount).toBeGreaterThan(0));
    expect(result.current.data).toBe("data");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(result.current.data).toBe("data"));
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
