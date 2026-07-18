import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest.guard';

export const routes: Routes = [
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'gastos',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/gastos/gastos.page').then( m => m.GastosPage)
  },
  {
    path: 'escaner',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/escaner/escaner.page').then( m => m.EscanerPage)
  },
  {
    path: 'nuevo-gasto',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/nuevo-gasto/nuevo-gasto.page').then( m => m.NuevoGastoPage)
  },
  {
    path: 'confirmar-gasto',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/confirmar-gasto/confirmar-gasto.page').then( m => m.ConfirmarGastoPage)
  },
  {
    path: 'resumen',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/resumen/resumen.page').then( m => m.ResumenPage)
  },
  {
    path: 'detector-gastos-hormiga',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/detector-gastos-hormiga/detector-gastos-hormiga.page').then(m => m.DetectorGastosHormigaPage)
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.page').then( m => m.LoginPage)
  },
  {
    path: 'perfil-usuario',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/perfil-usuario/perfil-usuario.page').then( m => m.PerfilUsuarioPage)
  },
  {
    path: 'registrarse',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/registrarse/registrarse.page').then( m => m.RegistrarsePage)
  },
  {
    path: 'julian',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/julian/julian.page').then( m => m.JulianPage)
  },
];
