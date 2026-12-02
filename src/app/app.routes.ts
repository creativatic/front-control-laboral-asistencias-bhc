import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home-portal/home-portal.component').then(m => m.HomePortalComponent),
    title: 'Inicio | SisControl BHC'
  },
  {
    path: 'personal',
    loadComponent: () => import('./pages/bus-attendance/bus-attendance.component').then(m => m.BusAttendanceComponent),
    title: 'Registro Personal | SisControl BHC'
  },
  {
    path: 'eventos',
    loadComponent: () => import('./pages/eventos-entry/eventos-entry.component').then(m => m.EventosEntryComponent),
    title: 'Registro de Eventos | SisControl BHC'
  },
  {
    path: 'op/:token',
    loadComponent: () => import('./pages/magic-portal/magic-portal.component').then(m => m.MagicPortalComponent),
    title: 'Control Operativo | SisControl BHC'
  },
  {
    path: 'operativo',
    loadComponent: () => import('./pages/magic-portal/magic-portal.component').then(m => m.MagicPortalComponent),
    title: 'Control Operativo | SisControl BHC'
  },
  {
    path: '**',
    redirectTo: ''
  }
];
