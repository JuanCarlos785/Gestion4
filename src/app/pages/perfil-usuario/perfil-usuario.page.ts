import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import { HeaderComponent } from '../../components/header/header.component';
import {
  barChartOutline,
  cameraOutline,
  chevronForwardOutline,
  homeOutline,
  keyOutline,
  logOutOutline,
  optionsOutline,
  personCircleOutline,
  pencilOutline,
  scanCircleOutline,
  walletOutline
} from 'ionicons/icons';

interface PerfilUsuario {
  nombre: string;
  correo: string;
  avatar: string;
}

@Component({
  selector: 'app-perfil-usuario',
  templateUrl: './perfil-usuario.page.html',
  styleUrls: ['./perfil-usuario.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, FormsModule, HeaderComponent]
})
export class PerfilUsuarioPage implements OnInit {

  perfil: PerfilUsuario = {
    nombre: 'Usuario',
    correo: 'usuario@gastofacil.app',
    avatar: ''
  };

  totalGastado = 0;
  gastosDelMes = 0;
  categoriaMasUsada = '-';

  constructor(
    private router: Router,
    private supabaseService: SupabaseService,
    private alertController: AlertController
  ) {
    addIcons({
      barChartOutline,
      cameraOutline,
      chevronForwardOutline,
      homeOutline,
      keyOutline,
      logOutOutline,
      optionsOutline,
      personCircleOutline,
      pencilOutline,
      scanCircleOutline,
      walletOutline
    });
  }

  async ngOnInit() {
    await this.cargarPerfil();
    await this.cargarResumenFinanciero();
  }

  async ionViewWillEnter() {
    await this.cargarPerfil();
    await this.cargarResumenFinanciero();
  }

  async cargarPerfil() {
    const user = await this.supabaseService.obtenerUsuarioActual();
    const correoAuth = user?.email || localStorage.getItem('gastoFacilCurrentUserEmail') || this.perfil.correo;

    this.perfil = {
      nombre: user?.user_metadata?.['nombre'] || this.obtenerNombreDesdeCorreo(correoAuth),
      correo: correoAuth,
      avatar: user?.user_metadata?.['avatar_url'] || ''
    };
  }

  async cargarResumenFinanciero() {
    const { data, error } = await this.supabaseService.obtenerResumenFinanciero();

    if (!error && data && Array.isArray(data) && data.length > 0) {
      const resumen = data[0] as {
        total_gastado?: number;
        gastos_mes?: number;
        categoria_mas_usada?: string;
      };

      this.totalGastado = Number(resumen.total_gastado ?? 0);
      this.gastosDelMes = Number(resumen.gastos_mes ?? 0);
      this.categoriaMasUsada = resumen.categoria_mas_usada || '-';
      return;
    }

    console.warn('Falling back to client-side resumen after RPC failure', error);

    const { data: gastos, error: gastosError } = await this.supabaseService.obtenerGastos();

    if (gastosError || !gastos) {
      console.log(gastosError);
      return;
    }

    const hoy = new Date();
    const mesActual = hoy.getMonth();
    const anioActual = hoy.getFullYear();
    const totalesPorCategoria: Record<string, number> = {};

    this.totalGastado = gastos.reduce(
      (total: number, gasto: any) => total + Number(gasto.monto || 0),
      0
    );

    this.gastosDelMes = gastos
      .filter((gasto: any) => {
        const fecha = this.obtenerFechaLocal(gasto.fecha);
        return (
          fecha.getMonth() === mesActual &&
          fecha.getFullYear() === anioActual
        );
      })
      .reduce(
        (total: number, gasto: any) => total + Number(gasto.monto || 0),
        0
      );

    gastos.forEach((gasto: any) => {
      const categoria = gasto.categoria || 'otros';
      totalesPorCategoria[categoria] =
        (totalesPorCategoria[categoria] || 0) + Number(gasto.monto || 0);
    });

    this.categoriaMasUsada = Object.entries(totalesPorCategoria)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
  }

  async onSeleccionarAvatar(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];

    if (!archivo) {
      return;
    }

    const { data, error } = await this.supabaseService.subirAvatar(archivo);

    if (error || !data?.publicUrl) {
      console.error('Error al subir avatar:', error);
      return;
    }

    const avatarUrl = data.publicUrl;
    const { error: updateError } = await this.supabaseService.actualizarPerfil({ avatar_url: avatarUrl });

    if (updateError) {
      console.error('Error al actualizar perfil:', updateError);
      return;
    }

    this.perfil.avatar = avatarUrl;
  }

  async editarPerfil() {
    const alert = await this.alertController.create({
      header: 'Editar perfil',
      inputs: [
        {
          name: 'nombre',
          type: 'text',
          placeholder: 'Nombre',
          value: this.perfil.nombre
        }
      ],
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Guardar',
          handler: async (values) => {
            const nombre = String(values.nombre || '').trim();
            if (!nombre) {
              return false;
            }

            const { error } = await this.supabaseService.actualizarPerfil({ nombre });

            if (error) {
              console.error('Error al actualizar nombre de perfil:', error);
              return false;
            }

            this.perfil.nombre = nombre;
            return true;
          }
        }
      ]
    });

    await alert.present();
  }

  async cambiarPassword() {
    const alert = await this.alertController.create({
      header: 'Cambio de contraseña',
      message: 'Funcionalidad disponible en una versión futura. Actualmente esta opción no está conectada.',
      buttons: ['Aceptar']
    });

    await alert.present();
  }

  async abrirPreferencias() {
    const alert = await this.alertController.create({
      header: 'Preferencias',
      message: 'Aún no hay preferencias configuradas. Vuelve pronto para ajustar tu experiencia.',
      buttons: ['Aceptar']
    });

    await alert.present();
  }

  async cerrarSesion() {
    await this.supabaseService.logout();
    localStorage.removeItem('gastoFacilCurrentUserEmail');
    this.router.navigate(['/login']);
  }

  onNavInicio() {
    this.router.navigate(['/home']);
  }

  onNavGastos() {
    this.router.navigate(['/gastos']);
  }

  onNavEscanear() {
    this.router.navigate(['/escaner']);
  }

  onNavResumen() {
    this.router.navigate(['/resumen']);
  }

  private obtenerNombreDesdeCorreo(correo: string) {
    const nombre = correo.split('@')[0] || 'Usuario';
    return nombre
      .split(/[._-]/)
      .filter(Boolean)
      .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
      .join(' ') || 'Usuario';
  }

  private obtenerFechaLocal(fecha: string): Date {
    if (!fecha) {
      return new Date(Number.NaN);
    }

    const partesFecha = fecha.split('-').map(Number);

    return partesFecha.length === 3
      ? new Date(partesFecha[0], partesFecha[1] - 1, partesFecha[2])
      : new Date(fecha);
  }
}
