import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Concept,
  ConceptsStore,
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

  async loadConcepts(): Promise<void> {
    try {
      const data = await firstValueFrom(
        this.http.get<ConceptsStore>('concepts.json', { responseType: 'json' })
      );
      this.concepts.set(data.concepts);
    } catch (err) {
      console.error(err);
    }
  }

  setMode(mode: DeveloperMode): void {
    this.updatePrefs({ mode });
  }

  setJiraUsername(username: string): void {
    this.updatePrefs({ jiraUsername: username.trim() });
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

  markConcept(id: string, confidence: ConfidenceLevel): void {
    const updated = this.concepts().map((c) =>
      c.id === id
        ? { ...c, confidence, lastSeenAt: new Date().toISOString() }
        : c
    );
    this.concepts.set(updated);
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
