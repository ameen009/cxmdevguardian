import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DigestService } from './services/digest.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly digestService = inject(DigestService);
  private readonly http = inject(HttpClient);

  readonly digest = this.digestService.digest;
  readonly stats = this.digestService.stats;
  readonly mode = computed(() => this.digestService.preferences().mode);

  readonly usernameInput = signal('');
  readonly fetchState = signal<'idle' | 'running' | 'done' | 'error'>('idle');

  readonly generatedAt = computed(() => {
    const d = this.digest();
    return d ? new Date(d.generatedAt) : null;
  });

  ngOnInit(): void {
    this.digestService.loadDigest();
    this.digestService.loadConcepts();
    this.usernameInput.set(this.digestService.preferences().jiraUsername);
  }

  onUsernameInput(event: Event): void {
    this.usernameInput.set((event.target as HTMLInputElement).value);
  }

  refresh(): void {
    this.digestService.loadDigest();
  }

  async fetch(): Promise<void> {
    console.log('[fetch] clicked');
    const username = this.usernameInput().trim();
    console.log('[fetch] username:', username);
    if (!username) return;

    this.digestService.setJiraUsername(username);
    this.fetchState.set('running');
    document.body.classList.add('fetching');
    console.log('[fetch] overlay shown, sending POST...');

    try {
      const result = await firstValueFrom(
        this.http.post('http://localhost:4201/fetch', { username }, { responseType: 'json' })
      );
      console.log('[fetch] POST resolved:', result);
      await this.digestService.loadDigest();
      this.fetchState.set('idle');
      document.body.classList.remove('fetching');
    } catch (err) {
      console.error('[fetch] error:', err);
      this.fetchState.set('error');
      document.body.classList.remove('fetching');
      setTimeout(() => this.fetchState.set('idle'), 4000);
    }
  }
}