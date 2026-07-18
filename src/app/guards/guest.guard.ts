import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const supabaseService = inject(SupabaseService);

  if (supabaseService.estaAutenticado()) {
    return router.createUrlTree(['/home']);
  }

  const user = await supabaseService.obtenerUsuarioActual();
  return user ? router.createUrlTree(['/home']) : true;
};
