import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "smol-toml";

export const FOOTER_ICON_NAMES = [
  "coffee",
  "twitch",
  "globe",
  "heart",
  "message-circle",
  "external",
] as const;

export type FooterIconName = (typeof FOOTER_ICON_NAMES)[number];

export type ServiceLink = {
  category: string;
  name: string;
  href: string;
  description?: string;
  icon?: string;
  hoverIcon?: string;
  footerIcon?: FooterIconName;
  offline?: boolean;
};

export type ServiceGroup = {
  title: string;
  services: ServiceLink[];
};

export type ServiceCatalog = {
  groups: ServiceGroup[];
  categoryLabels: Record<string, string>;
};

type ServicesToml = {
  categories?: unknown;
  services?: unknown;
};

const SAFE_IMAGE_EXTENSIONS = [
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".svg",
  ".ico",
  ".gif",
  ".avif",
];

export function isFooterIconName(value: unknown): value is FooterIconName {
  return (
    typeof value === "string" &&
    (FOOTER_ICON_NAMES as readonly string[]).includes(value)
  );
}

export function isSafeHttpUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeLocalAssetPath(value: string): boolean {
  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  return SAFE_IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function parseOptionalLocalAssetPath(value: unknown): string | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  return isSafeLocalAssetPath(trimmed) ? trimmed : null;
}

function parseCategories(rawCategories: unknown): Record<string, string> {
  if (!rawCategories || typeof rawCategories !== "object" || Array.isArray(rawCategories)) {
    return {};
  }

  const labels: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawCategories)) {
    const trimmedKey = key.trim();
    if (trimmedKey && typeof value === "string" && value.trim()) {
      labels[trimmedKey] = value.trim();
    }
  }
  return labels;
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

  const icon = parseOptionalLocalAssetPath(candidate.icon);
  const hoverIcon = parseOptionalLocalAssetPath(candidate.hoverIcon);
  if (icon === null || hoverIcon === null) {
    return null;
  }

  let footerIcon: FooterIconName | undefined;
  if (candidate.footerIcon !== undefined) {
    if (typeof candidate.footerIcon !== "string") {
      return null;
    }
    const trimmedFooterIcon = candidate.footerIcon.trim();
    if (trimmedFooterIcon) {
      if (!isFooterIconName(trimmedFooterIcon)) {
        return null;
      }
      footerIcon = trimmedFooterIcon;
    }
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
    ...(icon ? { icon } : {}),
    ...(hoverIcon ? { hoverIcon } : {}),
    ...(footerIcon ? { footerIcon } : {}),
    ...(offline ? { offline } : {}),
  };
}

export async function getServiceCatalog(): Promise<ServiceCatalog> {
  const filePath = join(process.cwd(), "app", "services.toml");
  const source = await readFile(filePath, "utf8");
  const parsed = parse(source) as ServicesToml;

  const categoryLabels = parseCategories(parsed.categories);

  if (!Array.isArray(parsed.services)) {
    return { groups: [], categoryLabels };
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

  const groups = Array.from(grouped.entries()).map(([title, services]) => ({
    title,
    services,
  }));

  return { groups, categoryLabels };
}

export async function getServiceGroups(): Promise<ServiceGroup[]> {
  const catalog = await getServiceCatalog();
  return catalog.groups;
}
