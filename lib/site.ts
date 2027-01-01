import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "smol-toml";
import { isSafeHttpUrl, isSafeLocalAssetPath } from "./services";

export type HardwareItem = {
  count?: string;
  name: string;
  workload: string;
  infoTipLabel?: string;
  infoTipContent?: string;
};

export type RuleItem = {
  title: string;
  text: string;
};

export type SiteConfig = {
  site: {
    name: string;
    url: string;
    eyebrow: string;
    headline: string;
    tagline: string;
    metaDescription: string;
    operatorName: string;
    operatorHref: string;
    copyrightStartYear: number;
  };
  notice: {
    enabled: boolean;
    badge: string;
    message: string;
    eta?: string;
  };
  hero: {
    primaryCta: {
      label: string;
      href: string;
      tipLabel?: string;
      tipContent?: string;
    };
    secondaryCta: {
      enabled: boolean;
      serviceName: string;
      label: string;
      offlineLabel: string;
      offlineTooltip: string;
    };
    easterEgg: {
      enabled: boolean;
      src: string;
      alt: string;
      width: number;
      height: number;
      ariaLabel: string;
    };
  };
  hardware: {
    title: string;
    imageSrc: string;
    imageAlt: string;
    imageWidth: number;
    imageHeight: number;
    imageAriaLabel: string;
    items: HardwareItem[];
  };
  rules: {
    title: string;
    items: RuleItem[];
  };
};

type TomlObject = Record<string, unknown>;

function requireTable(parent: TomlObject, key: string, context: string): TomlObject {
  const value = parent[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`app/site.toml: missing table [${context}]`);
  }
  return value as TomlObject;
}

function requireString(table: TomlObject, key: string, context: string): string {
  const value = table[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`app/site.toml: [${context}].${key} must be a non-empty string`);
  }
  return value.trim();
}

function optionalString(table: TomlObject, key: string, context: string): string | undefined {
  const value = table[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error(`app/site.toml: [${context}].${key} must be a string`);
  }
  const trimmed = value.trim();
  return trimmed || undefined;
}

function requireBoolean(table: TomlObject, key: string, context: string): boolean {
  const value = table[key];
  if (typeof value !== "boolean") {
    throw new Error(`app/site.toml: [${context}].${key} must be a boolean`);
  }
  return value;
}

function requirePositiveInt(table: TomlObject, key: string, context: string): number {
  const value = table[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(`app/site.toml: [${context}].${key} must be a positive integer`);
  }
  return value;
}

function requireSafeHttpUrl(table: TomlObject, key: string, context: string): string {
  const value = requireString(table, key, context);
  if (!isSafeHttpUrl(value)) {
    throw new Error(`app/site.toml: [${context}].${key} must be a valid http(s) URL`);
  }
  return value;
}

function requireSafeAssetPath(table: TomlObject, key: string, context: string): string {
  const value = requireString(table, key, context);
  if (!isSafeLocalAssetPath(value)) {
    throw new Error(
      `app/site.toml: [${context}].${key} must be a safe local image path under /`,
    );
  }
  return value;
}

