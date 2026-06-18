import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DigestService } from '../../services/digest.service';
import { DeveloperMode, Severity, SignalSource } from '../../models/digest.model';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent {
  private readonly digestService = inject(DigestService);

  readonly prefs = this.digestService.preferences;
  readonly mode = computed(() => this.prefs().mode);
  readonly severityThreshold = computed(() => this.prefs().severityThreshold);
  readonly mutedSources = computed(() => this.prefs().mutedSources);

  readonly modes: DeveloperMode[] = ['junior', 'senior'];
  readonly severities: Severity[] = ['P1', 'P2', 'P3', 'P4'];
  readonly sources: SignalSource[] = ['jira', 'servicenow'];

  readonly projectPathInput = signal(this.digestService.preferences().projectPath);
  readonly teamMembersInput = signal(this.digestService.preferences().teamMembers ?? '');
  readonly membersSaved = signal(false);
  private savedTimer: ReturnType<typeof setTimeout> | null = null;
  readonly scanState = signal<'idle' | 'running' | 'done' | 'error'>('idle');
  readonly scanError = signal('');
  readonly projectMapState = this.digestService.projectMapState;
  readonly confirmingPathChange = signal(false);
  readonly pendingPath = signal('');

  setMode(mode: DeveloperMode): void {
    this.digestService.setMode(mode);
  }

  setSeverity(s: Severity): void {
    this.digestService.setSeverityThreshold(s);
  }

  toggleSource(s: SignalSource): void {
    this.digestService.toggleSourceMute(s);
  }

  isMuted(s: SignalSource): boolean {
    return this.mutedSources().includes(s);
  }

  severityHelp(s: Severity): string {
    switch (s) {
      case 'P1': return 'Show only P1 (drift, production-down).';
      case 'P2': return 'Show P1–P2 (blocked work + drift).';
      case 'P3': return 'Show P1–P3 (everything but low-noise).';
      case 'P4': return 'Show everything (default).';
    }
  }

  onProjectPathInput(event: Event): void {
    const newVal = (event.target as HTMLInputElement).value;
    const saved = this.digestService.preferences().projectPath;
    if (saved && saved !== newVal) {
      this.pendingPath.set(newVal);
      this.confirmingPathChange.set(true);
      (event.target as HTMLInputElement).value = saved;
    } else {
      this.projectPathInput.set(newVal);
      this.digestService.setProjectPath(newVal);
    }
  }

  confirmPathChange(): void {
    const p = this.pendingPath();
    this.projectPathInput.set(p);
    this.digestService.setProjectPath(p);
    this.pendingPath.set('');
    this.confirmingPathChange.set(false);
  }

  cancelPathChange(): void {
    this.pendingPath.set('');
    this.confirmingPathChange.set(false);
  }

  onTeamMembersInput(event: Event): void {
    this.teamMembersInput.set((event.target as HTMLTextAreaElement).value);
  }

  saveTeamMembers(): void {
    this.digestService.setTeamMembers(this.teamMembersInput());
    this.membersSaved.set(true);
    if (this.savedTimer) clearTimeout(this.savedTimer);
    this.savedTimer = setTimeout(() => this.membersSaved.set(false), 2500);
  }

  async scanProject(): Promise<void> {
    const p = this.projectPathInput().trim();
    if (!p) return;
    this.digestService.setProjectPath(p);
    this.scanState.set('running');
    this.scanError.set('');
    try {
      await this.digestService.scanProject(p);
      this.scanState.set('done');
      setTimeout(() => this.scanState.set('idle'), 3000);
    } catch (err: any) {
      this.scanState.set('error');
      this.scanError.set(err?.error?.error ?? err?.message ?? 'Scan failed');
    }
  }
}
