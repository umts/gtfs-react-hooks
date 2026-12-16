import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useGtfsQuery from "../lib/useGtfsQuery.js";

const resolveData = () => Promise.resolve("data");

describe("useGtfsQuery", () => {
  it("returns undefined when unresolved", () => {
    const { result } = renderHook(() => useGtfsQuery(resolveData, 1000, 1000, "test"));
    expect(result.current).toBeUndefined();
  });

  it("returns resolution when resolved", async () => {
    const { result } = renderHook(() => useGtfsQuery(resolveData, 5000, 1000, "test"));
    await vi.waitFor(() => expect(result.current).toEqual("data"));
  });

  it("uses the new resolver for the next refresh", async () => {
    const firstResolver = vi.fn(() => Promise.resolve("first"));
    const nextResolver = vi.fn(() => Promise.resolve("next"));
    const { result, rerender } = renderHook(
      ({ resolve }) => useGtfsQuery(resolve, 5000, 1000, "test"),
      { initialProps: { resolve: firstResolver } },
    );

    await vi.waitFor(() => expect(result.current).toBe("first"));
    rerender({ resolve: nextResolver });
    vi.advanceTimersByTime(5000);
    await vi.waitFor(() => expect(result.current).toBe("next"));
    expect(nextResolver).toHaveBeenCalledTimes(1);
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
    vi.advanceTimersByTime(5000);
    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(result.current).toBeUndefined());

    vi.advanceTimersByTime(1000);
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
    vi.advanceTimersByTime(5000);

    await vi.waitFor(() => expect(result.current).toEqual(undefined));
    expect(resolve).toHaveBeenCalledTimes(2);

    // fix problem and wait for the next retry refresh
    resolve.mockImplementationOnce(() => Promise.resolve("data"));
    vi.advanceTimersByTime(1000);

    await vi.waitFor(() => expect(result.current).toEqual("data"));
    expect(resolve).toHaveBeenCalledTimes(3);

    // wait for the next regular refresh
    vi.advanceTimersByTime(5000);

    expect(resolve).toHaveBeenCalledTimes(4);
  });
});
