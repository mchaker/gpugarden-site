import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";
import { isGpuGardenHttpsUrl, syncProbeTargets } from "./sync-probe-targets.mjs";
import {
  FOOTER_ICON_NAMES,
  isSafeHttpUrl,
  isSafeLocalAssetPath,
  validateRepo,
} from "./validate.mjs";

const SERVICE_HEADER_RE = /^\[\[services\]\]\s*(?:#.*)?$/;
const TABLE_HEADER_RE = /^\[[^\]]+\]\s*(?:#.*)?$/;

function detectEol(text) {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

function formatTomlString(value) {
  return JSON.stringify(value);
}

function findServiceBlockRanges(lines) {
  const ranges = [];
  let index = 0;

  while (index < lines.length) {
    if (!SERVICE_HEADER_RE.test(lines[index].trim())) {
      index++;
      continue;
    }

    const start = index;
    let end = lines.length;
    for (let cursor = index + 1; cursor < lines.length; cursor++) {
      const trimmed = lines[cursor].trim();
      if (SERVICE_HEADER_RE.test(trimmed) || TABLE_HEADER_RE.test(trimmed)) {
        end = cursor;
        break;
      }
    }

    const blockText = lines.slice(start, end).join("\n");
    let parsedName = null;
    try {
      const parsed = parse(blockText);
      const entry = Array.isArray(parsed.services) ? parsed.services[0] : null;
      if (entry && typeof entry.name === "string") {
        parsedName = entry.name.trim();
      }
    } catch {
      // Leave unparsed blocks unmatched.
    }

    ranges.push({ start, end, name: parsedName });
    index = end;
  }

  return ranges;
}

export function addServiceToToml(tomlSource, entry) {
  if (!entry || typeof entry !== "object") {
    throw new Error("Service entry must be an object.");
  }

  const category = typeof entry.category === "string" ? entry.category.trim() : "";
  const name = typeof entry.name === "string" ? entry.name.trim() : "";
  const href = typeof entry.href === "string" ? entry.href.trim() : "";
  const description =
    typeof entry.description === "string" ? entry.description.trim() : "";
  const icon = typeof entry.icon === "string" ? entry.icon.trim() : "";
  const hoverIcon =
    typeof entry.hoverIcon === "string" ? entry.hoverIcon.trim() : "";
  const footerIcon =
    typeof entry.footerIcon === "string" ? entry.footerIcon.trim() : "";
  const offline = Boolean(entry.offline);

  if (!category) {
    throw new Error("--category is required.");
  }
  if (!name) {
    throw new Error("--name is required.");
  }
  if (!href || !isSafeHttpUrl(href)) {
    throw new Error("--href must be a valid http:// or https:// URL.");
  }
  if (icon && !isSafeLocalAssetPath(icon)) {
    throw new Error("--icon must be a safe path under / (e.g. /icons/tool.svg).");
  }
  if (hoverIcon && !isSafeLocalAssetPath(hoverIcon)) {
    throw new Error("--hover-icon must be a safe path under /.");
  }
  if (footerIcon && !FOOTER_ICON_NAMES.includes(footerIcon)) {
    throw new Error(
      `--footer-icon must be one of: ${FOOTER_ICON_NAMES.join(", ")}.`,
    );
  }
  if (offline && !isGpuGardenHttpsUrl(href)) {
    throw new Error(
      "--offline is only supported for https://gpu.garden or https://*.gpu.garden URLs.",
    );
  }

  const parsed = parse(tomlSource);
  const existing = Array.isArray(parsed.services) ? parsed.services : [];
  if (existing.some((item) => item && item.name?.trim() === name)) {
    throw new Error(`Service "${name}" already exists in app/services.toml.`);
  }

  const eol = detectEol(tomlSource);
  const blockLines = [
    "[[services]]",
    `category = ${formatTomlString(category)}`,
    `name = ${formatTomlString(name)}`,
    `href = ${formatTomlString(href)}`,
  ];

  if (description) {
    blockLines.push(`description = ${formatTomlString(description)}`);
  }
  if (icon) {
    blockLines.push(`icon = ${formatTomlString(icon)}`);
  }
  if (hoverIcon) {
    blockLines.push(`hoverIcon = ${formatTomlString(hoverIcon)}`);
  }
  if (footerIcon) {
    blockLines.push(`footerIcon = ${formatTomlString(footerIcon)}`);
  }
  if (offline) {
    blockLines.push("offline = true");
  }

  const trimmedEnd = tomlSource.replace(/\s+$/, "");
  const nextSource = `${trimmedEnd}${eol}${eol}${blockLines.join(eol)}${eol}`;
  parse(nextSource);
  return nextSource;
}

export function removeServiceFromToml(tomlSource, name) {
  const targetName = typeof name === "string" ? name.trim() : "";
  if (!targetName) {
    throw new Error("--name is required.");
  }

  const eol = detectEol(tomlSource);
  const lines = tomlSource.split(/\r?\n/);
  const ranges = findServiceBlockRanges(lines);
  const match = ranges.find((range) => range.name === targetName);

  if (!match) {
    throw new Error(`Service "${targetName}" was not found in app/services.toml.`);
  }

  const before = lines.slice(0, match.start);
  const after = lines.slice(match.end);

  while (before.length > 0 && before[before.length - 1].trim() === "") {
    before.pop();
  }
  while (after.length > 0 && after[0].trim() === "") {
    after.shift();
  }

  const merged =
    before.length > 0 && after.length > 0
      ? [...before, "", ...after]
      : [...before, ...after];

  const nextSource = `${merged.join(eol).replace(/\s+$/, "")}${eol}`;
  parse(nextSource);
  return nextSource;
}

export function setServiceOfflineInToml(tomlSource, name, offline) {
  const targetName = typeof name === "string" ? name.trim() : "";
  if (!targetName) {
    throw new Error("--name is required.");
  }
  if (typeof offline !== "boolean") {
    throw new Error("--offline must be true or false.");
  }

  const eol = detectEol(tomlSource);
  const lines = tomlSource.split(/\r?\n/);
  const ranges = findServiceBlockRanges(lines);
  const match = ranges.find((range) => range.name === targetName);

  if (!match) {
    throw new Error(`Service "${targetName}" was not found in app/services.toml.`);
  }

  const blockLines = lines.slice(match.start, match.end);
  const blockParsed = parse(blockLines.join("\n"));
  const parsedEntry = blockParsed.services?.[0];

  if (offline && (!parsedEntry || !isGpuGardenHttpsUrl(parsedEntry.href))) {
    throw new Error(
      `Cannot mark "${targetName}" offline: only https://*.gpu.garden URLs support live auto-detection.`,
    );
  }

  const cleaned = blockLines.filter(
    (line) => !/^\s*offline\s*=/.test(line),
  );

  if (offline) {
    let insertAt = cleaned.length;
    while (insertAt > 0 && cleaned[insertAt - 1].trim() === "") {
      insertAt--;
    }
    cleaned.splice(insertAt, 0, "offline = true");
  }

  const nextLines = [
    ...lines.slice(0, match.start),
    ...cleaned,
    ...lines.slice(match.end),
  ];
  const nextSource = nextLines.join(eol);
  parse(nextSource);
  return nextSource;
}

export function updateNoticeInToml(siteTomlSource, updates) {
  if (!updates || typeof updates !== "object") {
    throw new Error("Notice updates must be an object.");
  }

  const eol = detectEol(siteTomlSource);
  const lines = siteTomlSource.split(/\r?\n/);

  const noticeStart = lines.findIndex((line) =>
    /^\[notice\]\s*(?:#.*)?$/.test(line.trim()),
  );
  if (noticeStart === -1) {
    throw new Error("Missing [notice] section in app/site.toml.");
  }

  let noticeEnd = lines.length;
  for (let i = noticeStart + 1; i < lines.length; i++) {
    if (/^\[/.test(lines[i].trim())) {
      noticeEnd = i;
      break;
    }
  }

  const sectionLines = lines.slice(noticeStart, noticeEnd);
  const replacements = new Map();

  if (typeof updates.enabled === "boolean") {
    replacements.set("enabled", `enabled = ${updates.enabled}`);
  }
  if (updates.badge !== undefined) {
    const badge = String(updates.badge).trim();
    if (!badge) {
      throw new Error("--badge cannot be empty.");
    }
    replacements.set("badge", `badge = ${formatTomlString(badge)}`);
  }
  if (updates.message !== undefined) {
    const message = String(updates.message).trim();
    if (!message) {
      throw new Error("--message cannot be empty.");
    }
    replacements.set("message", `message = ${formatTomlString(message)}`);
  }
  if (updates.eta !== undefined) {
    const eta = String(updates.eta).trim();
    replacements.set("eta", `eta = ${formatTomlString(eta)}`);
  }

  if (replacements.size === 0) {
    throw new Error(
      "Specify at least one notice change (--enable, --disable, --badge, --message, or --eta).",
    );
  }

  const applied = new Set();
  const updatedSection = sectionLines.map((line) => {
    for (const [key, replacement] of replacements.entries()) {
      const keyRe = new RegExp(`^\\s*${key}\\s*=`);
      if (keyRe.test(line)) {
        applied.add(key);
        return replacement;
      }
    }
    return line;
  });

  let insertAt = updatedSection.length;
  while (insertAt > 0 && updatedSection[insertAt - 1].trim() === "") {
    insertAt--;
  }

  const missingLines = [];
  for (const [key, replacement] of replacements.entries()) {
    if (!applied.has(key)) {
      missingLines.push(replacement);
    }
  }
  if (missingLines.length > 0) {
    updatedSection.splice(insertAt, 0, ...missingLines);
  }

  const nextSource = [
    ...lines.slice(0, noticeStart),
    ...updatedSection,
    ...lines.slice(noticeEnd),
  ].join(eol);

  parse(nextSource);
  return nextSource;
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }

    const eqIndex = arg.indexOf("=");
    if (eqIndex !== -1) {
      const key = arg.slice(2, eqIndex);
      flags[key] = arg.slice(eqIndex + 1);
      continue;
    }

    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }

  return { flags, positionals };
}

function printHelp() {
  console.log(`gpu.garden content CLI

Usage:
  npm run manage -- <command> [options]

Commands:
  list
      Show the notice banner state and all services grouped by category.

  add --category <cat> --name "<Name>" --href "<url>" [options]
      Add a service to app/services.toml, sync probes, and validate.
      Options:
        --description "<text>"
        --icon "/icons/<file>"
        --hover-icon "/icons/<file>"
        --footer-icon "${FOOTER_ICON_NAMES.join("|")}"
        --offline

  remove --name "<Name>"
      Remove a service by exact name, sync probes, and validate.

  set-offline --name "<Name>" --offline <true|false>
  offline --name "<Name>"
  online --name "<Name>"
      Toggle offline = true on a *.gpu.garden service, sync probes, and validate.

  notice [--enable | --disable] [--badge "<text>"] [--message "<text>"] [--eta "<text>"]
      Update the top status banner in app/site.toml and validate.

  check-live
      Probe every service in app/services.toml over HTTPS/HTTP and compare live
      reachability against offline = true flags. Uses optional CF_ACCESS_CLIENT_ID
      and CF_ACCESS_CLIENT_SECRET env vars for *.gpu.garden Access checks.
`);
}

function isCloudflareAccessLocation(location) {
  if (!location) {
    return false;
  }
  const lower = location.toLowerCase();
  return (
    lower.includes(".cloudflareaccess.com") ||
    lower.includes("/cdn-cgi/access/login")
  );
}

async function probeServiceLive(service, cfClientId, cfClientSecret) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  const headers = { "User-Agent": "gpu-garden-cli-probe/1.0" };

  if (cfClientId && cfClientSecret && isGpuGardenHttpsUrl(service.href)) {
    headers["CF-Access-Client-Id"] = cfClientId;
    headers["CF-Access-Client-Secret"] = cfClientSecret;
  }

  try {
    const response = await fetch(service.href, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers,
    });
    try {
      await response.body?.cancel();
    } catch {
      // Ignore stream cancellation failures.
    }

    const { status } = response;
    if (status >= 500) {
      return { status: "offline", detail: `HTTP ${status}` };
    }
    if (status >= 300 && status < 400) {
      const location = response.headers.get("location");
      if (isCloudflareAccessLocation(location)) {
        return { status: "gated", detail: `HTTP ${status} (Access login)` };
      }
      return { status: "online", detail: `HTTP ${status}` };
    }
    if ((status >= 200 && status < 300) || status === 401 || status === 405) {
      return { status: "online", detail: `HTTP ${status}` };
    }
    return { status: "offline", detail: `HTTP ${status}` };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "timeout"
        : error instanceof Error
          ? error.message
          : "request failed";
    return { status: "offline", detail: message };
  } finally {
    clearTimeout(timer);
  }
}

