#!/usr/bin/env node
// Hybrid mode:
//   - JIRA data comes from /guardian-watch (MCP auth lives in the interactive session)
//   - Classification is done here via Claude API (Anthropic SDK → Hyperspace proxy)
const http = require('http');
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const PORT = 4201;
const ROOT = __dirname;
const REQUEST_PATH = path.join(ROOT, '.guardian-request.json');
const RESPONSE_PATH = path.join(ROOT, '.guardian-response.json');
const RAW_TICKETS_PATH = path.join(ROOT, '.guardian-raw-tickets.json');
const DIGEST_PATH = path.join(ROOT, 'public', 'digest.json');
const PROJECT_MAP_PATH = path.join(ROOT, 'project-map.md');
const PROJECT_MAP_FILES_PATH = path.join(ROOT, 'project-map-files.json');
const USER_LEARNING_PATH = path.join(ROOT, 'user-learning.json');
const TEAM_OVERVIEW_PATH = path.join(ROOT, 'team-overview.json');

// Load .env if present (minimal inline parser — no extra deps)
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8')
    .split('\n')
    .forEach((line) => {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    });
}

const JIRA_BASE_URL = (process.env.JIRA_BASE_URL || 'https://jira.tools.sap').replace(/\/$/, '');

const client = new Anthropic({
  baseURL: process.env.ANTHROPIC_BASE_URL,
  apiKey: process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_API_KEY || 'none',
});

const POLL_INTERVAL_MS = 500;
const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

// ── Normalizer (safety net — fixes field names the model may drift on) ─────────

const SEVERITY_MAP = { critical: 'P1', high: 'P2', medium: 'P3', low: 'P4', p1: 'P1', p2: 'P2', p3: 'P3', p4: 'P4' };
const VALID_CATEGORIES = ['actionable', 'blocked', 'stale', 'drift', 'abandoned'];

function normalizeDigestFile() {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(DIGEST_PATH, 'utf8')); } catch { return; }

  const signalsOut = (Array.isArray(doc.signals) ? doc.signals : []).map((s, idx) => {
    const externalId = s.externalId || s.ticketKey || s.key || '';
    const sevRaw = (s.severity || '').toString().toLowerCase();
    const severity = SEVERITY_MAP[sevRaw] || (['P1', 'P2', 'P3', 'P4'].includes(s.severity) ? s.severity : 'P3');
    const categoryRaw = (s.category || s.classification || 'actionable').toString().toLowerCase();
    const category = VALID_CATEGORIES.includes(categoryRaw) ? categoryRaw : 'actionable';
    return {
      id: s.id || `sig-${String(idx + 1).padStart(3, '0')}`,
      source: s.source || 'jira',
      category,
      severity,
      title: s.title || s.summary || '(no title)',
      externalId,
      externalUrl: s.externalUrl || (externalId ? `${JIRA_BASE_URL}/browse/${externalId}` : ''),
      whyFlagged: s.whyFlagged || s.reason || '',
      nextAction: s.nextAction || 'Review and update the ticket.',
      ...(s.juniorContext ? { juniorContext: s.juniorContext } : {}),
      ...(Array.isArray(s.concepts) ? { concepts: s.concepts } : {}),
      lastUpdated: s.lastUpdated || '',
    };
  });

  fs.writeFileSync(DIGEST_PATH, JSON.stringify({
    generatedAt: doc.generatedAt || new Date().toISOString(),
    user: doc.user || 'You',
    requestedUser: doc.requestedUser || '',
    totalCount: doc.totalCount ?? signalsOut.length,
    signals: signalsOut,
  }, null, 2));
  console.log(`[guardian] Normalized digest.json — ${signalsOut.length} signals.`);
}

// ── Claude classification ──────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a developer productivity assistant. Your sole task is to output a single valid JSON object — nothing else. No thinking, no explanation, no markdown, no preamble. Start your response with { and end with }.

## Classification rules (first match wins)
- **drift**: A ServiceNow incident linked to the ticket was closed but the JIRA is still open → severity P1
- **blocked**: Status contains "Blocked" OR labels include "blocked" OR ticket is waiting on someone for >2 days → severity P2
- **abandoned**: No status change in 30+ days AND status is Open/Backlog/To Do → severity P4
- **stale**: Status is "In Progress" AND no update in 7+ days → severity P3
- **actionable**: Everything else — needs your next move → severity P2 if priority Major/Critical, else P3

