import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
  readonly draggingId = signal<string | null>(null);
  readonly dragOverCol = signal<ConfidenceLevel | null>(null);

  readonly grouped = computed(() => {
    const all = this.concepts();
    return {
      new: all.filter((c) => c.confidence === 'new'),
      learning: all.filter((c) => c.confidence === 'learning'),
      confident: all.filter((c) => c.confidence === 'confident'),
    };
  });

  readonly columns: { key: ConfidenceLevel; label: string }[] = [
    { key: 'new', label: 'New' },
    { key: 'learning', label: 'Learning' },
    { key: 'confident', label: 'Confident' },
  ];

  dragStart(id: string): void {
    this.draggingId.set(id);
  }

  dragEnd(): void {
    this.draggingId.set(null);
    this.dragOverCol.set(null);
  }

  dragOver(event: DragEvent, col: ConfidenceLevel): void {
    event.preventDefault();
    this.dragOverCol.set(col);
  }

  dragLeave(col: ConfidenceLevel): void {
    if (this.dragOverCol() === col) {
      this.dragOverCol.set(null);
    }
  }

  drop(event: DragEvent, targetConfidence: ConfidenceLevel): void {
    event.preventDefault();
    const id = this.draggingId();
    if (id) {
      this.digestService.markConcept(id, targetConfidence);
    }
    this.draggingId.set(null);
    this.dragOverCol.set(null);
  }

  isDragging(id: string): boolean {
    return this.draggingId() === id;
  }

  isOver(col: ConfidenceLevel): boolean {
    return this.dragOverCol() === col;
  }

  dateLabel(col: ConfidenceLevel): string {
    return col === 'new' ? 'First seen' : 'Last seen';
  }
}
