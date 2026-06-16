import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'digest' },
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
  { path: '**', redirectTo: 'digest' },
];
