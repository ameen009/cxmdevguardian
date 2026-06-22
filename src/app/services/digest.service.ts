import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Concept,
  ConfidenceLevel,
  DeveloperMode,
  Digest,
  DigestSignal,
  Preferences,
  Severity,
} from '../models/digest.model';

const SEVERITY_RANK: Record<Severity, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };
const PREFS_STORAGE_KEY = 'guardian.prefs';

const DEFAULT_PREFS: Preferences = {
  mode: 'senior',
  digestFrequency: 'daily',
  severityThreshold: 'P4',
  quietHours: null,
  mutedSources: [],
  jiraUsername: '',
  projectPath: '/Users/I575678/IdeaProjects/cxm',
  teamMembers: '',
};

export interface TeamRow {
  username: string;
  count: number | null;
  month: string;
  error?: string;
  pending?: boolean;
  retrying?: boolean;
}

export interface TeamOverview {
  rows: TeamRow[];
  cachedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class DigestService {
  private readonly http = inject(HttpClient);

  readonly digest = signal<Digest | null>(null);
  readonly concepts = signal<Concept[]>([]);
  readonly preferences = signal<Preferences>(this.loadPrefs());
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly loadMoreState = signal<'idle' | 'running'>('idle');
  readonly projectMap = signal<string | null>(null);
  readonly projectMapState = signal<'idle' | 'loading' | 'loaded' | 'unavailable'>('idle');

  readonly teamOverview = signal<TeamOverview>({ rows: [], cachedAt: null });
  readonly teamRefreshState = signal<'idle' | 'running' | 'error'>('idle');
  readonly teamRefreshError = signal('');

  readonly matchedSignalIds = computed<Set<string>>(() => {
    const map = this.projectMap();
    if (!map) return new Set<string>();
    const mapLower = map.toLowerCase();
    const result = new Set<string>();
    for (const sig of this.visibleSignals()) {
      const words = (sig.title + ' ' + sig.externalId)
        .split(/\s+/)
        .map((w) => w.replace(/[^a-z0-9]/gi, '').toLowerCase())
        .filter((w) => w.length >= 4);
      if (words.some((w) => mapLower.includes(w))) {
        result.add(sig.id);
      }
    }
    return result;
  });

  readonly hasMore = computed(() => {
    const d = this.digest();
    if (!d || !d.totalCount) return false;
    return d.signals.length < d.totalCount;
  });

  readonly visibleSignals = computed<DigestSignal[]>(() => {
    const d = this.digest();
    if (!d) return [];
    const prefs = this.preferences();
    const threshold = SEVERITY_RANK[prefs.severityThreshold];
    return d.signals
      .filter((s) => !prefs.mutedSources.includes(s.source))
      .filter((s) => SEVERITY_RANK[s.severity] <= threshold)
      .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  });

  readonly stats = computed(() => {
    const sigs = this.visibleSignals();
    return {
      total: sigs.length,
      blocked: sigs.filter((s) => s.category === 'blocked').length,
      stale: sigs.filter((s) => s.category === 'stale').length,
      drift: sigs.filter((s) => s.category === 'drift').length,
      actionable: sigs.filter((s) => s.category === 'actionable').length,
    };
  });

  async loadDigest(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const data = await firstValueFrom(
        this.http.get<Digest>(`digest.json?t=${Date.now()}`, {
          responseType: 'json',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        })
      );
      this.digest.set(null);
      this.digest.set(data);
    } catch (err) {
      this.error.set('No digest yet. Enter your JIRA username and click Fetch.');
      console.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  async loadUserLearning(username: string): Promise<void> {
    if (!username) {
      this.concepts.set([]);
      return;
    }
    try {
      const data = await firstValueFrom(
        this.http.get<{ concepts: Concept[] }>(`http://localhost:4201/learning/${encodeURIComponent(username)}`)
      );
      this.concepts.set(data.concepts ?? []);
    } catch {
      this.concepts.set([]);
    }
  }

  private async saveUserLearning(concepts: Concept[]): Promise<void> {
    const username = this.preferences().jiraUsername;
    if (!username) return;
    try {
      await firstValueFrom(
        this.http.post(`http://localhost:4201/learning/${encodeURIComponent(username)}`, {
          concepts,
        })
      );
    } catch {
      // non-fatal — concepts still in memory
    }
  }

  setMode(mode: DeveloperMode): void {
    this.updatePrefs({ mode });
  }

  setJiraUsername(username: string): void {
    const trimmed = username.trim();
    const prev = this.preferences().jiraUsername;
    if (trimmed === prev) return;
    // Save current user's concepts before switching
    if (prev) {
      this.saveUserLearning(this.concepts());
    }
    this.updatePrefs({ jiraUsername: trimmed });
    this.loadUserLearning(trimmed);
  }

  setSeverityThreshold(threshold: Severity): void {
    this.updatePrefs({ severityThreshold: threshold });
  }

  toggleSourceMute(source: 'jira' | 'servicenow'): void {
    const muted = this.preferences().mutedSources;
    const next = muted.includes(source)
      ? muted.filter((s) => s !== source)
      : [...muted, source];
    this.updatePrefs({ mutedSources: next });
  }

  setProjectPath(path: string): void {
    this.updatePrefs({ projectPath: path.trim() });
  }

  setTeamMembers(members: string): void {
    this.updatePrefs({ teamMembers: members });
  }

  async loadProjectMap(): Promise<void> {
    this.projectMapState.set('loading');
    try {
      const data = await firstValueFrom(
        this.http.get<{ content: string }>('http://localhost:4201/project-map')
      );
      this.projectMap.set(data.content);
      this.projectMapState.set('loaded');
    } catch {
      this.projectMap.set(null);
      this.projectMapState.set('unavailable');
    }
  }

  async scanProject(projectPath: string): Promise<void> {
    await firstValueFrom(
      this.http.post('http://localhost:4201/scan-project', { projectPath })
    );
    await this.loadProjectMap();
  }

  async loadTeamOverview(): Promise<void> {
    try {
      const res = await fetch('http://localhost:4201/team-overview');
      const data: TeamOverview = await res.json();
      this.teamOverview.set(data);
    } catch { /* no cache yet */ }
  }

  async refreshTeamOverview(): Promise<void> {
    const members = (this.preferences().teamMembers ?? '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    if (members.length === 0) return;

    this.teamRefreshState.set('running');
    this.teamRefreshError.set('');
    this.teamOverview.update((ov) => ({
      rows: members.map((u) => ({ username: u, count: null, month: '', pending: true })),
      cachedAt: ov.cachedAt,
    }));

    try {
      const res = await fetch('http://localhost:4201/team-overview/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ members }),
      });
      if (!res.ok || !res.body) throw new Error(`Server error ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const msg = JSON.parse(line);
          if (msg.row) {
            this.teamOverview.update((ov) => ({
              ...ov,
              rows: ov.rows.map((r) =>
                r.username === msg.row.username ? { ...msg.row, pending: false } : r
              ),
            }));
          }
          if (msg.done) {
            this.teamOverview.update((ov) => ({ ...ov, cachedAt: msg.cachedAt }));
          }
        }
      }
      this.teamRefreshState.set('idle');
    } catch (err: any) {
      this.teamRefreshError.set(err?.message ?? 'Refresh failed');
      this.teamRefreshState.set('error');
      setTimeout(() => this.teamRefreshState.set('idle'), 4000);
    }
  }

  async retryTeamMember(username: string): Promise<void> {
    this.teamOverview.update((ov) => ({
      ...ov,
      rows: ov.rows.map((r) => r.username === username ? { ...r, retrying: true, error: undefined } : r),
    }));
    try {
      const res = await fetch(`http://localhost:4201/team-overview/retry/${encodeURIComponent(username)}`, { method: 'POST' });
      const data: { row: TeamRow; cachedAt: string } = await res.json();
      this.teamOverview.update((ov) => ({
        cachedAt: data.cachedAt,
        rows: ov.rows.map((r) => r.username === username ? { ...data.row, retrying: false } : r),
      }));
    } catch {
      this.teamOverview.update((ov) => ({
        ...ov,
        rows: ov.rows.map((r) => r.username === username ? { ...r, retrying: false, error: 'timeout' } : r),
      }));
    }
  }

  addConceptsFromGuide(names: string[], signalId: string): void {
    const existing = this.concepts();
    const existingNames = new Set(existing.map((c) => c.name.toLowerCase()));
    const newConcepts: Concept[] = names
      .filter((n) => !existingNames.has(n.toLowerCase()))
      .map((n) => ({
        id: `concept-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: n,
        oneLiner: '',
        confidence: 'new' as ConfidenceLevel,
        lastSeenAt: new Date().toISOString(),
        relatedSignalIds: [signalId],
      }));
    if (newConcepts.length > 0) {
      const merged = [...existing, ...newConcepts];
      this.concepts.set(merged);
      this.saveUserLearning(merged);
    }
  }

  addConceptManually(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = this.concepts();
    if (existing.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    const concept: Concept = {
      id: `concept-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: trimmed,
      oneLiner: '',
      confidence: 'new',
      lastSeenAt: new Date().toISOString(),
      relatedSignalIds: [],
    };
    const merged = [...existing, concept];
    this.concepts.set(merged);
    this.saveUserLearning(merged);
  }

  markConcept(id: string, confidence: ConfidenceLevel): void {
    const updated = this.concepts().map((c) =>
      c.id === id
        ? { ...c, confidence, lastSeenAt: new Date().toISOString() }
        : c
    );
    this.concepts.set(updated);
    this.saveUserLearning(updated);
  }

  removeConcept(id: string): void {
    const updated = this.concepts().filter((c) => c.id !== id);
    this.concepts.set(updated);
    this.saveUserLearning(updated);
  }

  private updatePrefs(patch: Partial<Preferences>): void {
    const next = { ...this.preferences(), ...patch };
    this.preferences.set(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // localStorage may be unavailable; non-fatal
    }
  }

  private loadPrefs(): Preferences {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      // fall through
    }
    return DEFAULT_PREFS;
  }
}
