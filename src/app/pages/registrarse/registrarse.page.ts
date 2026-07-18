import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import {
  arrowBackOutline,
  callOutline,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
  walletOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-registrarse',
  templateUrl: './registrarse.page.html',
  styleUrls: ['./registrarse.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule]
})
export class RegistrarsePage implements OnInit {

  nombre = '';
  correo = '';
  telefono = '';
  password = '';
  confirmarPassword = '';
  mostrarPassword = false;
  mostrarConfirmacion = false;
  cargando = false;
  mensajeError = '';
  mensajeExito = '';

  constructor(
    private router: Router,
    private supabaseService: SupabaseService
  ) {
    addIcons({
      arrowBackOutline,
      callOutline,
      eyeOffOutline,
      eyeOutline,
      lockClosedOutline,
      mailOutline,
      personOutline,
      walletOutline
    });
  }

  ngOnInit() {}

  async onRegistrar(event: Event) {
    event.preventDefault();

    if (this.cargando) {
      return;
    }

    this.mensajeError = '';
    this.mensajeExito = '';

    if (!this.nombre.trim() || !this.correo.trim() || !this.password) {
      this.mensajeError = 'Completa nombre, correo y contraseña.';
      return;
    }

    if (!this.esCorreoValido(this.correo.trim())) {
      this.mensajeError = 'Ingresa un correo valido, por ejemplo usuario@email.com.';
      return;
    }

    if (this.password.length < 6) {
      this.mensajeError = 'La contraseña debe tener al menos 6 caracteres.';
      return;
    }

    if (this.password !== this.confirmarPassword) {
      this.mensajeError = 'Las contraseñas no coinciden.';
      return;
    }

    try {
      this.cargando = true;

      const { data, error } = await this.supabaseService.register(
        this.nombre.trim(),
        this.correo.trim(),
        this.password,
        this.telefono.trim()
      );

      if (error || !data.user) {
        this.mensajeError = error?.message || 'No se pudo crear la cuenta.';
        return;
      }

      const correoRegistrado = data.user.email || this.correo.trim();
      localStorage.setItem('gastoFacilCurrentUserEmail', correoRegistrado);

      if (data.session) {
        this.router.navigate(['/home']);
        return;
      }

      this.mensajeExito = 'Cuenta creada. Revisa tu correo para confirmar tu registro.';
    } catch (error: any) {
      this.mensajeError = error?.message || 'No se pudo crear la cuenta.';
    } finally {
      this.cargando = false;
    }
  }

  togglePassword() {
    this.mostrarPassword = !this.mostrarPassword;
  }

  toggleConfirmacion() {
    this.mostrarConfirmacion = !this.mostrarConfirmacion;
  }

  irALogin() {
    this.router.navigate(['/login']);
  }

  private esCorreoValido(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}
