import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

const identity = (data) => data;

function createQueryOptions(url, timeout, retry, parse, queryClient, type) {
  const queryKey = ["gtfs", type, url];
  return {
    queryKey,
    placeholderData: (previousData) => previousData,
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal });
      if (response.status !== 200) {
        throw new Error(`GTFS request failed with status ${response.status}`);
      }
      return parse(new Uint8Array(await response.arrayBuffer()), {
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

export default function useGtfsQuery(url, timeout, retry, type, parse = identity) {
  const queryClient = useQueryClient();
  return useQuery(
    useMemo(
      () => createQueryOptions(url, timeout, retry, parse, queryClient, type),
      [parse, queryClient, retry, timeout, type, url],
    ),
  );
}
