import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "smol-toml";
import {
  addServiceToToml,
  removeServiceFromToml,
  setServiceOfflineInToml,
  updateNoticeInToml,
} from "../scripts/manage.mjs";

const SAMPLE_SERVICES_TOML = `# Header comment stays intact

[categories]
ai = "AI"
services = "Services"

[[services]]
category = "ai"
name = "SwarmUI"
href = "https://swarmui.gpu.garden/"
offline = true

[[services]]
category = "services"
name = "🎉 Copyparty"
href = "https://copy.gpu.garden/"
description = "File sharing service"
`;

const SAMPLE_SITE_TOML = `# Top comment

[site]
name = "gpu.garden"

# Banner comment
[notice]
enabled = true
badge = "Server move"
message = "GPU nodes are relocating."
eta = "Rough ETA: February"

[rules]
title = "Usage rules"
`;

test("addServiceToToml preserves comments and adds a valid service", () => {
  const updated = addServiceToToml(SAMPLE_SERVICES_TOML, {
    category: "ai",
    name: "New Tool",
    href: "https://newtool.gpu.garden/",
    description: "Helpful community tool",
    icon: "/icons/docs.svg",
    offline: true,
  });

  assert.ok(updated.includes("# Header comment stays intact"));
  const parsed = parse(updated);
  assert.equal(parsed.services.length, 3);
  assert.deepEqual({ ...parsed.services[2] }, {
    category: "ai",
    name: "New Tool",
    href: "https://newtool.gpu.garden/",
    description: "Helpful community tool",
    icon: "/icons/docs.svg",
    offline: true,
  });
});

test("setServiceOfflineInToml toggles offline flag cleanly", () => {
  const broughtOnline = setServiceOfflineInToml(
    SAMPLE_SERVICES_TOML,
    "SwarmUI",
    false,
  );
  assert.equal(parse(broughtOnline).services[0].offline, undefined);

  const takenOffline = setServiceOfflineInToml(
    broughtOnline,
    "🎉 Copyparty",
    true,
  );
  assert.equal(parse(takenOffline).services[1].offline, true);
});

test("removeServiceFromToml handles unicode names and keeps valid TOML", () => {
  const removed = removeServiceFromToml(SAMPLE_SERVICES_TOML, "🎉 Copyparty");
  const parsed = parse(removed);
  assert.equal(parsed.services.length, 1);
  assert.equal(parsed.services[0].name, "SwarmUI");
});

test("updateNoticeInToml updates notice fields without dropping other sections", () => {
  const updated = updateNoticeInToml(SAMPLE_SITE_TOML, {
    enabled: false,
    eta: "",
  });
  const parsed = parse(updated);
  assert.equal(parsed.notice.enabled, false);
  assert.equal(parsed.notice.eta, "");
  assert.equal(parsed.site.name, "gpu.garden");
  assert.equal(parsed.rules.title, "Usage rules");
  assert.ok(updated.includes("# Banner comment"));
});