export function parseSiteConfig(tomlSource: string): SiteConfig {
  const root = parse(tomlSource) as TomlObject;

  const siteTable = requireTable(root, "site", "site");
  const noticeTable = requireTable(root, "notice", "notice");
  const heroTable = requireTable(root, "hero", "hero");
  const primaryCtaTable = requireTable(heroTable, "primaryCta", "hero.primaryCta");
  const secondaryCtaTable = requireTable(heroTable, "secondaryCta", "hero.secondaryCta");
  const easterEggTable = requireTable(heroTable, "easterEgg", "hero.easterEgg");
  const hardwareTable = requireTable(root, "hardware", "hardware");
  const rulesTable = requireTable(root, "rules", "rules");

  const noticeEnabled = requireBoolean(noticeTable, "enabled", "notice");
  const noticeBadge = noticeEnabled
    ? requireString(noticeTable, "badge", "notice")
    : (optionalString(noticeTable, "badge", "notice") ?? "");
  const noticeMessage = noticeEnabled
    ? requireString(noticeTable, "message", "notice")
    : (optionalString(noticeTable, "message", "notice") ?? "");

  const tipLabel = optionalString(primaryCtaTable, "tipLabel", "hero.primaryCta");
  const tipContent = optionalString(primaryCtaTable, "tipContent", "hero.primaryCta");

  const secondaryEnabled = requireBoolean(secondaryCtaTable, "enabled", "hero.secondaryCta");
  const secondaryCta = secondaryEnabled
    ? {
        enabled: true,
        serviceName: requireString(secondaryCtaTable, "serviceName", "hero.secondaryCta"),
        label: requireString(secondaryCtaTable, "label", "hero.secondaryCta"),
        offlineLabel: requireString(secondaryCtaTable, "offlineLabel", "hero.secondaryCta"),
        offlineTooltip: requireString(
          secondaryCtaTable,
          "offlineTooltip",
          "hero.secondaryCta",
        ),
      }
    : {
        enabled: false,
        serviceName: optionalString(secondaryCtaTable, "serviceName", "hero.secondaryCta") ?? "",
        label: optionalString(secondaryCtaTable, "label", "hero.secondaryCta") ?? "",
        offlineLabel:
          optionalString(secondaryCtaTable, "offlineLabel", "hero.secondaryCta") ?? "",
        offlineTooltip:
          optionalString(secondaryCtaTable, "offlineTooltip", "hero.secondaryCta") ?? "",
      };

  const easterEggEnabled = requireBoolean(easterEggTable, "enabled", "hero.easterEgg");
  const easterEgg = easterEggEnabled
    ? {
        enabled: true,
        src: requireSafeAssetPath(easterEggTable, "src", "hero.easterEgg"),
        alt: requireString(easterEggTable, "alt", "hero.easterEgg"),
        width: requirePositiveInt(easterEggTable, "width", "hero.easterEgg"),
        height: requirePositiveInt(easterEggTable, "height", "hero.easterEgg"),
        ariaLabel: requireString(easterEggTable, "ariaLabel", "hero.easterEgg"),
      }
    : {
        enabled: false,
        src: "/gpu-gardener.webp",
        alt: "",
        width: 1,
        height: 1,
        ariaLabel: "",
      };

  const rawHardwareItems = hardwareTable.items;
  if (!Array.isArray(rawHardwareItems) || rawHardwareItems.length === 0) {
    throw new Error("app/site.toml: [[hardware.items]] must contain at least one entry");
  }

  const hardwareItems: HardwareItem[] = rawHardwareItems.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`app/site.toml: hardware.items[${index}] must be a table`);
    }
    const item = raw as TomlObject;
    const context = `hardware.items[${index}]`;
    const count = optionalString(item, "count", context);
    const infoTipLabel = optionalString(item, "infoTipLabel", context);
    const infoTipContent = optionalString(item, "infoTipContent", context);

    return {
      ...(count ? { count } : {}),
      name: requireString(item, "name", context),
      workload: requireString(item, "workload", context),
      ...(infoTipLabel && infoTipContent
        ? { infoTipLabel, infoTipContent }
        : {}),
    };
  });

  const rawRuleItems = rulesTable.items;
  if (!Array.isArray(rawRuleItems) || rawRuleItems.length === 0) {
    throw new Error("app/site.toml: [[rules.items]] must contain at least one entry");
  }

  const ruleItems: RuleItem[] = rawRuleItems.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`app/site.toml: rules.items[${index}] must be a table`);
    }
    const item = raw as TomlObject;
    const context = `rules.items[${index}]`;
    return {
      title: requireString(item, "title", context),
      text: requireString(item, "text", context),
    };
  });

  return {
    site: {
      name: requireString(siteTable, "name", "site"),
      url: requireSafeHttpUrl(siteTable, "url", "site"),
      eyebrow: requireString(siteTable, "eyebrow", "site"),
      headline: requireString(siteTable, "headline", "site"),
      tagline: requireString(siteTable, "tagline", "site"),
      metaDescription: requireString(siteTable, "metaDescription", "site"),
      operatorName: requireString(siteTable, "operatorName", "site"),
      operatorHref: requireSafeHttpUrl(siteTable, "operatorHref", "site"),
      copyrightStartYear: requirePositiveInt(siteTable, "copyrightStartYear", "site"),
    },
    notice: {
      enabled: noticeEnabled,
      badge: noticeBadge,
      message: noticeMessage,
      ...(optionalString(noticeTable, "eta", "notice")
        ? { eta: optionalString(noticeTable, "eta", "notice") }
        : {}),
    },
    hero: {
      primaryCta: {
        label: requireString(primaryCtaTable, "label", "hero.primaryCta"),
        href: requireSafeHttpUrl(primaryCtaTable, "href", "hero.primaryCta"),
        ...(tipLabel && tipContent ? { tipLabel, tipContent } : {}),
      },
      secondaryCta,
      easterEgg,
    },
    hardware: {
      title: requireString(hardwareTable, "title", "hardware"),
      imageSrc: requireSafeAssetPath(hardwareTable, "imageSrc", "hardware"),
      imageAlt: requireString(hardwareTable, "imageAlt", "hardware"),
      imageWidth: requirePositiveInt(hardwareTable, "imageWidth", "hardware"),
      imageHeight: requirePositiveInt(hardwareTable, "imageHeight", "hardware"),
      imageAriaLabel: requireString(hardwareTable, "imageAriaLabel", "hardware"),
      items: hardwareItems,
    },
    rules: {
      title: requireString(rulesTable, "title", "rules"),
      items: ruleItems,
    },
  };
}

export async function getSiteConfig(): Promise<SiteConfig> {
  const filePath = join(process.cwd(), "app", "site.toml");
  const source = await readFile(filePath, "utf8");
  return parseSiteConfig(source);
}
