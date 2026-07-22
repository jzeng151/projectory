import test from "node:test";
import assert from "node:assert/strict";
import { authorize } from "./lib/auth.js";
import { fetchProject, parseRepository, roadmapProgress, validateProjectInput } from "./lib/github.js";

test("validates input, parses roadmaps, and keeps GitHub authentication server-side", async () => {
  assert.deepEqual(parseRepository("https://github.com/openai/openai-node.git"), { owner: "openai", repo: "openai-node" });
  assert.deepEqual(roadmapProgress("- [x] Shipped\n- [ ] Next\n* [X] Also shipped"), {
    completed: 2,
    total: 3,
    percentage: 67,
  });
  assert.throws(() => validateProjectInput({
    repository: "https://github.com/openai/openai-node",
    status: "planning",
    roadmapPath: "../secret",
    deployUrl: "",
  }));

  const originalFetch = global.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  const originalUsername = process.env.PROJECTORY_USERNAME;
  const originalPassword = process.env.PROJECTORY_PASSWORD;
  const calls = [];
  process.env.GITHUB_TOKEN = "test-token";
  delete process.env.PROJECTORY_USERNAME;
  delete process.env.PROJECTORY_PASSWORD;
  assert.equal(authorize(new Headers()).status, 503);
  process.env.PROJECTORY_USERNAME = "steve";
  process.env.PROJECTORY_PASSWORD = "secret";
  assert.equal(authorize(new Headers({ Authorization: `Basic ${Buffer.from("steve:secret").toString("base64")}` })).ok, true);
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/pulls?")) {
      return Response.json([{ number: 42, title: "Ship private support", html_url: "https://github.com/example/private/pull/42" }]);
    }
    if (url.includes("/contents/")) return new Response("- [x] Private roadmap");
    return Response.json({
      name: "private",
      description: "Private project",
      html_url: "https://github.com/example/private",
      homepage: "",
      pushed_at: "2026-07-19T12:00:00Z",
      private: true,
    });
  };

  try {
    const project = await fetchProject({
      repository: "https://github.com/example/private",
      status: "in-progress",
      roadmapPath: "ROADMAP.md",
      deployUrl: "",
    });
    assert.equal(project.visibility, "private");
    assert.equal(project.progress.percentage, 100);
    assert.ok(calls.every(({ options }) => options.headers.Authorization === "Bearer test-token"));
  } finally {
    global.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
    if (originalUsername === undefined) delete process.env.PROJECTORY_USERNAME;
    else process.env.PROJECTORY_USERNAME = originalUsername;
    if (originalPassword === undefined) delete process.env.PROJECTORY_PASSWORD;
    else process.env.PROJECTORY_PASSWORD = originalPassword;
  }
});
