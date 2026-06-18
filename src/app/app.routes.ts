import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  {
    path: 'home',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'digest',
    loadComponent: () =>
      import('./pages/digest/digest.component').then((m) => m.DigestComponent),
  },
  {
    path: 'concepts',
    loadComponent: () =>
      import('./pages/concepts/concepts.component').then((m) => m.ConceptsComponent),
  },
  {
    path: 'settings',
    loadComponent: () =>
      import('./pages/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: 'guide',
    loadComponent: () =>
      import('./pages/guide/guide.component').then((m) => m.GuideComponent),
  },
  { path: '**', redirectTo: 'home' },
];
