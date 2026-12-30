import {
  isCloudflareAccessRedirect,
  OFFLINE_PROBE_TARGETS,
  type ProbeTarget,
  type ServiceProbeStatus,
  type ServiceStatusResponse,
} from "../../../lib/service-status";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const PROBE_TIMEOUT_MS = 4000;

function isGpuGardenHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "gpu.garden" ||
        parsed.hostname.endsWith(".gpu.garden"))
    );
  } catch {
    return false;
  }
}

async function probeTarget(
  target: ProbeTarget,
  cfAccessClientId: string | undefined,
  cfAccessClientSecret: string | undefined,
): Promise<readonly [string, ServiceProbeStatus]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  const headers: Record<string, string> = {
    "User-Agent": "gpu-garden-status-probe/1.0",
  };

  if (
    cfAccessClientId &&
    cfAccessClientSecret &&
    isGpuGardenHttpsUrl(target.href)
  ) {
    headers["CF-Access-Client-Id"] = cfAccessClientId;
    headers["CF-Access-Client-Secret"] = cfAccessClientSecret;
  }

  try {
    const response = await fetch(target.href, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers,
    });

    try {
      await response.body?.cancel();
    } catch {
      // Ignore stream cancellation errors after status/header inspection.
    }

    const { status } = response;
    if (status >= 500) {
      return [target.name, "offline"];
    }
    if (status >= 300 && status < 400) {
      const location = response.headers.get("location");
      return [
        target.name,
        isCloudflareAccessRedirect(location) ? "gated" : "online",
      ];
    }
    if ((status >= 200 && status < 300) || status === 401 || status === 405) {
      return [target.name, "online"];
    }

    return [target.name, "offline"];
  } catch {
    return [target.name, "offline"];
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(): Promise<Response> {
  const cfAccessClientId = process.env.CF_ACCESS_CLIENT_ID?.trim() || undefined;
  const cfAccessClientSecret =
    process.env.CF_ACCESS_CLIENT_SECRET?.trim() || undefined;

  const entries = await Promise.all(
    OFFLINE_PROBE_TARGETS.map((target) =>
      probeTarget(target, cfAccessClientId, cfAccessClientSecret),
    ),
  );

  const payload: ServiceStatusResponse = {
    checkedAt: new Date().toISOString(),
    statuses: Object.fromEntries(entries),
  };

  return Response.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
