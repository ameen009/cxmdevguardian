import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DigestService } from '../../services/digest.service';
import { DigestSignal } from '../../models/digest.model';

@Component({
  selector: 'app-digest',
  imports: [DatePipe],
  templateUrl: './digest.component.html',
  styleUrl: './digest.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DigestComponent {
  private readonly digestService = inject(DigestService);

  readonly signals = this.digestService.visibleSignals;
  readonly stats = this.digestService.stats;
  readonly loading = this.digestService.loading;
  readonly error = this.digestService.error;
  readonly mode = computed(() => this.digestService.preferences().mode);

  private readonly expandedIds = signal<Set<string>>(new Set());

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  toggleExpanded(id: string): void {
    const next = new Set(this.expandedIds());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.expandedIds.set(next);
  }

  trackById(_: number, sig: DigestSignal): string {
    return sig.id;
  }
}
