export {
  OFFLINE_PROBE_TARGETS,
  type ProbeTarget,
} from "./probe-targets.generated";

export type ServiceProbeStatus = "online" | "offline" | "gated";

export type ServiceStatusResponse = {
  checkedAt: string;
  statuses: Record<string, ServiceProbeStatus>;
};

export function isServiceProbeStatus(
  value: unknown,
): value is ServiceProbeStatus {
  return value === "online" || value === "offline" || value === "gated";
}

export function isCloudflareAccessRedirect(location: string | null): boolean {
  if (!location) {
    return false;
  }

  const normalized = location.toLowerCase();
  return (
    normalized.includes(".cloudflareaccess.com") ||
    normalized.includes("/cdn-cgi/access/login")
  );
}
