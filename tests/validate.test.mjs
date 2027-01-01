import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { syncProbeTargets } from "../scripts/sync-probe-targets.mjs";
import { validateRepo } from "../scripts/validate.mjs";

async function createRepoFixture() {
  const tempRoot = await mkdtemp(join(tmpdir(), "gpu-garden-validate-"));
  await cp(join(process.cwd(), "app"), join(tempRoot, "app"), {
    recursive: true,
  });
  await cp(join(process.cwd(), "lib"), join(tempRoot, "lib"), {
    recursive: true,
  });
  await cp(join(process.cwd(), "public"), join(tempRoot, "public"), {
    recursive: true,
  });
  return tempRoot;
}

test("validateRepo passes cleanly on the live repository", async () => {
  const result = await validateRepo(process.cwd());
  assert.deepEqual(result.errors, []);
  assert.ok(result.stats.servicesCount > 0);
  assert.ok(result.stats.offlineTargetsCount > 0);
});

test("validateRepo rejects unsafe URLs, missing icons, traversal, duplicates, and non-gpu.garden offline flags", async () => {
  const tempRoot = await createRepoFixture();
  try {
    const servicesPath = join(tempRoot, "app", "services.toml");
    await writeFile(
      servicesPath,
      `[categories]
ai = "AI"

[[services]]
category = "ai"
name = "SwarmUI"
href = "javascript:alert(1)"
icon = "/icons/missing-icon.png"

[[services]]
category = "ai"
name = "SwarmUI"
href = "https://external.example.com/"
icon = "/../secret.png"
offline = true
`,
      "utf8",
    );
    await syncProbeTargets({ rootDir: tempRoot });

    const result = await validateRepo(tempRoot);
    assert.ok(result.errors.some((e) => e.includes("valid http(s) URL")));
    assert.ok(result.errors.some((e) => e.includes("file not found")));
    assert.ok(result.errors.some((e) => e.includes("duplicate service name")));
    assert.ok(result.errors.some((e) => e.includes("not a safe image path")));
    assert.ok(
      result.errors.some((e) => e.includes("offline = true is only supported")),
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true, maxRetries: 5 });
  }
});

test("validateRepo catches mismatched secondaryCta.serviceName, SVG script tags, stale probes, and em dashes", async () => {
  const tempRoot = await createRepoFixture();
  try {
    const sitePath = join(tempRoot, "app", "site.toml");
    const originalSite = await readFile(sitePath, "utf8");
    await writeFile(
      sitePath,
      originalSite
        .replace('serviceName = "SwarmUI"', 'serviceName = "MissingService"')
        .replace(
          'tagline = "Self-hosted inference, notebooks, and utilities for the community."',
          'tagline = "Self-hosted inference \u2014 community."',
        ),
      "utf8",
    );

    await writeFile(
      join(tempRoot, "public", "icons", "docs.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      "utf8",
    );

    await writeFile(
      join(tempRoot, "lib", "probe-targets.generated.ts"),
      "// stale\nexport const OFFLINE_PROBE_TARGETS = [];\n",
      "utf8",
    );

    const result = await validateRepo(tempRoot);
    assert.ok(
      result.errors.some((e) => e.includes("does not match any non-other service")),
    );
    assert.ok(result.errors.some((e) => e.includes("contains an em dash")));
    assert.ok(result.errors.some((e) => e.includes("unsafe active SVG content")));
    assert.ok(result.errors.some((e) => e.includes("out of sync")));
  } finally {
    await rm(tempRoot, { recursive: true, force: true, maxRetries: 5 });
  }
});
