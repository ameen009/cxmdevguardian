import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DigestService } from '../../services/digest.service';

@Component({
  selector: 'app-home',
  imports: [DatePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly digestService = inject(DigestService);

  readonly overview = this.digestService.teamOverview;
  readonly refreshState = this.digestService.teamRefreshState;
  readonly errorMsg = this.digestService.teamRefreshError;

  readonly teamMembers = computed(() =>
    (this.digestService.preferences().teamMembers ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  refresh(): void {
    this.digestService.refreshTeamOverview();
  }

  retryUser(username: string): void {
    this.digestService.retryTeamMember(username);
  }
}
