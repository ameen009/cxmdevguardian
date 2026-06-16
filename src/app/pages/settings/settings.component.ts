import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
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
}
