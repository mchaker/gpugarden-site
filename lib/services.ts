import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "smol-toml";

export type ServiceLink = {
  category: string;
  name: string;
  href: string;
  description?: string;
  offline?: boolean;
};

export type ServiceGroup = {
  title: string;
  services: ServiceLink[];
};

type ServicesToml = {
  services?: unknown;
};

function isSafeHttpUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function parseServiceLink(value: unknown): ServiceLink | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.category !== "string" ||
    typeof candidate.name !== "string" ||
    typeof candidate.href !== "string" ||
    (candidate.description !== undefined &&
      typeof candidate.description !== "string") ||
    (candidate.offline !== undefined && typeof candidate.offline !== "boolean")
  ) {
    return null;
  }

  const category = candidate.category.trim();
  const name = candidate.name.trim();
  const href = candidate.href.trim();

  if (!category || !name || !isSafeHttpUrl(href)) {
    return null;
  }

  const description = candidate.description?.trim() || undefined;
  const offline = candidate.offline === true ? true : undefined;

  return {
    category,
    name,
    href,
    ...(description ? { description } : {}),
    ...(offline ? { offline } : {}),
  };
}

export async function getServiceGroups(): Promise<ServiceGroup[]> {
  const filePath = join(process.cwd(), "app", "services.toml");
  const source = await readFile(filePath, "utf8");
  const parsed = parse(source) as ServicesToml;

  if (!Array.isArray(parsed.services)) {
    return [];
  }

  const grouped = new Map<string, ServiceLink[]>();

  for (const rawEntry of parsed.services) {
    const entry = parseServiceLink(rawEntry);
    if (!entry) {
      continue;
    }

    const group = grouped.get(entry.category);
    if (group) {
      group.push(entry);
    } else {
      grouped.set(entry.category, [entry]);
    }
  }

  return Array.from(grouped.entries()).map(([title, services]) => ({
    title,
    services,
  }));
}
