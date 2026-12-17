#!/usr/bin/env node
/**
 * Regenerates public/resume.html from career-ops.
 *
 * Source of truth:
 *   ~/career-ops/cv.md
 *   ~/career-ops/config/profile.yml
 *   ~/career-ops/data/templates/cv-template.machine-room.html
 *
 * The parser lives here so the site repo has no dependency on career-ops's
 * package.json. Rendering still goes through career-ops's own
 * build-cv-html.mjs, which owns the template, escaping, and HTML structure.
 *
 * Usage: npm run resume
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..");
const CAREER_OPS = process.env.CAREER_OPS_DIR ?? join(homedir(), "career-ops");
const CV_PATH = process.env.CAREER_OPS_CV ?? join(CAREER_OPS, "cv.md");
const PROFILE_PATH = process.env.CAREER_OPS_PROFILE ?? join(CAREER_OPS, "config", "profile.yml");
const BUILDER = join(CAREER_OPS, "build-cv-html.mjs");
const TEMPLATE = join(CAREER_OPS, "data", "templates", "cv-template.machine-room.html");
const OUTPUT = join(REPO_ROOT, "public", "resume.html");

function fail(message) {
  console.error(`build-resume: ${message}`);
  process.exit(1);
}

for (const [label, path] of [
  ["career-ops cv.md", CV_PATH],
  ["career-ops profile.yml", PROFILE_PATH],
  ["career-ops build-cv-html.mjs", BUILDER],
  ["Machine Room CV template", TEMPLATE],
]) {
  if (!existsSync(path)) fail(`${label} not found at ${path}`);
}

const cv = readFileSync(CV_PATH, "utf8").replace(/\r\n/g, "\n");
const profile = readFileSync(PROFILE_PATH, "utf8");

function profileValue(key) {
  const m = profile.match(new RegExp(`^\\s*${key}:\\s*["']?([^"'\\n#]+?)["']?\\s*(?:#.*)?$`, "m"));
  return m ? m[1].trim() : "";
}

function splitSections(text) {
  const lines = text.split("\n");
  const titleParts = [];
  const sections = [];
  let current = { name: "", lines: [] };
  for (const line of lines) {
    if (line.startsWith("## ")) {
      sections.push(current);
      current = { name: line.slice(3).trim(), lines: [] };
    } else if (line.startsWith("# ") && sections.length === 0 && current.lines.length === 0) {
      titleParts.push(line.slice(2).trim());
    } else if (sections.length === 0) {
      current.lines.push(line);
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);
  const firstSection = sections.shift();
  const preamble = firstSection.lines.map((l) => l.trim()).filter(Boolean);
  return {
    name: titleParts[0] ?? "",
    title: preamble[0] ?? "",
    contact: preamble[1] ?? "",
    sections,
  };
}

const parsed = splitSections(cv);

function parseContact(line) {
  const parts = line.split(/\s+·\s+/).map((s) => s.trim());
  const result = {};
  for (const part of parts) {
    const md = part.match(/^\[(.+?)\]\((.+?)\)$/);
    if (md) {
      const [, display, url] = md;
      const key = url.includes("github.com")
        ? "github"
        : url.includes("linkedin.com")
          ? "linkedin"
          : "portfolio";
      result[key] = { url, display: display.replace(/^https?:\/\/(www\.)?/, "") };
    } else if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(part)) {
      result.email = part;
    } else if (/^\+?[\d().\s-]{7,}$/.test(part)) {
      result.phone = part;
    } else {
      result.location = part;
    }
  }
  return result;
}

function urlDisplay(url) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

const contact = parseContact(parsed.contact);

function sectionLines(name) {
  const found = parsed.sections.find((s) => s.name.toLowerCase() === name.toLowerCase());
  return found ? found.lines.map((l) => l.trim()).filter(Boolean) : [];
}

const summary = sectionLines("Professional Summary").join(" ");

const skills = sectionLines("Skills")
  .map((line) => line.match(/^- \*\*(.+?):\*\*\s*(.+)$/))
  .filter(Boolean)
  .map((m) => ({ category: m[1].trim(), items: m[2].trim() }));

function parseEntries(lines, kind) {
  const entries = [];
  let cur = null;
  for (const line of lines) {
    if (line.startsWith("### ")) {
      if (cur) entries.push(cur);
      const heading = line.slice(4).trim();
      const parts = heading.split(/\s+[—–-]\s+/);
      cur = { org: parts[0].trim(), location: parts[1]?.trim() ?? "", kind };
      continue;
    }
    if (!cur) continue;
    const bold = line.match(/^\*\*(.+?)\*\*$/);
    if (bold) {
      if (kind === "edu") cur.title = bold[1].trim();
      else cur.role = bold[1].trim();
      continue;
    }
    if (line.startsWith("- ")) {
      (cur.bullets ??= []).push(line.slice(2).trim());
      continue;
    }
    if (kind === "edu" && !cur.year) {
      cur.year = line;
    } else if (kind !== "edu" && !cur.dates) {
      cur.dates = line;
    }
  }
  if (cur) entries.push(cur);
  return entries;
}

const experience = parseEntries(sectionLines("Experience"), "work").map(
  ({ org, location, role, dates, bullets = [] }) => ({
    company: org,
    role,
    location: location || undefined,
    dates,
    bullets,
  }),
);

const education = parseEntries(sectionLines("Education"), "edu").map(
  ({ org, location, title, year, bullets = [] }) => ({
    title,
    org,
    location: location || undefined,
    year,
    description: bullets.join(" "),
  }),
);

const projectSection = sectionLines("Projects");
const projects = projectSection
  .map((line) => line.match(/^- \*\*(.+?)\*\*(?:\s*\(([^)]*)\))?\s+[—–-]\s+(.+)$/))
  .filter(Boolean)
  .map((m) => ({
    name: m[1].trim(),
    tech: m[2]?.trim() || undefined,
    description: m[3].trim(),
  }));

const candidate = {
  name: parsed.name || profileValue("full_name"),
  title: parsed.title || undefined,
  phone: contact.phone || profileValue("phone") || undefined,
  email: contact.email || profileValue("email") || undefined,
  location: contact.location || profileValue("location") || undefined,
  linkedin: contact.linkedin ?? (profileValue("linkedin")
    ? { url: profileValue("linkedin"), display: urlDisplay(profileValue("linkedin")) }
    : undefined),
  github: contact.github ?? (profileValue("github")
    ? { url: profileValue("github"), display: urlDisplay(profileValue("github")) }
    : undefined),
  portfolio: contact.portfolio ?? (profileValue("portfolio_url")
    ? { url: profileValue("portfolio_url"), display: urlDisplay(profileValue("portfolio_url")) }
    : undefined),
};

for (const key of ["linkedin", "github", "portfolio"]) {
  if (!candidate[key]) delete candidate[key];
}
for (const key of ["phone", "email", "location", "title"]) {
  if (!candidate[key]) delete candidate[key];
}

const payload = {
  lang: "en",
  page_format: "letter",
  candidate,
  summary,
  experience,
  projects,
  education,
  skills,
};

const tempDir = mkdtempSync(join(tmpdir(), "build-resume-"));
const payloadPath = join(tempDir, "resume-payload.json");
writeFileSync(payloadPath, JSON.stringify(payload, null, 2));

const result = spawnSync(
  process.execPath,
  [BUILDER, payloadPath, OUTPUT, TEMPLATE],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
);

rmSync(tempDir, { recursive: true, force: true });

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.status !== 0) {
  fail(`career-ops builder exited with status ${result.status}`);
}
console.log(`wrote ${OUTPUT} (${summary.length} char summary, ${experience.length} jobs, ${projects.length} projects)`);
