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
  projectPath: '/Users/I575678/IdeaProjects/cxm/modules',
  teamMembers: '',
};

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

  markConcept(id: string, confidence: ConfidenceLevel): void {
    const updated = this.concepts().map((c) =>
      c.id === id
        ? { ...c, confidence, lastSeenAt: new Date().toISOString() }
        : c
    );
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
