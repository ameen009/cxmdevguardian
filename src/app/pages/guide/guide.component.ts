import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { DigestService } from '../../services/digest.service';

interface GuideContext {
  signalId: string;
  title: string;
  whyFlagged: string;
  nextAction: string;
}

@Component({
  selector: 'app-guide',
  templateUrl: './guide.component.html',
  styleUrl: './guide.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly digestService = inject(DigestService);

  readonly loadState = signal<'loading' | 'done' | 'error'>('loading');
  readonly explanation = signal('');
  readonly concepts = signal<string[]>([]);
  readonly highlights = signal<string[]>([]);
  readonly entryFiles = signal<string[]>([]);
  readonly selectedConcepts = signal<Set<string>>(new Set());
  readonly errorMsg = signal('');
  readonly title = signal('');

  readonly highlightedExplanation = computed<SafeHtml>(() => {
    const text = this.explanation();
    if (!text) return '';
    const phrases = this.highlights();
    if (!phrases.length) return this.sanitizer.bypassSecurityTrustHtml(
      text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    );
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const sorted = [...phrases].filter(Boolean).sort((a, b) => b.length - a.length);
    const pattern = sorted.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const highlighted = escaped.replace(
      new RegExp(`(${pattern})`, 'gi'),
      '<span class="kw">$1</span>'
    );
    return this.sanitizer.bypassSecurityTrustHtml(highlighted);
  });

  private context: GuideContext | null = null;

  ngOnInit(): void {
    const state = history.state as GuideContext;
    if (state?.signalId) {
      this.context = state;
      this.title.set(state.title);
      this.loadExplanation(state);
      return;
    }

    const id = this.route.snapshot.queryParamMap.get('id');
    if (id) {
      const sig = this.digestService.visibleSignals().find((s) => s.id === id);
      if (sig) {
        const ctx: GuideContext = {
          signalId: sig.id,
          title: sig.title,
          whyFlagged: sig.whyFlagged,
          nextAction: sig.nextAction,
        };
        this.context = ctx;
        this.title.set(sig.title);
        this.loadExplanation(ctx);
        return;
      }
    }

    this.router.navigate(['/digest']);
  }

  private async loadExplanation(ctx: GuideContext): Promise<void> {
    const projectMapContext = this.digestService.projectMap() ?? '';
    try {
      const result = await firstValueFrom(
        this.http.post<{ explanation: string; concepts: string[]; highlights: string[]; entryFiles?: string[] }>(
          'http://localhost:4201/explain-requirement',
          {
            signalId: ctx.signalId,
            title: ctx.title,
            whyFlagged: ctx.whyFlagged,
            nextAction: ctx.nextAction,
            projectMapContext,
          }
        )
      );
      this.explanation.set(result.explanation);
      this.concepts.set(result.concepts);
      this.highlights.set(result.highlights ?? []);
      this.entryFiles.set(result.entryFiles ?? []);
      this.loadState.set('done');
    } catch (err: any) {
      this.errorMsg.set(err?.error?.error ?? err?.message ?? 'Failed to load explanation');
      this.loadState.set('error');
    }
  }

  toggleConcept(name: string): void {
    const next = new Set(this.selectedConcepts());
    if (next.has(name)) {
      next.delete(name);
    } else {
      next.add(name);
    }
    this.selectedConcepts.set(next);
  }

  isSelected(name: string): boolean {
    return this.selectedConcepts().has(name);
  }

  done(): void {
    const selected = [...this.selectedConcepts()];
    if (selected.length > 0 && this.context) {
      this.digestService.addConceptsFromGuide(selected, this.context.signalId);
    }
    this.router.navigate(['/concepts']);
  }

  goBack(): void {
    this.router.navigate(['/digest']);
  }
}
