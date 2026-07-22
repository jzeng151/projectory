const STATUSES = new Set(["in-progress", "planning", "paused", "shipped"]);
const API_VERSION = "2026-03-10";

function failure(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

export function parseRepository(value) {
  if (typeof value !== "string" || value.length > 300) {
    throw failure("Enter a complete GitHub repository URL.");
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw failure("Enter a complete GitHub repository URL.");
  }

  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com") {
    throw failure("Use an https://github.com repository URL.");
  }

  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw failure("The URL must point to a repository, such as github.com/owner/repo.");
  }

  const repo = parts[1].replace(/\.git$/i, "");
  if (!repo) throw failure("The repository name is missing.");
  return { owner: parts[0], repo };
}

export function roadmapProgress(markdown) {
  const tasks = [...markdown.matchAll(/^\s*[-*]\s+\[([ xX])\]\s+/gm)];
  if (!tasks.length) return null;
  const completed = tasks.filter((task) => task[1].toLowerCase() === "x").length;
  return {
    completed,
    total: tasks.length,
    percentage: Math.round((completed / tasks.length) * 100),
  };
}

export function validateProjectInput(input) {
  if (!input || typeof input !== "object") throw failure("Project details are required.");
  const { owner, repo } = parseRepository(input.repository);
  if (!STATUSES.has(input.status)) throw failure("Choose a valid project status.");

  const roadmapPath = typeof input.roadmapPath === "string" ? input.roadmapPath.trim() : "";
  if (roadmapPath.length > 300 || roadmapPath.split("/").includes("..") || roadmapPath.includes("\0")) {
    throw failure("Use a valid roadmap file path.");
  }

  const deployUrlOverride = typeof input.deployUrl === "string" ? input.deployUrl.trim() : "";
  if (deployUrlOverride) {
    let url;
    try {
      url = new URL(deployUrlOverride);
    } catch {
      throw failure("Use a valid deployment URL.");
    }
    if (!["http:", "https:"].includes(url.protocol)) throw failure("Use an http or https deployment URL.");
  }

  return { owner, repo, status: input.status, roadmapPath, deployUrlOverride };
}

async function githubRequest(path, { optional = false, raw = false } = {}) {
  const token = process.env.GITHUB_TOKEN?.trim();
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": API_VERSION,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  if (optional && response.status === 404) return null;
  if (!response.ok) {
    if (response.status === 401) throw failure("GITHUB_TOKEN is invalid or expired.", 502);
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      throw failure("GitHub's API limit was reached. Try again after it resets.", 429);
    }
    if (response.status === 403) throw failure("GITHUB_TOKEN does not have permission to read this repository.", 403);
    if (response.status === 404) {
      throw failure("Repository not found. For a private repository, check GITHUB_TOKEN access.", 404);
    }
    throw failure(`GitHub returned ${response.status}.`, 502);
  }

  return raw ? response.text() : response.json();
}

async function readRoadmap(owner, repo, path) {
  if (!path) return null;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const markdown = await githubRequest(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    { optional: true, raw: true },
  );
  return markdown === null ? null : roadmapProgress(markdown);
}

export async function fetchProject(input) {
  const { owner, repo, status, roadmapPath, deployUrlOverride } = validateProjectInput(input);
  const root = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repository = await githubRequest(root);
  const [pullsResult, roadmapResult] = await Promise.allSettled([
    githubRequest(`${root}/pulls?state=open&sort=updated&direction=desc&per_page=1`),
    readRoadmap(owner, repo, roadmapPath),
  ]);
  const pull = pullsResult.status === "fulfilled" ? pullsResult.value[0] : null;
  const warnings = [];
  if (pullsResult.status === "rejected") warnings.push("Pull requests could not be read.");
  if (roadmapResult.status === "rejected") warnings.push("The roadmap could not be read.");

  return {
    id: `${owner.toLowerCase()}/${repo.toLowerCase()}`,
    owner,
    repo,
    name: repository.name,
    description: repository.description || "No repository description provided.",
    status,
    roadmapPath,
    repoUrl: repository.html_url,
    deployUrl: deployUrlOverride || repository.homepage || "",
    deployUrlOverride,
    updatedAt: repository.pushed_at || repository.updated_at,
    visibility: repository.private ? "private" : "public",
    progress: roadmapResult.status === "fulfilled" ? roadmapResult.value : null,
    pr: pull ? { number: pull.number, title: pull.title, url: pull.html_url } : null,
    syncError: warnings.join(" "),
    demo: false,
  };
}
