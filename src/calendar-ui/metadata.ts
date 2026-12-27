import type { Moment } from "moment";

import type { ICalendarSource, IDayMetadata } from "./types";

async function metadataReducer(
  promisedMetadata: Promise<IDayMetadata>[]
): Promise<IDayMetadata> {
  const meta = {
    dots: [],
    classes: [],
    dataAttributes: {},
  };
  const metas = await Promise.all(promisedMetadata.map(promise => promise.catch((): IDayMetadata => ({}))));
  return metas.reduce(
    (acc, meta) => ({
      classes: [...acc.classes, ...(meta.classes || [])],
      dataAttributes: Object.assign(acc.dataAttributes, meta.dataAttributes),
      dots: [...acc.dots, ...(meta.dots || [])],
    }),
    meta
  );
}

export async function getDailyMetadata(
  sources: ICalendarSource[],
  date: Moment,
  ..._args: unknown[]
): Promise<IDayMetadata> {
  return metadataReducer(
    sources
      .filter((source) => !!source.getDailyMetadata)
      .map(async (source) => source.getDailyMetadata ? source.getDailyMetadata(date) : Promise.resolve({ dots: [], classes: [] }))
  );
}

export async function getWeeklyMetadata(
  sources: ICalendarSource[],
  date: Moment,
  ..._args: unknown[]
): Promise<IDayMetadata> {
  return metadataReducer(
    sources
      .filter((source) => !!source.getWeeklyMetadata)
      .map(async (source) => source.getWeeklyMetadata ? source.getWeeklyMetadata(date) : Promise.resolve({ dots: [], classes: [] }))
  );
}