## Required JSON structure (output ONLY this, nothing before or after):
{
  "generatedAt": "<ISO 8601 UTC now>",
  "user": "<assignee display name>",
  "requestedUser": "<username>",
  "signals": [
    {
      "id": "sig-001",
      "source": "jira",
      "category": "<actionable|blocked|stale|drift|abandoned>",
      "severity": "<P1|P2|P3|P4>",
      "title": "<JIRA summary>",
      "externalId": "<JIRA key e.g. PROJ-123>",
      "externalUrl": "<full browse URL>",
      "whyFlagged": "<one sentence: why this was flagged>",
      "nextAction": "<one sentence: what to do next>",
      "lastUpdated": "<ISO 8601>"
    }
  ]
}

Rules:
- IDs must be sequential: sig-001, sig-002, ...
- Sort by severity (P1 first), then lastUpdated descending
- Use ONLY the exact field names above — never ticketKey, summary, reason, classification, etc.
- Include ALL tickets, even clean ones (classify as actionable)
- DO NOT write any text before the opening { or after the closing }`;

async function classifyWithClaude(rawData) {
  const { username, displayName, issues } = rawData;

  if (!issues || issues.length === 0) {
    return {
      generatedAt: new Date().toISOString(),
      user: displayName || username,
      requestedUser: username,
      signals: [],
    };
  }

  // Compact representation — key fields only to save tokens
  // Handle both camelCase (guardian-server direct) and snake_case (MCP watcher) field shapes
  const compact = issues.map((issue) => {
    const f = issue.fields || issue; // MCP format puts fields at top level
    const assigneeName = f.assignee?.displayName || f.assignee?.display_name || displayName || username;
    return {
      key: issue.key,
      summary: f.summary,
      status: f.status?.name,
      priority: f.priority?.name,
      labels: f.labels || [],
      assignee: assigneeName,
      created: f.created,
      updated: f.updated,
      url: `${JIRA_BASE_URL}/browse/${issue.key}`,
      daysInCurrentStatus: issue._dates?.daysInCurrentStatus,
      daysSinceUpdate: issue._dates?.daysSinceUpdate,
      statusHistory: (issue._dates?.statusChanges || issue._dates?.status_changes || []).slice(-3),
    };
  });

  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-latest',
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: `JIRA username: ${username}\nDisplay name: ${displayName || username}\nTickets (${compact.length}):\n${JSON.stringify(compact, null, 2)}`,
    }],
  });

  const raw = message.content[0]?.text || '';
  // Strip markdown fences, then find the outermost JSON object
  const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  const jsonText = firstBrace !== -1 && lastBrace !== -1
    ? stripped.slice(firstBrace, lastBrace + 1)
    : stripped;

  try {
    return JSON.parse(jsonText);
  } catch (e) {
    throw new Error(`Claude response was not valid JSON: ${e.message}\n---\n${raw.slice(0, 300)}`);
  }
}

// ── File bridge polling ────────────────────────────────────────────────────────

function readResponseFile() {
  try { return JSON.parse(fs.readFileSync(RESPONSE_PATH, 'utf8')); } catch { return null; }
}

function waitForResponse(requestId, deadline) {
  return new Promise((resolve) => {
    const tick = () => {
      const resp = readResponseFile();
      if (resp && String(resp.id) === String(requestId)) { resolve(resp); return; }
      if (Date.now() >= deadline) { resolve(null); return; }
      setTimeout(tick, POLL_INTERVAL_MS);
    };
    tick();
  });
}

// ── Dedup + sort helper ───────────────────────────────────────────────────────

const SEVERITY_RANK_MAP = { P1: 0, P2: 1, P3: 2, P4: 3 };

function dedupeAndSort(signals) {
  const seen = new Set();
  return signals
    .filter((s) => { if (seen.has(s.externalId)) return false; seen.add(s.externalId); return true; })
    .sort((a, b) => (SEVERITY_RANK_MAP[a.severity] ?? 3) - (SEVERITY_RANK_MAP[b.severity] ?? 3));
}

// ── HTTP server ────────────────────────────────────────────────────────────────

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  if (req.method === 'POST' && req.url === '/fetch') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      let username, offset, limit;
      try {
        ({ username, offset = 0, limit = 3 } = JSON.parse(body));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }

      if (!username || typeof username !== 'string' || !/^[A-Za-z0-9_@.-]+$/.test(username)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid username' }));
        return;
      }

      const cleanUsername = username.trim();
      const safeOffset = Math.max(0, parseInt(offset) || 0);
      const safeLimit = Math.min(10, Math.max(1, parseInt(limit) || 3));
      const id = String(Date.now());
      const requestedAt = new Date().toISOString();

      // Write request file — watcher picks this up and fetches JIRA via MCP
      fs.writeFileSync(REQUEST_PATH, JSON.stringify({ id, username: cleanUsername, requestedAt, offset: safeOffset, limit: safeLimit }, null, 2));
      console.log(`[guardian] Request ${id} for ${cleanUsername} (offset=${safeOffset}, limit=${safeLimit}) — waiting for watcher...`);

      const deadline = Date.now() + REQUEST_TIMEOUT_MS;
      const resp = await waitForResponse(id, deadline);

      if (!resp) {
        console.error(`[guardian] Request ${id} timed out`);
        res.writeHead(504, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Timed out. Make sure /guardian-watch is running in Claude.' }));
        return;
      }

      if (resp.status === 'error') {
        console.error(`[guardian] Request ${id} failed: ${resp.error}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: resp.error || 'JIRA fetch failed' }));
        return;
      }

      // Read raw tickets written by the watcher
      let rawData;
      try {
        rawData = JSON.parse(fs.readFileSync(RAW_TICKETS_PATH, 'utf8'));
      } catch (err) {
        console.error(`[guardian] Could not read raw tickets: ${err.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Raw tickets file missing — watcher may be outdated.' }));
        return;
      }

      const fetchedCount = rawData.issues?.length ?? 0;
      const totalCount = rawData.totalCount ?? fetchedCount; // watcher writes totalCount from JIRA search response
      console.log(`[guardian] Got ${fetchedCount}/${totalCount} raw tickets — classifying with Claude...`);

      let digest;
      try {
        digest = await classifyWithClaude(rawData);
      } catch (err) {
        console.error(`[guardian] Claude classification failed: ${err.message}`);
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Claude classification failed: ${err.message}` }));
        return;
      }

      const newSignals = digest.signals ?? [];

      // Append mode: merge with existing digest when loading more (offset > 0)
      if (safeOffset > 0 && fs.existsSync(DIGEST_PATH)) {
        try {
          const existing = JSON.parse(fs.readFileSync(DIGEST_PATH, 'utf8'));
          digest.signals = dedupeAndSort([...(existing.signals ?? []), ...newSignals]);
          digest.generatedAt = existing.generatedAt; // keep original timestamp
          // totalCount comes from the latest raw tickets fetch (most accurate)
        } catch {
          digest.signals = newSignals;
        }
      }

      fs.writeFileSync(DIGEST_PATH, JSON.stringify({ ...digest, totalCount }, null, 2));
      normalizeDigestFile();
      console.log(`[guardian] Done — ${digest.signals?.length ?? 0} total signals in digest.json.`);

      const hasMore = (safeOffset + newSignals.length) < totalCount;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'done', username: cleanUsername, count: digest.signals?.length ?? 0, hasMore }));
    });
    return;
  }

  // ── GET /project-map ──────────────────────────────────────────────────────────
  if (req.method === 'GET' && req.url === '/project-map') {
    if (!fs.existsSync(PROJECT_MAP_PATH)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No project map found. Go to Settings to set a project path and scan.' }));
      return;
    }
    const content = fs.readFileSync(PROJECT_MAP_PATH, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ content }));
    return;
  }

  // ── POST /scan-project ────────────────────────────────────────────────────────
  if (req.method === 'POST' && req.url === '/scan-project') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      let projectPath;
      try { ({ projectPath } = JSON.parse(body)); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }
      if (!projectPath || typeof projectPath !== 'string') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'projectPath is required' }));
        return;
      }
      if (!fs.existsSync(projectPath)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Path does not exist: ${projectPath}` }));
        return;
      }
      try {
        const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'target', 'build', 'coverage', '.mvn', '.idea', 'assets', 'public', 'e2e']);

        // Collect features per module by reading Spring Boot controller names + Angular component/module names
        function extractFeatures(modulePath) {
          const features = new Set();

          // Spring Boot: controller class names → strip "Controller.java" suffix → feature name
          const javaBase = path.join(modulePath, 'src', 'main', 'java');
          if (fs.existsSync(javaBase)) {
            const findJava = (dir) => {
              let entries;
              try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
              for (const e of entries) {
                if (e.isDirectory()) { findJava(path.join(dir, e.name)); }
                else if (e.name.endsWith('Controller.java')) {
                  features.add(e.name.replace('Controller.java', '').replace(/([A-Z])/g, ' $1').trim());
                }
              }
            };
            findJava(javaBase);
          }

          // Angular: component folder names and .module.ts names inside src/app/modules
          const angularModules = path.join(modulePath, 'src', 'app', 'modules');
          if (fs.existsSync(angularModules)) {
            let entries;
            try { entries = fs.readdirSync(angularModules, { withFileTypes: true }); } catch { entries = []; }
            for (const e of entries) {
              if (e.isDirectory() && !SKIP_DIRS.has(e.name)) {
                features.add(e.name.replace(/-/g, ' '));
              }
            }
          }

          return [...features].slice(0, 30); // cap per sub-package to keep prompt manageable
        }

        // Collect entry-point file paths (controllers, domain services, event handlers, + app.component.ts)
        function extractEntryFiles(modulePath) {
          const files = [];

          const javaBase = path.join(modulePath, 'src', 'main', 'java');
          if (fs.existsSync(javaBase)) {
            const isEntryFile = (name) =>
              name.endsWith('Controller.java') ||
              name.endsWith('Service.java') ||
              name.endsWith('EventConsumer.java') ||
              name.endsWith('EventListener.java') ||
              name.endsWith('EventHandler.java');

            // Skip directories that only contain infrastructure stubs (gRPC client wrappers)
            const SKIP_JAVA_DIRS = new Set(['grpc', 'proto', 'generated', 'stub', 'stubs']);

            const findEntries = (dir) => {
              let entries;
              try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
              for (const e of entries) {
                if (e.isDirectory()) {
                  if (!SKIP_JAVA_DIRS.has(e.name)) findEntries(path.join(dir, e.name));
                } else if (isEntryFile(e.name)) {
                  files.push(path.join(dir, e.name));
                }
              }
            };
            findEntries(javaBase);
          }

          // Angular: app.component.ts as the UI entry point
          const appComponent = path.join(modulePath, 'src', 'app', 'app.component.ts');
          if (fs.existsSync(appComponent)) files.push(appComponent);

          return files;
        }

        // Find the modules root — could be projectPath itself or projectPath/modules
        const modulesRoot = fs.existsSync(path.join(projectPath, 'modules'))
          ? path.join(projectPath, 'modules')
          : projectPath;

        const topLevel = fs.readdirSync(modulesRoot, { withFileTypes: true })
          .filter(e => e.isDirectory() && !SKIP_DIRS.has(e.name) && !e.name.startsWith('.'))
          .map(e => e.name);

        // For each top-level module, deep-scan its sub-packages
        const moduleData = [];
        for (const mod of topLevel) {
          const modPath = path.join(modulesRoot, mod);
          const subPackages = fs.readdirSync(modPath, { withFileTypes: true })
            .filter(e => e.isDirectory() && !SKIP_DIRS.has(e.name))
            .map(e => e.name);

          const allFeatures = new Set();
          for (const sub of subPackages) {
            const subFeatures = extractFeatures(path.join(modPath, sub));
            subFeatures.forEach(f => allFeatures.add(f));
          }
          // Also scan the module root directly (flat structure)
          const rootFeatures = extractFeatures(modPath);
          rootFeatures.forEach(f => allFeatures.add(f));

          moduleData.push({ module: mod, subPackages, features: [...allFeatures].slice(0, 40) });
        }

        // Build entry-file index: module name → list of controller/component file paths
        const moduleFiles = {};
        for (const mod of topLevel) {
          const modPath = path.join(modulesRoot, mod);
          const subPackages = fs.readdirSync(modPath, { withFileTypes: true })
            .filter(e => e.isDirectory() && !SKIP_DIRS.has(e.name))
            .map(e => e.name);
          const files = [];
          for (const sub of subPackages) {
            files.push(...extractEntryFiles(path.join(modPath, sub)));
          }
          files.push(...extractEntryFiles(modPath));
          moduleFiles[mod] = [...new Set(files)].slice(0, 30);
        }
        fs.writeFileSync(PROJECT_MAP_FILES_PATH, JSON.stringify({ _projectPath: projectPath, ...moduleFiles }, null, 2));

        const projectName = path.basename(projectPath);
        const scanInput = moduleData.map(m =>
          `Module: ${m.module}\n` +
          `Sub-packages: ${m.subPackages.join(', ') || '(none)'}\n` +
          `Detected features (from controllers/components): ${m.features.join(', ') || '(none)'}`
        ).join('\n\n');

        const scanPrompt = `You are analyzing a large enterprise Spring Boot + Angular CRM platform (SAP CXM).

Each entry below represents one top-level module. You are given its sub-packages and a list of features detected from Spring Boot @RestController class names and Angular component/module names.

Your task: for each module, produce a concise feature summary that tells a developer:
1. What domain this module owns
2. Which cross-cutting features it has implemented (e.g. party processing, approval workflow, pricing, document flow, item management, responsibility, data privacy, create-with-reference, search)

This map will be used to help developers understand which modules have already solved a problem, so they can reference them when implementing the same feature in a new module.

${scanInput}

Output ONLY a markdown file in this EXACT format — no preamble, no explanation:

# Project Map: ${projectName}

| Module | Domain | Implemented Features |
|--------|--------|----------------------|
| module-name | one-word domain (e.g. Sales, Service, ML) | feature1, feature2, feature3 |

Rules:
- Keep feature names short and consistent (use the same label across modules, e.g. always "party processing" not "party determination" in one and "party handling" in another)
- Include ALL modules, even if features list is empty
- Do not invent features not evidenced by the sub-packages or detected feature names
- Max 8 features per module`;

        console.log(`[guardian] Scanning ${topLevel.length} modules from ${modulesRoot}...`);
        const message = await client.messages.create({
          model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-latest',
          max_tokens: 8192,
          messages: [{ role: 'user', content: scanPrompt }],
        });
        const mapContent = message.content[0]?.text || '';
        fs.writeFileSync(PROJECT_MAP_PATH, mapContent);
        console.log(`[guardian] project-map.md written (${topLevel.length} modules, ${mapContent.length} chars)`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'done', modules: topLevel.length }));
      } catch (err) {
        console.error('[guardian] scan-project error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // ── POST /explain-requirement ─────────────────────────────────────────────────
  if (req.method === 'POST' && req.url === '/explain-requirement') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      let signalId, title, whyFlagged, nextAction, projectMapContext;
      try {
        ({ signalId, title, whyFlagged, nextAction, projectMapContext = '' } = JSON.parse(body));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }
      try {
        // Load candidate entry files — pre-filter to modules likely relevant to this ticket
        let filesMap = null;
        let storedProjectPath = '';
        let candidateFilesContext = '';
        if (fs.existsSync(PROJECT_MAP_FILES_PATH)) {
          filesMap = JSON.parse(fs.readFileSync(PROJECT_MAP_FILES_PATH, 'utf8'));
          storedProjectPath = filesMap._projectPath || '';
        }
        if (filesMap && projectMapContext) {
          const ticketWords = (title + ' ' + (whyFlagged || '') + ' ' + (nextAction || ''))
            .split(/\s+/)
            .map(w => w.replace(/[^a-z0-9]/gi, '').toLowerCase())
            .filter(w => w.length >= 4);
          const allModules = Object.keys(filesMap).filter(k => k !== '_projectPath');
          // Keep modules whose name or files match any ticket keyword
          const relevant = allModules.filter(mod => {
            const modLower = mod.toLowerCase();
            return ticketWords.some(w => modLower.includes(w)) ||
              (filesMap[mod] || []).some(f => ticketWords.some(w => f.toLowerCase().includes(w)));
          });
          // Fallback: include all modules if none matched (small project or generic ticket)
          const candidates = relevant.length > 0 ? relevant : allModules.slice(0, 20);
          const candidateLines = candidates.flatMap(mod => (filesMap[mod] ?? []).map(f => `${mod}: ${f}`));
          if (candidateLines.length > 0) {
            candidateFilesContext = candidateLines.join('\n');
          }
        }

        const prompt = `You are a senior developer explaining a JIRA ticket to a junior colleague. Be clear and practical — no code, only high-level concepts and context.

JIRA Ticket: ${title}
Why it was flagged: ${whyFlagged}
Next action: ${nextAction}
${projectMapContext ? `\nProject module map (for context):\n${projectMapContext}` : ''}
${candidateFilesContext ? `\nEntry-point files per module (absolute paths):\n${candidateFilesContext}` : ''}

Write a 2–4 paragraph plain-English explanation covering:
1. What this ticket is about and why it matters
2. What part of the application is involved (use the module map if available)
3. What a developer needs to understand to tackle this — no code, just concepts and patterns

Then list 3–7 short concept labels (e.g. "REST API", "Angular routing", "state management", "JIRA workflow").

Also pick 5–15 short phrases or terms from your explanation text that represent important concepts, patterns, or domain terms worth highlighting for a junior developer. These MUST be verbatim substrings of the explanation text — copy them exactly as they appear.

If entry-point files are provided, return up to 2 file paths from DIFFERENT modules than the one this ticket belongs to — files where the same feature is already implemented as a reference. Only include a file if its filename directly reflects the feature being asked about. If no file in the list has a clearly matching name, return an empty array. Return only absolute paths exactly as given.

Respond with ONLY valid JSON — no markdown, no preamble:
{
  "explanation": "<2–4 paragraphs>",
  "concepts": ["concept1", "concept2"],
  "highlights": ["exact phrase from explanation", "another exact phrase"],
  "entryFiles": ["/absolute/path/to/RelevantController.java"]
}`;

        const message = await client.messages.create({
          model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-latest',
          max_tokens: 4096,
          messages: [{ role: 'user', content: prompt }],
        });
        const raw = message.content[0]?.text || '';
        const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        const firstBrace = stripped.indexOf('{');
        const lastBrace = stripped.lastIndexOf('}');
        const jsonText = firstBrace !== -1 ? stripped.slice(firstBrace, lastBrace + 1) : stripped;
        const result = JSON.parse(jsonText);

        // Strip project path prefix to show relative paths
        const prefix = storedProjectPath ? storedProjectPath.replace(/\/?$/, '/') : '';
        if (Array.isArray(result.entryFiles) && prefix) {
          result.entryFiles = result.entryFiles.map(f => f.replace(prefix, ''));
        } else if (!Array.isArray(result.entryFiles)) {
          result.entryFiles = [];
        }

        // Strict server-side check: only keep files whose basename shares a specific feature keyword
        // with the ticket title — prevents Claude returning loosely related files.
        // Excludes generic/common words (contract, order, quote, service, sales, module, impl, base, common).
        if (result.entryFiles.length > 0) {
          const GENERIC = new Set(['contract','contracts','order','orders','quote','quotes','service',
            'services','sales','module','common','base','impl','manager','handler','helper','util','rest','api']);
          const titleKeywords = title
            .split(/[\s\-_/]+/)
            .map(w => w.replace(/[^a-z0-9]/gi, '').toLowerCase())
            .filter(w => w.length >= 4 && !GENERIC.has(w));
          if (titleKeywords.length > 0) {
            result.entryFiles = result.entryFiles.filter(f => {
              const basename = path.basename(f).replace(/[^a-z0-9]/gi, '').toLowerCase();
              return titleKeywords.some(kw => basename.includes(kw));
            });
          } else {
            // All title words were generic — can't validate, return empty to be safe
            result.entryFiles = [];
          }
        }
        delete result.moduleRefs;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        console.error('[guardian] explain-requirement error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // ── GET /team-overview ────────────────────────────────────────────────────────
  if (req.method === 'GET' && req.url === '/team-overview') {
    if (!fs.existsSync(TEAM_OVERVIEW_PATH)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ rows: [], cachedAt: null }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync(TEAM_OVERVIEW_PATH, 'utf8'));
    return;
  }

  // ── POST /team-overview/refresh ───────────────────────────────────────────────
  // Streams NDJSON lines — one per member as each finishes, then a final {done:true} line.
  if (req.method === 'POST' && req.url === '/team-overview/refresh') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      let members;
      try { ({ members } = JSON.parse(body)); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }
      if (!Array.isArray(members) || members.length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'members array is required' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Transfer-Encoding': 'chunked' });

      const rows = [];
      const month = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

      for (const username of members) {
        const clean = String(username).trim();
        if (!clean || !/^[A-Za-z0-9_@.-]+$/.test(clean)) continue;

        const id = String(Date.now());
        fs.writeFileSync(REQUEST_PATH, JSON.stringify({
          id, username: clean, requestedAt: new Date().toISOString(), offset: 0, limit: 1, countOnly: true
        }, null, 2));

        const deadline = Date.now() + REQUEST_TIMEOUT_MS;
        const resp = await waitForResponse(id, deadline);

        let row;
        if (!resp || resp.status === 'error') {
          row = { username: clean, count: null, month, error: resp?.error ?? 'timeout' };
        } else {
          let count = 0;
          try {
            const raw = JSON.parse(fs.readFileSync(RAW_TICKETS_PATH, 'utf8'));
            count = raw.totalCount ?? raw.issues?.length ?? 0;
          } catch { /* leave as 0 */ }
          row = { username: clean, count, month };
        }

        rows.push(row);
        res.write(JSON.stringify({ row }) + '\n');
        console.log(`[guardian] team-overview: ${clean} → ${row.count ?? 'error'}`);
      }

      const result = { rows, cachedAt: new Date().toISOString() };
      fs.writeFileSync(TEAM_OVERVIEW_PATH, JSON.stringify(result, null, 2));
      res.write(JSON.stringify({ done: true, cachedAt: result.cachedAt }) + '\n');
      res.end();
    });
    return;
  }

  // ── GET /learning/:username ───────────────────────────────────────────────────
  const getLearningMatch = req.method === 'GET' && req.url.match(/^\/learning\/([A-Za-z0-9_@.-]+)$/);

  // ── POST /team-overview/retry/:username ───────────────────────────────────────
  const retryMatch = req.method === 'POST' && req.url.match(/^\/team-overview\/retry\/([A-Za-z0-9_@.-]+)$/);
  if (retryMatch) {
    const username = retryMatch[1];
    const month = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

    (async () => {
      const id = String(Date.now());
      fs.writeFileSync(REQUEST_PATH, JSON.stringify({
        id, username, requestedAt: new Date().toISOString(), offset: 0, limit: 1, countOnly: true, forceRefresh: true
      }, null, 2));

      const deadline = Date.now() + REQUEST_TIMEOUT_MS;
      const resp = await waitForResponse(id, deadline);

      let row;
      if (!resp || resp.status === 'error') {
        row = { username, count: null, month, error: resp?.error ?? 'timeout' };
      } else {
        let count = 0;
        try {
          const raw = JSON.parse(fs.readFileSync(RAW_TICKETS_PATH, 'utf8'));
          count = raw.totalCount ?? raw.issues?.length ?? 0;
        } catch { /* leave as 0 */ }
        row = { username, count, month };
      }

      // Update the cached file — replace this user's row
      let store = { rows: [], cachedAt: null };
      try { store = JSON.parse(fs.readFileSync(TEAM_OVERVIEW_PATH, 'utf8')); } catch { /* new */ }
      const idx = store.rows.findIndex((r) => r.username === username);
      if (idx >= 0) store.rows[idx] = row; else store.rows.push(row);
      store.cachedAt = new Date().toISOString();
      fs.writeFileSync(TEAM_OVERVIEW_PATH, JSON.stringify(store, null, 2));

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ row, cachedAt: store.cachedAt }));
    })();
    return;
  }
  if (getLearningMatch) {
    const username = getLearningMatch[1];
    let store = {};
    try { store = JSON.parse(fs.readFileSync(USER_LEARNING_PATH, 'utf8')); } catch { /* no file yet */ }
    const concepts = store[username]?.concepts ?? [];
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ concepts }));
    return;
  }

  // ── POST /learning/:username ──────────────────────────────────────────────────
  const postLearningMatch = req.method === 'POST' && req.url.match(/^\/learning\/([A-Za-z0-9_@.-]+)$/);
  if (postLearningMatch) {
    const username = postLearningMatch[1];
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      let concepts;
      try { ({ concepts } = JSON.parse(body)); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }
      let store = {};
      try { store = JSON.parse(fs.readFileSync(USER_LEARNING_PATH, 'utf8')); } catch { /* new file */ }
      store[username] = { concepts, updatedAt: new Date().toISOString() };
      fs.writeFileSync(USER_LEARNING_PATH, JSON.stringify(store, null, 2));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'saved', count: concepts.length }));
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`[guardian] Server running on http://localhost:${PORT}`);
  console.log(`[guardian] Hybrid mode: watcher fetches JIRA (MCP) → server classifies (Claude API)`);
  console.log(`[guardian] Make sure /guardian-watch is running in an interactive Claude session.`);
});