async function finalizeValidation(rootDir, { syncProbes = false } = {}) {
  if (syncProbes) {
    const syncResult = await syncProbeTargets({ rootDir });
    if (syncResult.changed) {
      console.log(
        `[manage] Synced lib/probe-targets.generated.ts (${syncResult.targets.length} probe targets).`,
      );
    }
  }

  const validation = await validateRepo(rootDir);
  for (const warning of validation.warnings) {
    console.warn(`[manage] WARN: ${warning}`);
  }
  if (validation.errors.length > 0) {
    for (const error of validation.errors) {
      console.error(`[manage] ERROR: ${error}`);
    }
    process.exitCode = 1;
    return false;
  }
  console.log("[manage] Validation passed.");
  return true;
}

async function runCli() {
  const rootDir = process.cwd();
  const servicesPath = join(rootDir, "app", "services.toml");
  const sitePath = join(rootDir, "app", "site.toml");

  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return;
  }

  const { flags } = parseFlags(args.slice(1));

  if (command === "list") {
    const [servicesRaw, siteRaw] = await Promise.all([
      readFile(servicesPath, "utf8"),
      readFile(sitePath, "utf8"),
    ]);
    const servicesToml = parse(servicesRaw);
    const siteToml = parse(siteRaw);
    const notice = siteToml.notice ?? {};

    console.log(
      `Notice: ${notice.enabled ? "ENABLED" : "disabled"} | badge=${JSON.stringify(notice.badge ?? "")} | eta=${JSON.stringify(notice.eta ?? "")}`,
    );
    if (notice.message) {
      console.log(`Message: ${notice.message}`);
    }
    console.log("");

    const services = Array.isArray(servicesToml.services)
      ? servicesToml.services
      : [];
    const byCategory = new Map();
    for (const item of services) {
      const cat = item.category ?? "uncategorized";
      if (!byCategory.has(cat)) {
        byCategory.set(cat, []);
      }
      byCategory.get(cat).push(item);
    }

    for (const [cat, items] of byCategory.entries()) {
      console.log(`[${cat}]`);
      for (const item of items) {
        const state = item.offline === true ? "offline" : "online ";
        const iconNote = item.icon ? ` | icon=${item.icon}` : "";
        console.log(`  - ${state} | ${item.name} -> ${item.href}${iconNote}`);
      }
      console.log("");
    }
    return;
  }

  if (command === "add") {
    const current = await readFile(servicesPath, "utf8");
    const updated = addServiceToToml(current, {
      category: flags.category,
      name: flags.name,
      href: flags.href,
      description: flags.description,
      icon: flags.icon,
      hoverIcon: flags["hover-icon"],
      footerIcon: flags["footer-icon"],
      offline: flags.offline === true || flags.offline === "true",
    });
    await writeFile(servicesPath, updated, "utf8");
    console.log(`[manage] Added "${String(flags.name).trim()}" to app/services.toml.`);
    await finalizeValidation(rootDir, { syncProbes: true });
    return;
  }

  if (command === "remove") {
    const current = await readFile(servicesPath, "utf8");
    const updated = removeServiceFromToml(current, flags.name);
    await writeFile(servicesPath, updated, "utf8");
    console.log(`[manage] Removed "${String(flags.name).trim()}" from app/services.toml.`);
    await finalizeValidation(rootDir, { syncProbes: true });
    return;
  }

  if (command === "set-offline" || command === "offline" || command === "online") {
    let offlineValue;
    if (command === "offline") {
      offlineValue = true;
    } else if (command === "online") {
      offlineValue = false;
    } else if (flags.offline === true || flags.offline === "true") {
      offlineValue = true;
    } else if (flags.offline === "false") {
      offlineValue = false;
    } else {
      throw new Error("Specify --offline true or --offline false.");
    }

    const current = await readFile(servicesPath, "utf8");
    const updated = setServiceOfflineInToml(current, flags.name, offlineValue);
    await writeFile(servicesPath, updated, "utf8");
    console.log(
      `[manage] Marked "${String(flags.name).trim()}" as ${offlineValue ? "offline" : "online"} in app/services.toml.`,
    );
    await finalizeValidation(rootDir, { syncProbes: true });
    return;
  }

  if (command === "notice") {
    let enabled;
    if (flags.enable && flags.disable) {
      throw new Error("Pass either --enable or --disable, not both.");
    }
    if (flags.enable) {
      enabled = true;
    } else if (flags.disable) {
      enabled = false;
    }

    const current = await readFile(sitePath, "utf8");
    const updated = updateNoticeInToml(current, {
      enabled,
      badge: flags.badge,
      message: flags.message,
      eta: flags.eta,
    });
    await writeFile(sitePath, updated, "utf8");
    console.log("[manage] Updated [notice] in app/site.toml.");
    await finalizeValidation(rootDir);
    return;
  }

  if (command === "check-live") {
    const raw = await readFile(servicesPath, "utf8");
    const parsed = parse(raw);
    const services = Array.isArray(parsed.services) ? parsed.services : [];
    const cfClientId = process.env.CF_ACCESS_CLIENT_ID?.trim() || undefined;
    const cfClientSecret =
      process.env.CF_ACCESS_CLIENT_SECRET?.trim() || undefined;

    const results = await Promise.all(
      services.map(async (service) => ({
        service,
        probe: await probeServiceLive(service, cfClientId, cfClientSecret),
      })),
    );

    let mismatches = 0;
    for (const { service, probe } of results) {
      const tomlOffline = service.offline === true;
      const tomlLabel = tomlOffline ? "toml:offline" : "toml:online ";
      let mismatchNote = "";
      if (tomlOffline && probe.status === "online") {
        mismatchNote = "  [MISMATCH: reachable now - consider marking online]";
        mismatches++;
      } else if (!tomlOffline && probe.status === "offline") {
        mismatchNote = "  [MISMATCH: failing probe - verify service]";
        mismatches++;
      }
      console.log(
        `${tomlLabel} | live:${probe.status.padEnd(7)} | ${service.name} (${probe.detail})${mismatchNote}`,
      );
    }

    console.log(
      `\n[check-live] Checked ${results.length} services (${mismatches} TOML/live status mismatch${mismatches === 1 ? "" : "es"}).`,
    );
    return;
  }

  throw new Error(`Unknown command "${command}". Run "npm run manage -- help".`);
}

const currentFile = resolve(fileURLToPath(import.meta.url));
const invokedFile = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedFile === currentFile) {
  runCli().catch((error) => {
    console.error("[manage] Error:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
