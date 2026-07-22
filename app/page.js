"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "projectory-projects-v1";
const STATUSES = ["in-progress", "planning", "paused", "shipped"];
const sampleProjects = [
  {
    id: "sample-github-docs",
    owner: "github",
    repo: "docs",
    name: "GitHub Docs",
    description: "Documentation content and tooling for GitHub's products and developer platform.",
    status: "in-progress",
    roadmapPath: "ROADMAP.md",
    repoUrl: "https://github.com/github/docs",
    deployUrl: "https://docs.github.com",
    deployUrlOverride: "",
    updatedAt: "2026-07-19T10:00:00.000Z",
    visibility: "public",
    progress: { completed: 18, total: 25, percentage: 72 },
    pr: { number: null, title: "Browse active pull requests", url: "https://github.com/github/docs/pulls" },
    demo: true,
  },
  {
    id: "sample-next",
    owner: "vercel",
    repo: "next.js",
    name: "Next.js",
    description: "The React framework for building full-stack web applications.",
    status: "planning",
    roadmapPath: "ROADMAP.md",
    repoUrl: "https://github.com/vercel/next.js",
    deployUrl: "https://nextjs.org",
    deployUrlOverride: "",
    updatedAt: "2026-07-18T10:00:00.000Z",
    visibility: "public",
    progress: { completed: 9, total: 17, percentage: 53 },
    pr: { number: null, title: "Browse active pull requests", url: "https://github.com/vercel/next.js/pulls" },
    demo: true,
  },
];

function statusLabel(status) {
  return { "in-progress": "In progress", planning: "Planning", paused: "Paused", shipped: "Shipped" }[status] || "In progress";
}

