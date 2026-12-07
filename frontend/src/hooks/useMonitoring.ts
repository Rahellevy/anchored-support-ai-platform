import { useQuery } from "@tanstack/react-query";
import { getMonitoringSummary } from "../api/monitoring.ts";

export const monitoringKeys = { summary: ["admin", "monitoring"] as const };

/** Refreshes every minute while the page is open. */
export function useMonitoringSummary() {
  return useQuery({
    queryKey: monitoringKeys.summary,
    queryFn: getMonitoringSummary,
    refetchInterval: 60_000,
  });
}
