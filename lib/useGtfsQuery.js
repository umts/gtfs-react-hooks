import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

const identity = (data) => data;

function createQueryOptions(resolve, retry, parse, queryClient, queryKey) {
  return {
    queryKey,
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
    refetchInterval: (queryState) =>
      queryState.state.data === undefined || queryState.state.status === "error" ? retry : false,
    refetchIntervalInBackground: true,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
  };
}

export default function useGtfsQuery(resolve, timeout, retry, type, parse = identity) {
  const [queryClient] = useState(() => new QueryClient());
  const queryKey = useMemo(() => ["gtfs", type], [type]);
  const options = useMemo(
    () => createQueryOptions(resolve, retry, parse, queryClient, queryKey),
    [parse, queryClient, queryKey, resolve, retry],
  );
  const refreshOptions = useMemo(
    () => ({ ...options, refetchInterval: timeout, refetchOnMount: false }),
    [options, timeout],
  );
  const [observer] = useState(() => new QueryObserver(queryClient, options));
  const [refreshObserver] = useState(() => new QueryObserver(queryClient, refreshOptions));
  const previousOptions = useRef(options);
  const previousRefreshOptions = useRef(refreshOptions);

  useEffect(() => {
    if (previousOptions.current !== options) {
      previousOptions.current = options;
      observer.setOptions(options);
    }
  }, [observer, options]);
  useEffect(() => {
    if (previousRefreshOptions.current !== refreshOptions) {
      previousRefreshOptions.current = refreshOptions;
      refreshObserver.setOptions(refreshOptions);
    }
  }, [refreshObserver, refreshOptions]);
  // QueryObserver schedules its refresh interval only while subscribed.
  useEffect(
    () => refreshObserver.subscribe(() => refreshObserver.getCurrentResult()),
    [refreshObserver],
  );
  useEffect(() => () => queryClient.clear(), [queryClient]);

  const subscribe = useCallback(
    (onStoreChange) => {
      const unsubscribe = observer.subscribe(onStoreChange);
      observer.updateResult();
      return unsubscribe;
    },
    [observer],
  );
  const getSnapshot = useCallback(() => observer.getCurrentResult(), [observer]);
  const query = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return query.isError ? undefined : query.data;
}
