import { access, readdir, readFile, stat } from "node:fs/promises";
import { join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { parse } from "smol-toml";
import {
  isGpuGardenHttpsUrl,
  syncProbeTargets,
} from "./sync-probe-targets.mjs";

export const FOOTER_ICON_NAMES = [
  "coffee",
  "twitch",
  "globe",
  "heart",
  "message-circle",
  "external",
];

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

const SHARP_RASTER_EXTENSIONS = new Set([
  ".png",
  ".webp",
  ".jpg",
  ".jpeg",
  ".gif",
  ".avif",
]);

const MAX_PAGE_IMAGE_BYTES = 1024 * 1024;
const MAX_PAGE_IMAGE_DIM = 2400;
const MAX_ICON_BYTES = 256 * 1024;
const MAX_ICON_DIM = 1024;
const RECOMMENDED_ICON_DIM = 256;

export function isSafeHttpUrl(href) {
  if (typeof href !== "string") {
    return false;
  }
  try {
    const parsed = new URL(href.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeLocalAssetPath(value) {
  if (typeof value !== "string") {
    return false;
  }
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

export function resolveSafePublicFile(publicDir, assetPath) {
  if (!isSafeLocalAssetPath(assetPath)) {
    return null;
  }
  const normalizedPublicDir = resolve(publicDir);
  const resolved = resolve(normalizedPublicDir, assetPath.trim().slice(1));
  if (!resolved.startsWith(normalizedPublicDir + sep)) {
    return null;
  }
  return resolved;
}

function collectEmDashPaths(value, pathPrefix, out) {
  if (typeof value === "string") {
    if (value.includes("\u2014")) {
      out.push(pathPrefix);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectEmDashPaths(item, `${pathPrefix}[${index}]`, out);
    });
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      collectEmDashPaths(child, pathPrefix ? `${pathPrefix}.${key}` : key, out);
    }
  }
}

async function fileExists(targetPath) {
  try {
    await access(targetPath);
    const info = await stat(targetPath);
    return info.isFile();
  } catch {
    return false;
  }
}

async function walkFiles(dirPath) {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function getExtension(filePath) {
  const dot = filePath.lastIndexOf(".");
  return dot === -1 ? "" : filePath.slice(dot).toLowerCase();
}

async function readRasterMetadata(filePath) {
  // Read into a Buffer so libvips does not hold file handles open on Windows.
  const buffer = await readFile(filePath);
  return sharp(buffer).metadata();
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isPositiveInt(value) {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export async function validateRepo(rootDir = process.cwd()) {
  const errors = [];
  const warnings = [];
  const stats = {
    servicesCount: 0,
    offlineTargetsCount: 0,
    hardwareCount: 0,
    rulesCount: 0,
    assetsChecked: 0,
  };

  const publicDir = resolve(rootDir, "public");
  const referencedIcons = new Set();
  const seenNames = new Set();
  const nonOtherNames = new Set();

  // 1. Validate app/services.toml
  let parsedServices = null;
  const servicesPath = join(rootDir, "app", "services.toml");
  try {
    const servicesRaw = await readFile(servicesPath, "utf8");
    parsedServices = parse(servicesRaw);
  } catch (error) {
    errors.push(
      `Failed to parse app/services.toml: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (parsedServices) {
    const emDashLocations = [];
    collectEmDashPaths(parsedServices, "services.toml", emDashLocations);
    for (const loc of emDashLocations) {
      errors.push(`${loc} contains an em dash; use plain ASCII punctuation instead.`);
    }

    if (parsedServices.categories !== undefined) {
      if (
        !parsedServices.categories ||
        typeof parsedServices.categories !== "object" ||
        Array.isArray(parsedServices.categories)
      ) {
        errors.push("app/services.toml: [categories] must be a TOML table.");
      } else {
        for (const [key, label] of Object.entries(parsedServices.categories)) {
          if (!isNonEmptyString(key) || !isNonEmptyString(label)) {
            errors.push(
              `app/services.toml: [categories].${key} must map to a non-empty string.`,
            );
          }
        }
      }
    }

    if (!Array.isArray(parsedServices.services) || parsedServices.services.length === 0) {
      errors.push("app/services.toml: [[services]] must contain at least one service.");
    } else {
      stats.servicesCount = parsedServices.services.length;

      for (let i = 0; i < parsedServices.services.length; i++) {
        const entry = parsedServices.services[i];
        const ctx = `app/services.toml [[services]][${i}]`;
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          errors.push(`${ctx} must be a table.`);
          continue;
        }

        const category = isNonEmptyString(entry.category) ? entry.category.trim() : "";
        const name = isNonEmptyString(entry.name) ? entry.name.trim() : "";
        const href = isNonEmptyString(entry.href) ? entry.href.trim() : "";

        if (!category) {
          errors.push(`${ctx}: category must be a non-empty string.`);
        }
        if (!name) {
          errors.push(`${ctx}: name must be a non-empty string.`);
        } else {
          if (seenNames.has(name)) {
            errors.push(
              `${ctx}: duplicate service name "${name}". Names must be unique for status probing.`,
            );
          }
          seenNames.add(name);
          if (category && category !== "other") {
            nonOtherNames.add(name);
          }
        }

        if (!href || !isSafeHttpUrl(href)) {
          errors.push(`${ctx} (${name || "unnamed"}): href must be a valid http(s) URL.`);
        }

        if (entry.description !== undefined && typeof entry.description !== "string") {
          errors.push(`${ctx} (${name || "unnamed"}): description must be a string.`);
        }

        if (entry.offline !== undefined && typeof entry.offline !== "boolean") {
          errors.push(`${ctx} (${name || "unnamed"}): offline must be a boolean.`);
        }

        if (entry.offline === true) {
          if (!isGpuGardenHttpsUrl(href)) {
            errors.push(
              `${ctx} (${name || "unnamed"}): offline = true is only supported for https://gpu.garden or https://*.gpu.garden URLs.`,
            );
          } else {
            stats.offlineTargetsCount++;
          }
        }

        for (const field of ["icon", "hoverIcon"]) {
          const val = entry[field];
          if (val === undefined) {
            continue;
          }
          if (typeof val !== "string") {
            errors.push(`${ctx} (${name || "unnamed"}): ${field} must be a string.`);
            continue;
          }
          const trimmed = val.trim();
          if (!trimmed) {
            continue;
          }
          const resolved = resolveSafePublicFile(publicDir, trimmed);
          if (!resolved) {
            errors.push(
              `${ctx} (${name || "unnamed"}): ${field} "${trimmed}" is not a safe image path under /.`,
            );
            continue;
          }
          if (!(await fileExists(resolved))) {
            errors.push(
              `${ctx} (${name || "unnamed"}): ${field} file not found at public${trimmed}.`,
            );
            continue;
          }
          referencedIcons.add(trimmed);
        }

        if (entry.footerIcon !== undefined) {
          if (
            typeof entry.footerIcon !== "string" ||
            (entry.footerIcon.trim() &&
              !FOOTER_ICON_NAMES.includes(entry.footerIcon.trim()))
          ) {
            errors.push(
              `${ctx} (${name || "unnamed"}): footerIcon must be one of ${FOOTER_ICON_NAMES.join(", ")}.`,
            );
          }
        }
      }
    }
  }

  // 2. Validate app/site.toml
  let parsedSite = null;
  const sitePath = join(rootDir, "app", "site.toml");
  try {
    const siteRaw = await readFile(sitePath, "utf8");
    parsedSite = parse(siteRaw);
  } catch (error) {
    errors.push(
      `Failed to parse app/site.toml: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (parsedSite) {
    const emDashLocations = [];
    collectEmDashPaths(parsedSite, "site.toml", emDashLocations);
    for (const loc of emDashLocations) {
      errors.push(`${loc} contains an em dash; use plain ASCII punctuation instead.`);
    }

    const site = parsedSite.site;
    if (!site || typeof site !== "object" || Array.isArray(site)) {
      errors.push("app/site.toml: missing [site] table.");
    } else {
      for (const field of [
        "name",
        "eyebrow",
        "headline",
        "tagline",
        "metaDescription",
        "operatorName",
      ]) {
        if (!isNonEmptyString(site[field])) {
          errors.push(`app/site.toml: [site].${field} must be a non-empty string.`);
        }
      }
      for (const urlField of ["url", "operatorHref"]) {
        if (!isNonEmptyString(site[urlField]) || !isSafeHttpUrl(site[urlField])) {
          errors.push(
            `app/site.toml: [site].${urlField} must be a valid http(s) URL.`,
          );
        }
      }
      if (!isPositiveInt(site.copyrightStartYear)) {
        errors.push(
          "app/site.toml: [site].copyrightStartYear must be a positive integer.",
        );
      }
    }

    const notice = parsedSite.notice;
    if (!notice || typeof notice !== "object" || Array.isArray(notice)) {
      errors.push("app/site.toml: missing [notice] table.");
    } else if (typeof notice.enabled !== "boolean") {
      errors.push("app/site.toml: [notice].enabled must be a boolean.");
    } else {
      if (notice.enabled) {
        if (!isNonEmptyString(notice.badge)) {
          errors.push("app/site.toml: [notice].badge must be a non-empty string.");
        }
        if (!isNonEmptyString(notice.message)) {
          errors.push("app/site.toml: [notice].message must be a non-empty string.");
        }
      }
      if (notice.eta !== undefined && typeof notice.eta !== "string") {
        errors.push("app/site.toml: [notice].eta must be a string.");
      }
    }

    const hero = parsedSite.hero;
    if (!hero || typeof hero !== "object" || Array.isArray(hero)) {
      errors.push("app/site.toml: missing [hero] table.");
    } else {
      const primary = hero.primaryCta;
      if (!primary || typeof primary !== "object" || Array.isArray(primary)) {
        errors.push("app/site.toml: missing [hero.primaryCta] table.");
      } else {
        if (!isNonEmptyString(primary.label)) {
          errors.push(
            "app/site.toml: [hero.primaryCta].label must be a non-empty string.",
          );
        }
        if (!isNonEmptyString(primary.href) || !isSafeHttpUrl(primary.href)) {
          errors.push(
            "app/site.toml: [hero.primaryCta].href must be a valid http(s) URL.",
          );
        }
      }

      const secondary = hero.secondaryCta;
      if (!secondary || typeof secondary !== "object" || Array.isArray(secondary)) {
        errors.push("app/site.toml: missing [hero.secondaryCta] table.");
      } else if (typeof secondary.enabled !== "boolean") {
        errors.push(
          "app/site.toml: [hero.secondaryCta].enabled must be a boolean.",
        );
      } else if (secondary.enabled) {
        for (const field of [
          "serviceName",
          "label",
          "offlineLabel",
          "offlineTooltip",
        ]) {
          if (!isNonEmptyString(secondary[field])) {
            errors.push(
              `app/site.toml: [hero.secondaryCta].${field} must be a non-empty string.`,
            );
          }
        }
        if (
          isNonEmptyString(secondary.serviceName) &&
          !nonOtherNames.has(secondary.serviceName.trim())
        ) {
          errors.push(
            `app/site.toml: [hero.secondaryCta].serviceName "${secondary.serviceName.trim()}" does not match any non-other service in app/services.toml.`,
          );
        }
      }

      const easterEgg = hero.easterEgg;
      if (!easterEgg || typeof easterEgg !== "object" || Array.isArray(easterEgg)) {
        errors.push("app/site.toml: missing [hero.easterEgg] table.");
      } else if (typeof easterEgg.enabled !== "boolean") {
        errors.push("app/site.toml: [hero.easterEgg].enabled must be a boolean.");
      } else if (easterEgg.enabled) {
        for (const field of ["alt", "ariaLabel"]) {
          if (!isNonEmptyString(easterEgg[field])) {
            errors.push(
              `app/site.toml: [hero.easterEgg].${field} must be a non-empty string.`,
            );
          }
        }
        if (!isPositiveInt(easterEgg.width) || !isPositiveInt(easterEgg.height)) {
          errors.push(
            "app/site.toml: [hero.easterEgg].width and height must be positive integers.",
          );
        }
        const resolved = resolveSafePublicFile(publicDir, easterEgg.src);
        if (!resolved) {
          errors.push(
            "app/site.toml: [hero.easterEgg].src must be a safe local image path under /.",
          );
        } else if (!(await fileExists(resolved))) {
          errors.push(
            `app/site.toml: [hero.easterEgg].src file not found at public${easterEgg.src}.`,
          );
        } else if (
          SHARP_RASTER_EXTENSIONS.has(getExtension(resolved)) &&
          isPositiveInt(easterEgg.width) &&
          isPositiveInt(easterEgg.height)
        ) {
          try {
            const meta = await readRasterMetadata(resolved);
            if (
              meta.width !== easterEgg.width ||
              meta.height !== easterEgg.height
            ) {
              errors.push(
                `app/site.toml: [hero.easterEgg] dimensions (${easterEgg.width}x${easterEgg.height}) do not match ${easterEgg.src} (${meta.width}x${meta.height}).`,
              );
            }
          } catch (error) {
            errors.push(
              `Failed to read image dimensions for ${easterEgg.src}: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
      }
    }

    const hardware = parsedSite.hardware;
    if (!hardware || typeof hardware !== "object" || Array.isArray(hardware)) {
      errors.push("app/site.toml: missing [hardware] table.");
    } else {
      for (const field of ["title", "imageAlt", "imageAriaLabel"]) {
        if (!isNonEmptyString(hardware[field])) {
          errors.push(
            `app/site.toml: [hardware].${field} must be a non-empty string.`,
          );
        }
      }
      if (
        !isPositiveInt(hardware.imageWidth) ||
        !isPositiveInt(hardware.imageHeight)
      ) {
        errors.push(
          "app/site.toml: [hardware].imageWidth and imageHeight must be positive integers.",
        );
      }
      const resolved = resolveSafePublicFile(publicDir, hardware.imageSrc);
      if (!resolved) {
        errors.push(
          "app/site.toml: [hardware].imageSrc must be a safe local image path under /.",
        );
      } else if (!(await fileExists(resolved))) {
        errors.push(
          `app/site.toml: [hardware].imageSrc file not found at public${hardware.imageSrc}.`,
        );
      } else if (
        SHARP_RASTER_EXTENSIONS.has(getExtension(resolved)) &&
        isPositiveInt(hardware.imageWidth) &&
        isPositiveInt(hardware.imageHeight)
      ) {
        try {
          const meta = await readRasterMetadata(resolved);
          if (
            meta.width !== hardware.imageWidth ||
            meta.height !== hardware.imageHeight
          ) {
            errors.push(
              `app/site.toml: [hardware] dimensions (${hardware.imageWidth}x${hardware.imageHeight}) do not match ${hardware.imageSrc} (${meta.width}x${meta.height}).`,
            );
          }
        } catch (error) {
          errors.push(
            `Failed to read image dimensions for ${hardware.imageSrc}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      if (!Array.isArray(hardware.items) || hardware.items.length === 0) {
        errors.push(
          "app/site.toml: [[hardware.items]] must contain at least one entry.",
        );
      } else {
        stats.hardwareCount = hardware.items.length;
        hardware.items.forEach((item, index) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            errors.push(`app/site.toml: hardware.items[${index}] must be a table.`);
            return;
          }
          if (!isNonEmptyString(item.name)) {
            errors.push(
              `app/site.toml: hardware.items[${index}].name must be a non-empty string.`,
            );
          }
          if (!isNonEmptyString(item.workload)) {
            errors.push(
              `app/site.toml: hardware.items[${index}].workload must be a non-empty string.`,
            );
          }
        });
      }
    }

    const rules = parsedSite.rules;
    if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
      errors.push("app/site.toml: missing [rules] table.");
    } else {
      if (!isNonEmptyString(rules.title)) {
        errors.push("app/site.toml: [rules].title must be a non-empty string.");
      }
      if (!Array.isArray(rules.items) || rules.items.length === 0) {
        errors.push(
          "app/site.toml: [[rules.items]] must contain at least one entry.",
        );
      } else {
        stats.rulesCount = rules.items.length;
        rules.items.forEach((item, index) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            errors.push(`app/site.toml: rules.items[${index}] must be a table.`);
            return;
          }
          if (!isNonEmptyString(item.title)) {
            errors.push(
              `app/site.toml: rules.items[${index}].title must be a non-empty string.`,
            );
          }
          if (!isNonEmptyString(item.text)) {
            errors.push(
              `app/site.toml: rules.items[${index}].text must be a non-empty string.`,
            );
          }
        });
      }
    }
  }

  // 3. Check generated probe allow-list sync
  try {
    const syncResult = await syncProbeTargets({ rootDir, checkOnly: true });
    if (syncResult.changed) {
      errors.push(
        "lib/probe-targets.generated.ts is out of sync with app/services.toml. Run: npm run sync:probes",
      );
    }
  } catch (error) {
    errors.push(
      `Failed to verify lib/probe-targets.generated.ts: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  // 4. Check public/ assets (size budgets, raster dimensions, SVG XSS, unused icons)
  try {
    const publicInfo = await stat(publicDir);
    if (publicInfo.isDirectory()) {
      const files = await walkFiles(publicDir);
      for (const fullPath of files) {
        stats.assetsChecked++;
        const relNative = relative(publicDir, fullPath);
        const relPosix = relNative.split(sep).join(posix.sep);
        const ext = getExtension(fullPath);
        const fileStat = await stat(fullPath);
        const isIcon = relPosix.startsWith("icons/");

        if (ext === ".svg") {
          const svgText = await readFile(fullPath, "utf8");
          if (
            /<script\b/i.test(svgText) ||
            /javascript\s*:/i.test(svgText) ||
            /\son[a-z]+\s*=/i.test(svgText)
          ) {
            errors.push(
              `public/${relPosix} contains unsafe active SVG content (<script>, javascript:, or on* handler).`,
            );
          }
        }

        if (isIcon) {
          if (fileStat.size > MAX_ICON_BYTES) {
            errors.push(
              `public/${relPosix} is ${(fileStat.size / 1024).toFixed(1)}KB (max ${MAX_ICON_BYTES / 1024}KB for icons).`,
            );
          }
          if (SHARP_RASTER_EXTENSIONS.has(ext)) {
            try {
              const meta = await readRasterMetadata(fullPath);
              if (
                (meta.width ?? 0) > MAX_ICON_DIM ||
                (meta.height ?? 0) > MAX_ICON_DIM
              ) {
                errors.push(
                  `public/${relPosix} is ${meta.width}x${meta.height} (max ${MAX_ICON_DIM}px for icons).`,
                );
              } else if (
                (meta.width ?? 0) > RECOMMENDED_ICON_DIM ||
                (meta.height ?? 0) > RECOMMENDED_ICON_DIM
              ) {
                warnings.push(
                  `public/${relPosix} is ${meta.width}x${meta.height}; new icons should be <= ${RECOMMENDED_ICON_DIM}px.`,
                );
              }
            } catch (error) {
              errors.push(
                `Failed to inspect raster icon public/${relPosix}: ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }

          if (!referencedIcons.has(`/${relPosix}`)) {
            warnings.push(
              `Unused icon file in public/icons/: /${relPosix}`,
            );
          }
        } else {
          if (fileStat.size > MAX_PAGE_IMAGE_BYTES) {
            errors.push(
              `public/${relPosix} is ${(fileStat.size / 1024).toFixed(1)}KB (max ${MAX_PAGE_IMAGE_BYTES / 1024}KB for page images).`,
            );
          }
          if (SHARP_RASTER_EXTENSIONS.has(ext)) {
            try {
              const meta = await readRasterMetadata(fullPath);
              if (
                (meta.width ?? 0) > MAX_PAGE_IMAGE_DIM ||
                (meta.height ?? 0) > MAX_PAGE_IMAGE_DIM
              ) {
                errors.push(
                  `public/${relPosix} is ${meta.width}x${meta.height} (max ${MAX_PAGE_IMAGE_DIM}px to prevent high decode memory).`,
                );
              }
            } catch (error) {
              errors.push(
                `Failed to inspect raster image public/${relPosix}: ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }
        }
      }
    }
  } catch (error) {
    if (error && typeof error === "object" && error.code !== "ENOENT") {
      errors.push(
        `Failed to scan public/: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return { errors, warnings, stats };
}

async function runCli() {
  const result = await validateRepo(process.cwd());

  for (const warning of result.warnings) {
    console.warn(`[validate] WARN: ${warning}`);
  }

  if (result.errors.length > 0) {
    for (const error of result.errors) {
      console.error(`[validate] ERROR: ${error}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `[validate] OK (${result.stats.servicesCount} services, ${result.stats.offlineTargetsCount} offline probes, ${result.stats.hardwareCount} hardware items, ${result.stats.rulesCount} rules, ${result.stats.assetsChecked} public assets).`,
  );
}

const currentFile = resolve(fileURLToPath(import.meta.url));
const invokedFile = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedFile === currentFile) {
  runCli().catch((error) => {
    console.error("[validate] Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
