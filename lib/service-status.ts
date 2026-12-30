export type ServiceProbeStatus = "online" | "offline" | "gated";

export type ServiceStatusResponse = {
  checkedAt: string;
  statuses: Record<string, ServiceProbeStatus>;
};

export type ProbeTarget = {
  name: string;
  href: string;
};

/**
 * Strict server-side allow-list of relocating services to probe.
 * Client requests never supply target URLs.
 */
export const OFFLINE_PROBE_TARGETS: readonly ProbeTarget[] = [
  { name: "SwarmUI", href: "https://swarmui.gpu.garden/" },
  { name: "MooshieUI", href: "https://mooshieui.gpu.garden/" },
  { name: "Open WebUI", href: "https://oui.gpu.garden/" },
  { name: "SillyTavern", href: "https://novel.gpu.garden/" },
  { name: "Fartgram", href: "https://fartgram.gpu.garden/" },
  { name: "Prompt History", href: "https://prompts.gpu.garden/" },
];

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
