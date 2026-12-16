import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useFetchResolver from "../lib/useFetchResolver.js";
import useGtfsQuery from "../lib/useGtfsQuery.js";

const resolveData = () => Promise.resolve("data");
const parseText = (data) => new TextDecoder().decode(data);

describe("useGtfsQuery", () => {
  it("returns undefined when unresolved", () => {
    const { result } = renderHook(() => useGtfsQuery(resolveData, 1000, 1000, "test"));
    expect(result.current).toBeUndefined();
  });

  it("returns resolution when resolved", async () => {
    const { result } = renderHook(() => useGtfsQuery(resolveData, 5000, 1000, "test"));
    await vi.waitFor(() => expect(result.current).toEqual("data"));
  });

  it("fetches immediately when a custom resolver changes", async () => {
    const firstResolver = vi.fn(() => Promise.resolve("first"));
    const nextResolver = vi.fn(() => Promise.resolve("next"));
    const { result, rerender } = renderHook(
      ({ resolve }) => useGtfsQuery(resolve, 5000, 1000, "test"),
      { initialProps: { resolve: firstResolver } },
    );

    await vi.waitFor(() => expect(result.current).toBe("first"));
    rerender({ resolve: nextResolver });
    await vi.waitFor(() => expect(result.current).toBe("next"));
    expect(nextResolver).toHaveBeenCalledTimes(1);
  });

  it("fetches immediately when the useFetchResolver URL changes", async () => {
    const fetchMock = vi.fn((url) =>
      Promise.resolve({
        status: 200,
        arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url).buffer),
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { result, rerender } = renderHook(
      ({ url }) => useGtfsQuery(useFetchResolver(url), 86_400_000, 1000, "source", parseText),
      { initialProps: { url: "feed-a" } },
    );

    await vi.waitFor(() => expect(result.current).toBe("feed-a"));
    rerender({ url: "feed-b" });
    await vi.waitFor(() => expect(result.current).toBe("feed-b"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not fetch when only timing options change", async () => {
    const resolve = vi.fn(() => Promise.resolve("data"));
    const { result, rerender } = renderHook(
      ({ timeout, retry }) => useGtfsQuery(resolve, timeout, retry, "timing"),
      { initialProps: { timeout: 5000, retry: 1000 } },
    );

    await vi.waitFor(() => expect(result.current).toBe("data"));
    rerender({ timeout: 6000, retry: 2000 });
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("retries resolver errors on the retry interval", async () => {
    const resolve = vi.fn(() => Promise.reject(new Error("network error")));
    renderHook(() => useGtfsQuery(resolve, 5000, 1000, "resolver-error"));

    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(2));
  });

  it("does not start overlapping refreshes while a retry is pending", async () => {
    let finishPendingRequest;
    const resolve = vi
      .fn()
      .mockResolvedValueOnce("initial")
      .mockImplementationOnce(() => Promise.resolve())
      .mockImplementationOnce(
        () =>
          new Promise((resolveRequest) => {
            finishPendingRequest = resolveRequest;
          }),
      );
    const { result } = renderHook(() => useGtfsQuery(resolve, 5000, 1000, "test"));

    await vi.waitFor(() => expect(result.current).toBe("initial"));
    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(result.current).toBeUndefined());

    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(3));
    vi.advanceTimersByTime(4000);
    expect(resolve).toHaveBeenCalledTimes(3);

    await act(async () => {
      finishPendingRequest("recovered");
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current).toBe("recovered"));
  });

  it("periodically re-resolves according to the given timeout and retry values", async () => {
    const resolve = vi.fn();
    resolve.mockImplementationOnce(() => Promise.resolve("data"));
    const { result } = renderHook(() => useGtfsQuery(resolve, 5000, 1000, "test"));

    await vi.waitFor(() => expect(result.current).toEqual("data"));
    expect(resolve).toHaveBeenCalledTimes(1);

    // create a problem and wait for the next regular refresh
    resolve.mockImplementationOnce(() => Promise.resolve());
    await vi.advanceTimersByTimeAsync(5000);

    await vi.waitFor(() => expect(result.current).toEqual(undefined));
    expect(resolve).toHaveBeenCalledTimes(2);

    // fix problem and wait for the next retry refresh
    resolve.mockImplementationOnce(() => Promise.resolve("data"));
    await vi.advanceTimersByTimeAsync(1000);

    await vi.waitFor(() => expect(result.current).toEqual("data"));
    expect(resolve).toHaveBeenCalledTimes(3);

    // wait for the next regular refresh
    await vi.advanceTimersByTimeAsync(5000);

    expect(resolve).toHaveBeenCalledTimes(4);
  });
});
