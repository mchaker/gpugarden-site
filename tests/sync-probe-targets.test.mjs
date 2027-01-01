import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  extractProbeTargets,
  isGpuGardenHttpsUrl,
  renderProbeTargetsModule,
  syncProbeTargets,
} from "../scripts/sync-probe-targets.mjs";

test("isGpuGardenHttpsUrl accepts https gpu.garden subdomains only", () => {
  assert.equal(isGpuGardenHttpsUrl("https://gpu.garden/"), true);
  assert.equal(isGpuGardenHttpsUrl("https://swarmui.gpu.garden/"), true);
  assert.equal(isGpuGardenHttpsUrl("http://swarmui.gpu.garden/"), false);
  assert.equal(isGpuGardenHttpsUrl("https://evilgpu.garden/"), false);
  assert.equal(isGpuGardenHttpsUrl("https://example.com/"), false);
  assert.equal(isGpuGardenHttpsUrl("javascript:alert(1)"), false);
});

test("extractProbeTargets selects unique offline https *.gpu.garden services", () => {
  const sampleToml = `
[[services]]
category = "ai"
name = "SwarmUI"
href = "https://swarmui.gpu.garden/"
offline = true

[[services]]
category = "ai"
name = "OnlineSvc"
href = "https://online.gpu.garden/"

[[services]]
category = "tools"
name = "HttpSvc"
href = "http://http.gpu.garden/"
offline = true

[[services]]
category = "tools"
name = "ExternalSvc"
href = "https://example.com/"
offline = true
`;

  const targets = extractProbeTargets(sampleToml);
  assert.deepEqual(targets, [
    { name: "SwarmUI", href: "https://swarmui.gpu.garden/" },
  ]);
});

test("syncProbeTargets detects drift under checkOnly and writes cleanly", async () => {
  const tempRoot = await mkdtemp(join(tmpdir(), "gpu-garden-probe-"));
  try {
    await mkdir(join(tempRoot, "app"), { recursive: true });
    await mkdir(join(tempRoot, "lib"), { recursive: true });

    await writeFile(
      join(tempRoot, "app", "services.toml"),
      `[[services]]
category = "ai"
name = "SwarmUI"
href = "https://swarmui.gpu.garden/"
offline = true
`,
      "utf8",
    );

    const checkMissing = await syncProbeTargets({
      rootDir: tempRoot,
      checkOnly: true,
    });
    assert.equal(checkMissing.changed, true);

    const writeResult = await syncProbeTargets({ rootDir: tempRoot });
    assert.equal(writeResult.changed, true);

    const generated = await readFile(
      join(tempRoot, "lib", "probe-targets.generated.ts"),
      "utf8",
    );
    assert.equal(
      generated,
      renderProbeTargetsModule([
        { name: "SwarmUI", href: "https://swarmui.gpu.garden/" },
      ]),
    );

    const checkUpToDate = await syncProbeTargets({
      rootDir: tempRoot,
      checkOnly: true,
    });
    assert.equal(checkUpToDate.changed, false);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});
