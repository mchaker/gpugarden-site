import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "smol-toml";

export function isGpuGardenHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return false;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "gpu.garden" ||
        parsed.hostname.endsWith(".gpu.garden"))
    );
  } catch {
    return false;
  }
}

export function extractProbeTargets(tomlSource) {
  const parsed = parse(tomlSource);
  if (!Array.isArray(parsed.services)) {
    return [];
  }

  const targets = [];
  const seenNames = new Set();

  for (const entry of parsed.services) {
    if (!entry || typeof entry !== "object") {
      continue;
    }

    if (
      entry.offline !== true ||
      typeof entry.name !== "string" ||
      typeof entry.href !== "string"
    ) {
      continue;
    }

    const name = entry.name.trim();
    const href = entry.href.trim();
    if (!name || seenNames.has(name) || !isGpuGardenHttpsUrl(href)) {
      continue;
    }

    seenNames.add(name);
    targets.push({ name, href });
  }

  return targets;
}

export function renderProbeTargetsModule(targets) {
  const header = [
    "// AUTO-GENERATED from app/services.toml - do not edit by hand.",
    "// Run `npm run sync:probes` after changing `offline = true` services.",
    "",
    "export type ProbeTarget = {",
    "  name: string;",
    "  href: string;",
    "};",
    "",
  ];

  if (targets.length === 0) {
    return [
      ...header,
      "export const OFFLINE_PROBE_TARGETS: readonly ProbeTarget[] = [];",
      "",
    ].join("\n");
  }

  const items = targets.map(
    (target) =>
      `  { name: ${JSON.stringify(target.name)}, href: ${JSON.stringify(target.href)} },`,
  );

  return [
    ...header,
    "export const OFFLINE_PROBE_TARGETS: readonly ProbeTarget[] = [",
    ...items,
    "];",
    "",
  ].join("\n");
}

function normalizeLf(value) {
  return value.replace(/\r\n/g, "\n");
}

export async function syncProbeTargets({
  rootDir = process.cwd(),
  checkOnly = false,
} = {}) {
  const servicesPath = join(rootDir, "app", "services.toml");
  const outputPath = join(rootDir, "lib", "probe-targets.generated.ts");

  const tomlSource = await readFile(servicesPath, "utf8");
  const targets = extractProbeTargets(tomlSource);
  const nextContent = renderProbeTargetsModule(targets);

  let existingContent = null;
  try {
    existingContent = await readFile(outputPath, "utf8");
  } catch (error) {
    if (error && typeof error === "object" && error.code !== "ENOENT") {
      throw error;
    }
  }

  const changed =
    existingContent === null ||
    normalizeLf(existingContent) !== normalizeLf(nextContent);

  if (changed && !checkOnly) {
    await writeFile(outputPath, nextContent, "utf8");
  }

  return { changed, targets, outputPath };
}

async function runCli() {
  const checkOnly = process.argv.includes("--check");
  const result = await syncProbeTargets({ checkOnly });

  if (checkOnly && result.changed) {
    console.error(
      "lib/probe-targets.generated.ts is out of sync with app/services.toml. Run: npm run sync:probes",
    );
    process.exitCode = 1;
    return;
  }

  if (result.changed) {
    console.log(
      `[sync:probes] Updated lib/probe-targets.generated.ts (${result.targets.length} offline probe targets).`,
    );
  } else {
    console.log(
      `[sync:probes] Up to date (${result.targets.length} offline probe targets).`,
    );
  }
}

const currentFile = resolve(fileURLToPath(import.meta.url));
const invokedFile = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedFile === currentFile) {
  runCli().catch((error) => {
    console.error("[sync:probes] Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
