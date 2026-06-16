import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DigestService } from '../../services/digest.service';
import { ConfidenceLevel } from '../../models/digest.model';

@Component({
  selector: 'app-concepts',
  imports: [DatePipe],
  templateUrl: './concepts.component.html',
  styleUrl: './concepts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConceptsComponent {
  private readonly digestService = inject(DigestService);

  readonly concepts = this.digestService.concepts;

  readonly grouped = computed(() => {
    const all = this.concepts();
    return {
      confident: all.filter((c) => c.confidence === 'confident'),
      learning: all.filter((c) => c.confidence === 'learning'),
      new: all.filter((c) => c.confidence === 'new'),
    };
  });

  setConfidence(id: string, confidence: ConfidenceLevel): void {
    this.digestService.markConcept(id, confidence);
  }
}
