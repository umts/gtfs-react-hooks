import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import useGtfsQuery from "./useGtfsQuery.js";

function parseRealtime(rawData) {
  return GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(rawData);
}

export default function useGtfsRealtime(url, timeout, retry = 1000) {
  return useGtfsQuery(url, timeout, retry, "realtime", parseRealtime);
}
