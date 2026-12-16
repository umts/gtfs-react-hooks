import { camelCase } from "change-case";
import useGtfsQuery from "./useGtfsQuery.js";
import { parseCsvAsync, unzipAsync } from "./parsers.js";

function removeExtension(filename) {
  return filename.replace(/\.[^/.]+$/u, "");
}

async function parseSchedule(rawScheduleData, { previousData, onProgress }) {
  const dataCache = { ...previousData };
  await Promise.all(
    Object.entries(await unzipAsync(rawScheduleData)).map(async ([filename, uint8arr]) => {
      dataCache[camelCase(removeExtension(filename))] = await parseCsvAsync(
        new TextDecoder().decode(uint8arr),
      );
      onProgress({ ...dataCache });
    }),
  );
  return dataCache;
}

export default function useGtfsSchedule(resolve, timeout, retry = 1000) {
  return useGtfsQuery(resolve, timeout, retry, "schedule", parseSchedule);
}
