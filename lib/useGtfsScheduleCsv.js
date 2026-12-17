import useGtfsQuery from "./useGtfsQuery.js";
import { parseCsvAsync } from "./parsers.js";

function parseScheduleCsv(rawData) {
  return parseCsvAsync(new TextDecoder().decode(rawData));
}

export default function useGtfsScheduleCsv(url, timeout, retry = 1000) {
  return useGtfsQuery(url, timeout, retry, "schedule-csv", parseScheduleCsv);
}
