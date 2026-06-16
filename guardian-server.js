#!/usr/bin/env node
// Local helper server — receives Fetch requests from the Angular UI and
// hands them off to an interactive Claude session running /guardian-watch
// via a request/response file bridge. The bridge is needed because
// `claude -p` subprocesses don't inherit OAuth-backed MCP connections —
// only the interactive session does.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 4201;
const ROOT = __dirname;
const PREFS_PATH = path.join(ROOT, '.guardian-prefs.json');
const REQUEST_PATH = path.join(ROOT, '.guardian-request.json');
const RESPONSE_PATH = path.join(ROOT, '.guardian-response.json');
const DIGEST_PATH = path.join(ROOT, 'public', 'digest.json');

// Read JIRA host from env so the codebase isn't tied to one company's instance.
// Used as a fallback when normalizing externalUrl on signals that don't carry it.
const JIRA_BASE_URL = (process.env.JIRA_BASE_URL || '').replace(/\/$/, '');
if (!JIRA_BASE_URL) {
  console.warn(
    '[guardian] JIRA_BASE_URL is not set. Copy .env.example to .env and set it. ' +
      'Signals without an externalUrl will be missing browse links.'
  );
}

const POLL_INTERVAL_MS = 500;
const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

// The watcher skill drifts off-contract — normalize whatever shape it writes
// into the schema the Angular model actually expects.
const SEVERITY_MAP = {
  critical: 'P1',
  high: 'P2',
  medium: 'P3',
  low: 'P4',
  p1: 'P1',
  p2: 'P2',
  p3: 'P3',
  p4: 'P4',
};
const VALID_CATEGORIES = ['actionable', 'blocked', 'stale', 'drift', 'abandoned'];

function normalizeDigestFile() {
  let raw;
  try {
    raw = fs.readFileSync(DIGEST_PATH, 'utf8');
  } catch (err) {
    console.warn(`[guardian] Could not read digest.json to normalize: ${err.message}`);
    return;
  }

  let doc;
  try {
    doc = JSON.parse(raw);
  } catch (err) {
    console.warn(`[guardian] digest.json is not valid JSON: ${err.message}`);
    return;
  }

  const signalsIn = Array.isArray(doc.signals) ? doc.signals : [];
  const signalsOut = signalsIn.map((s, idx) => {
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
      externalUrl:
        s.externalUrl ||
        (externalId && JIRA_BASE_URL ? `${JIRA_BASE_URL}/browse/${externalId}` : ''),
      whyFlagged: s.whyFlagged || s.reason || '',
      nextAction: s.nextAction || 'Review and update the ticket.',
      ...(s.juniorContext ? { juniorContext: s.juniorContext } : {}),
      ...(Array.isArray(s.concepts) ? { concepts: s.concepts } : {}),
      lastUpdated: s.lastUpdated || '',
    };
  });

  const cleanDoc = {
    generatedAt: doc.generatedAt || new Date().toISOString(),
    user: doc.user || 'You',
    requestedUser: doc.requestedUser || '',
    signals: signalsOut,
  };

  fs.writeFileSync(DIGEST_PATH, JSON.stringify(cleanDoc, null, 2));
  console.log(`[guardian] Normalized digest.json — ${signalsOut.length} signals.`);
}

function readResponseId() {
  try {
    const raw = fs.readFileSync(RESPONSE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function waitForResponse(requestId, deadline) {
  return new Promise((resolve) => {
    const tick = () => {
      const resp = readResponseId();
      if (resp && String(resp.id) === String(requestId)) {
        resolve(resp);
        return;
      }
      if (Date.now() >= deadline) {
        resolve(null);
        return;
      }
      setTimeout(tick, POLL_INTERVAL_MS);
    };
    tick();
  });
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/fetch') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      let username;
      try {
        ({ username } = JSON.parse(body));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
        return;
      }

      if (!username || typeof username !== 'string' || !/^[A-Za-z0-9_-]+$/.test(username)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid username' }));
        return;
      }

      const cleanUsername = username.trim();
      const id = String(Date.now());
      const requestedAt = new Date().toISOString();

      // Save prefs (kept for compatibility with the digest skill).
      fs.writeFileSync(PREFS_PATH, JSON.stringify({ jiraUsername: cleanUsername }, null, 2));

      // Write the request file the watcher reads.
      fs.writeFileSync(
        REQUEST_PATH,
        JSON.stringify({ id, username: cleanUsername, requestedAt }, null, 2)
      );
      console.log(`[guardian] Request ${id} for ${cleanUsername} — waiting for watcher...`);

      const deadline = Date.now() + REQUEST_TIMEOUT_MS;
      const resp = await waitForResponse(id, deadline);

      if (!resp) {
        console.error(`[guardian] Request ${id} timed out after ${REQUEST_TIMEOUT_MS}ms`);
        res.writeHead(504, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error:
              'Timed out waiting for the Guardian watcher. Make sure /guardian-watch is running in an interactive Claude session.',
          })
        );
        return;
      }

      if (resp.status === 'error') {
        console.error(`[guardian] Request ${id} failed: ${resp.error}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: resp.error || 'Digest generation failed' }));
        return;
      }

      console.log(`[guardian] Request ${id} done.`);
      normalizeDigestFile();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'done', username: cleanUsername, id }));
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`[guardian] Server running on http://localhost:${PORT}`);
  console.log(`[guardian] POST /fetch { username } — request bridges to /guardian-watch`);
  console.log(`[guardian] Make sure an interactive Claude session is running /guardian-watch.`);
});
