import GtfsRealtimeBindings from "gtfs-realtime-bindings";
import useGtfsQuery from "./useGtfsQuery.js";

function parseRealtime(rawData) {
  return GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(rawData);
}

export default function useGtfsRealtime(resolve, timeout, retry = 1000) {
  return useGtfsQuery(resolve, timeout, retry, "realtime", parseRealtime);
}
