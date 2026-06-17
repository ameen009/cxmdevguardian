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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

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

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`[guardian] Server running on http://localhost:${PORT}`);
  console.log(`[guardian] Hybrid mode: watcher fetches JIRA (MCP) → server classifies (Claude API)`);
  console.log(`[guardian] Make sure /guardian-watch is running in an interactive Claude session.`);
});
