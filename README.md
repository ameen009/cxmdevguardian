# Developer Guardian (Demo video- devguardv1.mp4)

A personal dashboard that surfaces your stale, blocked, and abandoned JIRA tickets so you can triage them at a glance. Instead of scrolling your queue every morning, you click **Fetch** and see exactly which tickets need attention and why.

Built as a learning project to explore Angular signals, Node helper servers, and the Claude Code skills system as a backend.

## What it does

For a given JIRA assignee, it pulls all open tickets and classifies each into one of:

- **actionable** — assigned to you, needs your next move
- **stale** — In Progress, but no update in 7+ days
- **abandoned** — sitting in Open / Backlog for 30+ days
- **blocked** — flagged or labeled as waiting on someone
- **drift** — (planned) JIRA still open after the linked ServiceNow incident closed

Each card shows *why it was flagged* and *what to do next*, in plain English. No code suggestions — the goal is triage, not implementation.

## Stack

- **UI**: Angular 20 (standalone components, signals)
- **Backend**: Node.js helper server (`guardian-server.js`) that bridges UI requests to the data source
- **Data**: JIRA REST API, optionally proxied through a Claude Code skill

## How it works

```
┌──────────┐   POST /fetch    ┌─────────────────────┐
│  UI (Ng) │ ───────────────▶ │  guardian-server.js │
│ port 4200│                   │      port 4201      │
└────▲─────┘                   └──────────┬──────────┘
     │                                    │
     │ reads digest.json                  │ writes digest.json
     │                                    ▼
     │                            ┌─────────────┐
     └────────────────────────────│   JIRA API  │
                                  └─────────────┘
```

The Angular app POSTs the JIRA username; the server fetches and classifies the tickets, writes the result to `public/digest.json`, then responds 200. The UI reloads `digest.json` and renders the cards.

## Setup

```bash
git clone <this-repo>
cd cxmdevguardian
npm install

cp .env.example .env
# edit .env and set JIRA_BASE_URL and JIRA_PAT
```

To get a JIRA Personal Access Token: log in to JIRA → profile menu → **Personal Access Tokens** → Create token. Paste it into `.env` as `JIRA_PAT`.

## Run

In two terminals:

```bash
# Terminal 1 — Angular dev server
npm start

# Terminal 2 — Node helper server
node guardian-server.js
```

Open `http://localhost:4200`, type your JIRA username, click **Fetch**.

## Project structure

```
src/
  app/
    app.ts, app.html, app.scss     # main shell + Fetch form
    services/digest.service.ts     # loads digest.json, exposes signals
    models/digest.model.ts         # the JSON schema the UI consumes
public/
  concepts.json                     # static "concept" library (junior mode)
  digest.json                       # generated at runtime — gitignored
guardian-server.js                  # local helper server on :4201
.env.example                        # template for your local secrets
```

## Roadmap

- Direct JIRA REST mode in `guardian-server.js` (replacing the Claude-skill bridge for full automation)
- ServiceNow integration for true *drift* detection
- Junior mode: per-card explanations of underlying concepts (workflow, API patterns)
- Per-source mute, severity threshold, and quiet-hours preferences (already wired in the model, UI pending)

## License

MIT.
