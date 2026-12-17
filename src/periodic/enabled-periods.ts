import { granularities, type Granularity, type PeriodicNotesConfig } from "./types";

/** Commands follow enabled periods. The first active period owns the ribbon. */
export function enabledPeriods(config: PeriodicNotesConfig): Granularity[] {
  return config.enabled ? granularities.filter(period => config[period]?.enabled) : [];
}
