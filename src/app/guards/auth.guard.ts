import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

export const authGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const supabaseService = inject(SupabaseService);

  if (supabaseService.estaAutenticado()) {
    return true;
  }

  const user = await supabaseService.obtenerUsuarioActual();
  return user ? true : router.createUrlTree(['/login']);
};