function safeHref(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function formatDate(value) {
  try {
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
  } catch {
    return "Unknown";
  }
}

async function requestProject(payload) {
  const response = await fetch("/api/github", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "GitHub could not be reached.");
  return body;
}

function ProjectCard({ project, loading, onRemove, onStatus }) {
  return (
    <article className={`project-card${loading ? " is-loading" : ""}`}>
      <div className="card-top">
        <label>
          <span className="sr-only">Status for {project.name}</span>
          <select
            className="status-select"
            aria-label={`Status for ${project.name}`}
            value={project.status}
            onChange={(event) => onStatus(project.id, event.target.value)}
          >
            {STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
          </select>
        </label>
        <div className="card-actions">
          {project.visibility === "private" && <span className="sample-label">Private</span>}
          {project.demo && <span className="sample-label">Sample</span>}
          <button className="remove-project" type="button" onClick={() => onRemove(project.id)}>Remove</button>
        </div>
      </div>

      <h3 className="project-title">{project.name}</h3>
      <p className="project-description">{project.description}</p>
      <a className="repo-name" href={safeHref(project.repoUrl)} target="_blank" rel="noreferrer">
        {project.owner}/{project.repo}
      </a>

      {project.progress ? (
        <div className="roadmap">
          <div className="roadmap-heading"><span>Roadmap completion</span><strong>{project.progress.percentage}%</strong></div>
          <progress
            value={project.progress.completed}
            max={project.progress.total}
            aria-label={`${project.progress.percentage}% of roadmap complete`}
          />
          <p className="roadmap-detail">
            {project.progress.completed} of {project.progress.total} tasks complete from {project.roadmapPath}
          </p>
        </div>
      ) : (
        <div className="roadmap-unavailable">No checklist found in {project.roadmapPath || "the roadmap file"}.</div>
      )}

      {project.pr ? (
        <div className="pr-row">
          <div className="pr-copy">
            <span className="pr-kicker">Latest open pull request</span>
            <a className="pr-title" href={safeHref(project.pr.url)} target="_blank" rel="noreferrer">{project.pr.title}</a>
          </div>
          <span className="pr-number">{project.pr.number ? `#${project.pr.number}` : "View all"}</span>
        </div>
      ) : (
        <div className="pr-row">
          <div className="pr-copy"><span className="pr-kicker">Pull requests</span><span className="pr-title">No open pull requests</span></div>
        </div>
      )}

      <footer className="card-footer">
        <span className="updated-label">Updated <time dateTime={project.updatedAt}>{formatDate(project.updatedAt)}</time></span>
        <span className="project-links">
          <a className="project-link" href={safeHref(project.repoUrl)} target="_blank" rel="noreferrer">Repository</a>
          {project.deployUrl && <a className="project-link" href={safeHref(project.deployUrl)} target="_blank" rel="noreferrer">Live site</a>}
        </span>
      </footer>
      {project.syncError && <p className="sync-error">{project.syncError}</p>}
    </article>
  );
}

export default function Dashboard() {
  const [projects, setProjects] = useState(sampleProjects);
  const [activeFilter, setActiveFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(saved)) setProjects(saved);
    } catch {}

    const savedTheme = localStorage.getItem("projectory-theme");
    const dark = savedTheme ? savedTheme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    setDarkMode(dark);
    return () => clearTimeout(toastTimer.current);
  }, []);

  const saveProjects = (next) => {
    setProjects(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const notify = (message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };

  const openDialog = () => {
    setFormError("");
    dialogRef.current.showModal();
    requestAnimationFrame(() => formRef.current.elements.repository.focus());
  };

  const addProject = async (event) => {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const form = new FormData(event.currentTarget);
      const project = await requestProject({
        repository: form.get("repository"),
        status: form.get("status"),
        roadmapPath: form.get("roadmap"),
        deployUrl: form.get("deployment"),
      });
      saveProjects([project, ...projects.filter((item) => !item.demo && item.id !== project.id)]);
      event.currentTarget.reset();
      dialogRef.current.close();
      setActiveFilter("all");
      notify(`${project.name} was added.`);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const refreshProjects = async () => {
    const realProjects = projects.filter((project) => !project.demo);
    if (!realProjects.length) return notify("Add a repository before refreshing.");
    setRefreshing(true);
    const refreshed = await Promise.all(projects.map(async (project) => {
      if (project.demo) return project;
      try {
        return await requestProject({
          repository: project.repoUrl,
          status: project.status,
          roadmapPath: project.roadmapPath,
          deployUrl: project.deployUrlOverride || "",
        });
      } catch (error) {
        return { ...project, syncError: error.message };
      }
    }));
    saveProjects(refreshed);
    setRefreshing(false);
    notify("Projects refreshed.");
  };

  const setStatus = (id, status) => saveProjects(projects.map((project) => project.id === id ? { ...project, status } : project));
  const removeProject = (id) => saveProjects(projects.filter((project) => project.id !== id));
  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("projectory-theme", next ? "dark" : "light");
  };

  const visibleProjects = projects.filter((project) => activeFilter === "all" || project.status === activeFilter);
  const tracked = projects.filter((project) => project.progress);
  const average = tracked.length ? Math.round(tracked.reduce((sum, project) => sum + project.progress.percentage, 0) / tracked.length) : 0;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/" aria-label="Projectory home"><span className="brand-mark" aria-hidden="true">P</span><span>Projectory</span></a>
          <div className="topbar-actions">
            <button className="button button-quiet" type="button" onClick={toggleTheme}>{darkMode ? "Light mode" : "Dark mode"}</button>
            <button className="button button-primary" type="button" onClick={openDialog}>Add project</button>
          </div>
        </div>
      </header>

      <main className="shell">
        <section className="page-heading" aria-labelledby="page-title">
          <div><p className="eyebrow">Your workspace</p><h1 id="page-title">Projects</h1><p className="lede">GitHub activity, roadmap progress, and the next pull request in one place.</p></div>
          <button className="button button-secondary" type="button" disabled={refreshing} onClick={refreshProjects}>
            {refreshing ? "Refreshing..." : "Refresh from GitHub"}
          </button>
        </section>

        {projects.some((project) => project.demo) && (
          <aside className="demo-notice">
            <span><strong>Example data.</strong> Add a GitHub repository to start your dashboard.</span>
            <button className="text-button" type="button" onClick={() => saveProjects(projects.filter((project) => !project.demo))}>Clear examples</button>
          </aside>
        )}

        <section className="stats" aria-label="Project summary">
          <article><span>Total projects</span><strong>{projects.length}</strong></article>
          <article><span>In progress</span><strong>{projects.filter((project) => project.status === "in-progress").length}</strong></article>
          <article><span>Average completion</span><strong>{average}%</strong></article>
          <article><span>Projects with open PRs</span><strong>{projects.filter((project) => project.pr?.number).length}</strong></article>
        </section>

        <section className="project-section" aria-labelledby="project-list-title">
          <div className="project-toolbar">
            <h2 id="project-list-title">All projects</h2>
            <div className="filters" aria-label="Filter projects">
              {["all", ...STATUSES].map((filter) => (
                <button
                  className={`filter${activeFilter === filter ? " is-active" : ""}`}
                  key={filter}
                  type="button"
                  aria-pressed={activeFilter === filter}
                  onClick={() => setActiveFilter(filter)}
                >
                  {filter === "all" ? "All" : statusLabel(filter)}
                </button>
              ))}
            </div>
          </div>

          {projects.length ? (
            <div className="project-grid" aria-live="polite">
              {visibleProjects.length
                ? visibleProjects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      loading={refreshing && !project.demo}
                      onRemove={removeProject}
                      onStatus={setStatus}
                    />
                  ))
                : <p className="filtered-empty">No {statusLabel(activeFilter).toLowerCase()} projects.</p>}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-mark" aria-hidden="true">P</span>
              <h2>No projects yet</h2>
              <p>Add a public or private repository. Projectory will read its metadata, latest open PR, and roadmap.</p>
              <button className="button button-primary" type="button" onClick={openDialog}>Add project</button>
            </div>
          )}
        </section>
      </main>

      <dialog
        className="project-dialog"
        ref={dialogRef}
        aria-labelledby="dialog-title"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <form ref={formRef} onSubmit={addProject}>
          <div className="dialog-heading">
            <div><p className="eyebrow">Connect GitHub</p><h2 id="dialog-title">Add a project</h2></div>
            <button className="close-button" type="button" aria-label="Close dialog" onClick={() => dialogRef.current.close()}>Close</button>
          </div>

          <label className="field">
            <span>Repository URL</span>
            <input name="repository" type="url" inputMode="url" placeholder="https://github.com/owner/repository" autoComplete="url" required />
            <small>Public repositories work immediately. Private repositories use the server-only GITHUB_TOKEN.</small>
          </label>

          <div className="form-row">
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="in-progress">
                {STATUSES.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Roadmap file</span>
              <input name="roadmap" defaultValue="ROADMAP.md" />
              <small>GitHub-style checkboxes become completion progress.</small>
            </label>
          </div>

          <label className="field">
            <span>Live deployment URL <em>optional</em></span>
            <input name="deployment" type="url" inputMode="url" placeholder="Uses the repository website when left blank" autoComplete="url" />
          </label>

          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" type="button" onClick={() => dialogRef.current.close()}>Cancel</button>
            <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? "Connecting..." : "Add project"}</button>
          </div>
        </form>
      </dialog>

      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </>
  );
}
