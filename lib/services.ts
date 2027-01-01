import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "smol-toml";

export type ServiceLink = {
  category: string;
  name: string;
  href: string;
  description?: string;
  icon?: string;
  hoverIcon?: string;
  disabled?: boolean;
};

export type ServiceGroup = {
  title: string;
  services: ServiceLink[];
};

type ServicesToml = {
  services?: unknown;
};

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
    (candidate.icon !== undefined && typeof candidate.icon !== "string") ||
    (candidate.hoverIcon !== undefined &&
      typeof candidate.hoverIcon !== "string") ||
    (candidate.disabled !== undefined &&
      typeof candidate.disabled !== "boolean")
  ) {
    return null;
  }

  return {
    category: candidate.category,
    name: candidate.name,
    href: candidate.href,
    ...(candidate.description !== undefined
      ? { description: candidate.description }
      : {}),
    ...(candidate.icon !== undefined ? { icon: candidate.icon } : {}),
    ...(candidate.hoverIcon !== undefined
      ? { hoverIcon: candidate.hoverIcon }
      : {}),
    ...(candidate.disabled !== undefined
      ? { disabled: candidate.disabled }
      : {}),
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
