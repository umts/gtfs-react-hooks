import { QueryClient, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

const identity = (data) => data;

function createQueryOptions(resolve, timeout, retry, parse, queryClient, type) {
  const queryKey = ["gtfs", type];
  return {
    queryKey,
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      const rawData = await resolve();
      if (rawData === undefined) {
        throw new Error("GTFS resolver returned no data");
      }
      return parse(rawData, {
        previousData: queryClient.getQueryData(queryKey),
        onProgress: (data) => queryClient.setQueryData(queryKey, data),
      });
    },
    refetchInterval: (query) =>
      query.state.status === "error" || query.state.data === undefined ? retry : timeout,
    refetchIntervalInBackground: true,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
  };
}

export default function useGtfsQuery(resolve, timeout, retry, type, parse = identity) {
  const [queryClient] = useState(() => new QueryClient());
  useEffect(() => () => queryClient.clear(), [queryClient]);
  const previousResolve = useRef(resolve);
  const { data, isError, refetch } = useQuery(
    useMemo(
      () => createQueryOptions(resolve, timeout, retry, parse, queryClient, type),
      [parse, queryClient, resolve, retry, timeout, type],
    ),
    queryClient,
  );

  useEffect(() => {
    if (previousResolve.current !== resolve) {
      previousResolve.current = resolve;
      refetch();
    }
  }, [refetch, resolve]);

  return isError ? undefined : data;
}
