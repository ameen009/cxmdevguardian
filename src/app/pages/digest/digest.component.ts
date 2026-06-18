import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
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
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly signals = this.digestService.visibleSignals;
  readonly stats = this.digestService.stats;
  readonly loading = this.digestService.loading;
  readonly error = this.digestService.error;
  readonly mode = computed(() => this.digestService.preferences().mode);
  readonly hasMore = this.digestService.hasMore;
  readonly loadMoreState = this.digestService.loadMoreState;
  readonly matchedSignalIds = this.digestService.matchedSignalIds;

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

  hasModuleMatch(sigId: string): boolean {
    return this.matchedSignalIds().has(sigId);
  }

  navigateToGuide(sig: DigestSignal): void {
    this.router.navigate(['/guide'], {
      queryParams: { id: sig.id },
      state: {
        signalId: sig.id,
        title: sig.title,
        whyFlagged: sig.whyFlagged,
        nextAction: sig.nextAction,
      },
    });
  }

  trackById(_: number, sig: DigestSignal): string {
    return sig.id;
  }

  async loadMore(): Promise<void> {
    const username = this.digestService.preferences().jiraUsername;
    if (!username) return;
    const offset = this.digestService.digest()?.signals.length ?? 0;

    this.digestService.loadMoreState.set('running');
    try {
      await firstValueFrom(
        this.http.post('http://localhost:4201/fetch', { username, offset, limit: 5 }, { responseType: 'json' })
      );
      await this.digestService.loadDigest();
    } catch (err) {
      console.error('[loadMore] error:', err);
    } finally {
      this.digestService.loadMoreState.set('idle');
    }
  }
}
