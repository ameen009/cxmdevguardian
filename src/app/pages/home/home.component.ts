import { ChangeDetectionStrategy, Component, inject, signal, computed, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DigestService } from '../../services/digest.service';

interface TeamRow {
  username: string;
  count: number | null;
  month: string;
  error?: string;
  pending?: boolean;
}

interface TeamOverview {
  rows: TeamRow[];
  cachedAt: string | null;
}

@Component({
  selector: 'app-home',
  imports: [DatePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit {
  private readonly digestService = inject(DigestService);

  readonly overview = signal<TeamOverview>({ rows: [], cachedAt: null });
  readonly refreshState = signal<'idle' | 'running' | 'error'>('idle');
  readonly errorMsg = signal('');

  readonly teamMembers = computed(() =>
    (this.digestService.preferences().teamMembers ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  ngOnInit(): void {
    this.loadCache();
  }

  private async loadCache(): Promise<void> {
    try {
      const res = await fetch('http://localhost:4201/team-overview');
      const data: TeamOverview = await res.json();
      this.overview.set(data);
    } catch { /* no cache yet */ }
  }

  async refresh(): Promise<void> {
    const members = this.teamMembers();
    if (members.length === 0) return;

    this.refreshState.set('running');
    this.errorMsg.set('');

    // Seed table with pending rows so user sees progress immediately
    this.overview.set({
      rows: members.map((u) => ({ username: u, count: null, month: '', pending: true })),
      cachedAt: this.overview().cachedAt,
    });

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
            // Replace the pending row for this username with the real result
            this.overview.update((ov) => ({
              ...ov,
              rows: ov.rows.map((r) =>
                r.username === msg.row.username ? { ...msg.row, pending: false } : r
              ),
            }));
          }
          if (msg.done) {
            this.overview.update((ov) => ({ ...ov, cachedAt: msg.cachedAt }));
          }
        }
      }

      this.refreshState.set('idle');
    } catch (err: any) {
      this.errorMsg.set(err?.message ?? 'Refresh failed');
      this.refreshState.set('error');
      setTimeout(() => this.refreshState.set('idle'), 4000);
    }
  }
}
