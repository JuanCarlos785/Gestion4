import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import {
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOutline,
  personCircleOutline,
  walletOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule]
})
export class LoginPage implements OnInit {

  email = '';
  password = '';
  mostrarPassword = false;
  mensajeError = '';
  cargando = false;

  constructor(
    private router: Router,
    private supabaseService: SupabaseService
  ) {
    addIcons({
      eyeOffOutline,
      eyeOutline,
      lockClosedOutline,
      mailOutline,
      personCircleOutline,
      walletOutline
    });
  }

  ngOnInit() {
  }

  async onLogin(event: Event) {
    event.preventDefault();

    if (this.cargando) {
      return;
    }

    this.mensajeError = '';

    if (!this.esCorreoValido(this.email.trim())) {
      this.mensajeError = 'Ingresa un correo válido, por ejemplo usuario@email.com.';
      return;
    }

    if (!this.password) {
      this.mensajeError = 'Ingresa tu contraseña.';
      return;
    }

    this.cargando = true;

    const { data, error } = await this.supabaseService.login(
      this.email.trim(),
      this.password
    );

    this.cargando = false;

    if (error || !data.user) {
      if (error) {
        this.mensajeError =
          error.status === 400 || error.status === 401
            ? 'El correo o la contraseña son incorrectos.'
            : 'Hubo un problema con la conexión. Intenta de nuevo.';
      } else {
        this.mensajeError = 'No se pudo iniciar sesión.';
      }
      return;
    }

    // Se conserva el email en localStorage porque se usa en la pantalla de perfil.
    localStorage.setItem('gastoFacilCurrentUserEmail', data.user.email || this.email.trim());
    this.router.navigate(['/home']);
  }

  onRegistrarse() {
    this.router.navigate(['/registrarse']);
  }

  togglePassword() {
    this.mostrarPassword = !this.mostrarPassword;
  }

  private esCorreoValido(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

}
