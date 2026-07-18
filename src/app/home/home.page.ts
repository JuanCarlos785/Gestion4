import { Component, OnInit } from '@angular/core';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';
import { FormsModule } from '@angular/forms';
import { addIcons } from 'ionicons';
import { AlertController } from '@ionic/angular';
import { HeaderComponent } from '../components/header/header.component';

import {
  personCircle,
  notificationsOutline,
  trendingUpOutline,
  arrowUpOutline,
  calendarOutline,
  receiptOutline,
  restaurantOutline,
  scanOutline,
  chevronForwardOutline,
  cartOutline,
  carOutline,
  cafeOutline,
  homeOutline,
  walletOutline,
  scanCircleOutline,
  barChartOutline,
  addOutline,
  bookOutline,
  bugOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [
    IonContent,
    IonFooter,
    IonIcon,
    CommonModule,
    FormsModule,
    HeaderComponent
  ]
})
export class HomePage implements OnInit {

  gastosRecientes: any[] = [];
  anios: number[] = [];

  gastoHoy = 0;
  gastosHoyCantidad = 0;
  totalGastos = 0;
  categoriaTop = '-';
  totalMes = 0;
  mostrarHormiguero = false;
  hormigaAcumulado = 0;
  hormigaCantidad = 0;
  gastosIndependientes = 0;

  mostrarFiltro = false;
  filtroActivo = false;
  mesSeleccionado = new Date().getMonth() + 1;
  anioSeleccionado = new Date().getFullYear();

  meses = [
  { valor: 1, nombre: 'Enero' },
  { valor: 2, nombre: 'Febrero' },
  { valor: 3, nombre: 'Marzo' },
  { valor: 4, nombre: 'Abril' },
  { valor: 5, nombre: 'Mayo' },
  { valor: 6, nombre: 'Junio' },
  { valor: 7, nombre: 'Julio' },
  { valor: 8, nombre: 'Agosto' },
  { valor: 9, nombre: 'Septiembre' },
  { valor: 10, nombre: 'Octubre' },
  { valor: 11, nombre: 'Noviembre' },
  { valor: 12, nombre: 'Diciembre' }
];

  obtenerNombreMes(numero: number): string {

    return this.meses.find(
      m => m.valor === numero
    )?.nombre || '';

  }

  obtenerIconoCategoria(categoria: string): string {

    const categoriaNormalizada =
      (categoria || '').toLowerCase();

    const iconos: Record<string, string> = {
      comida: 'restaurant-outline',
      transporte: 'car-outline',
      servicios: 'receipt-outline',
      compras: 'cart-outline',
      cafe: 'cafe-outline',
      otros: 'wallet-outline'
    };

    return iconos[categoriaNormalizada] || 'receipt-outline';

  }

  formatearFechaGasto(fecha: string): string {

    if (!fecha) {
      return '';
    }

    const partesFecha = fecha.split('-').map(Number);

    const fechaGasto = partesFecha.length === 3
      ? new Date(partesFecha[0], partesFecha[1] - 1, partesFecha[2])
      : new Date(fecha);

    return fechaGasto.toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'short'
    });

  }

  constructor(private router: Router, private supabaseService: SupabaseService, private alertController: AlertController) {

    addIcons({
      personCircle,
      notificationsOutline,
      trendingUpOutline,
      arrowUpOutline,
      calendarOutline,
      receiptOutline,
      restaurantOutline,
      scanOutline,
      bookOutline,
      bugOutline,
      chevronForwardOutline,
      cartOutline,
      carOutline,
      cafeOutline,
      homeOutline,
      walletOutline,
      scanCircleOutline,
      barChartOutline,
      addOutline
    });

  }

async cargarDashboard() {

  const { data, error } =
    await this.supabaseService.obtenerGastos();

  if (error || !data) {
    console.log(error);
    return;
  }

  // ==========================
  // FILTRO POR MES
  // ==========================

  const gastosFiltrados = this.filtroActivo
    ? data.filter((g: any) => {

  const fecha = new Date(g.fecha);

  return (
    fecha.getMonth() + 1 === this.mesSeleccionado &&
    fecha.getFullYear() === this.anioSeleccionado
  );

})
    : data;

  // ==========================
  // TOTAL DE GASTOS
  // ==========================

  this.totalGastos =
    gastosFiltrados.length;

  // ==========================
  // TOTAL DEL MES O TOTAL GENERAL
  // ==========================

  this.totalMes =
    gastosFiltrados.reduce(
      (suma: number, g: any) =>
        suma + Number(g.monto),
      0
    );

  // ==========================
  // GASTOS DE HOY
  // ==========================

  const fechaHoy =
    new Date().toISOString().split('T')[0];

  this.gastoHoy =
    data
      .filter(
        (g: any) =>
          g.fecha === fechaHoy
      )
      .reduce(
        (suma: number, g: any) =>
          suma + Number(g.monto),
        0
      );

  this.gastosHoyCantidad =
    data.filter(
      (g: any) =>
        g.fecha === fechaHoy
    ).length;

  // ==========================
  // CATEGORÍA TOP
  // ==========================

  const categorias: any = {};

  gastosFiltrados.forEach(
    (g: any) => {

      categorias[g.categoria] =
        (categorias[g.categoria] || 0)
        + Number(g.monto);

    }
  );

  let mayor = 0;
  this.categoriaTop = '-';

  for (const categoria in categorias) {

    if (
      categorias[categoria] >
      mayor
    ) {

      mayor =
        categorias[categoria];

      this.categoriaTop =
        categoria;

    }

  }

  // ==========================
  // ÚLTIMOS 3 GASTOS
  // ==========================

  this.gastosRecientes =
    gastosFiltrados
      .sort(
        (a: any, b: any) =>
          b.id - a.id
      )
      .slice(0, 3);

  console.log(
    'Gastos filtrados:',
    gastosFiltrados
  );

}

  ngOnInit() {

    const anioActual = new Date().getFullYear();

    for (let i = anioActual; i >= 2020; i--) {
      this.anios.push(i);
    }

    this.cargarDashboard();

  }

  async ionViewWillEnter() {
    await this.cargarDashboard();
  }

  async abrirFiltro() {

    this.mostrarFiltro = !this.mostrarFiltro;
    return;

    const alerta = await this.alertController.create({
      header: 'Filtrar gastos',
      inputs: [
        {
          name: 'mes',
          type: 'number',
          placeholder: 'Mes (1-12)',
          value: this.mesSeleccionado
        },
        {
          name: 'anio',
          type: 'number',
          placeholder: 'Año',
          value: this.anioSeleccionado
        }
      ],
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Aplicar',
          handler: async (data) => {
            this.mesSeleccionado = Number(data.mes);
            this.anioSeleccionado = Number(data.anio);
            await this.cargarDashboard();
          }
        }
      ]
    });

    await alerta.present();
  }

  async seleccionarMes(mes: number) {

    this.filtroActivo = true;
    this.mesSeleccionado = mes;
    this.mostrarFiltro = false;

    await this.cargarDashboard();

  }

  async seleccionarTodos() {

    this.filtroActivo = false;
    this.mostrarFiltro = false;

    await this.cargarDashboard();

  }

  async cambiarAnio(cambio: number) {

    this.anioSeleccionado += cambio;

    if (this.filtroActivo) {
      await this.cargarDashboard();
    }

  }

  cerrarFiltro() {
    this.mostrarFiltro = false;
  }

  async aplicarFiltro() {
    this.filtroActivo = true;
    this.mostrarFiltro = false;
    await this.cargarDashboard();
  }

  irAInicio() {
    this.router.navigate(['/home']);
  }

  irAGastos() {
    this.router.navigate(['/gastos']);
  }

  irAEscaner() {
    this.router.navigateByUrl('/escaner', { replaceUrl: false });
  }

  irANuevoGasto() {
    this.router.navigate(['/nuevo-gasto']);
  }

  irAResumen() {
    this.router.navigate(['/resumen'])
  }

  irAPerfil() {
    this.router.navigate(['/perfil-usuario']);
  }

  async abrirHistorial() {

  const { data, error } =
    await this.supabaseService.obtenerGastos();

  if (error || !data) {
    return;
  }

  const resumen: any = {};

  data.forEach((g: any) => {

    const fecha = new Date(g.fecha);

    const key =
      `${fecha.getFullYear()}-${fecha.getMonth() + 1}`;

    resumen[key] =
      (resumen[key] || 0) +
      Number(g.monto);

  });

  const botones = Object.keys(resumen)
    .sort()
    .reverse()
    .map((mes) => {

      const [anio, mesNum] =
        mes.split('-');

      return {

      text:
        `${this.obtenerNombreMes(Number(mesNum))}
 ${anio}
 - $${resumen[mes].toFixed(2)}`,

      handler: async () => {

        this.anioSeleccionado =
          Number(anio);

        this.mesSeleccionado =
          Number(mesNum);

        await this.cargarDashboard();

      }

    };

    });

  const alerta =
    await this.alertController.create({

      header: 'Historial',

      buttons: [
        ...botones,
        {
          text: 'Cerrar',
          role: 'cancel'
        }
      ]

    });

  await alerta.present();

}

  async abrirDetectorHormiga() {
    const [configuracionResultado, gastosResultado] = await Promise.all([
      this.supabaseService.obtenerConfiguracionHormiga(),
      this.supabaseService.obtenerGastos()
    ]);
    const analisis = this.supabaseService.analizarGastosHormiga(gastosResultado.data || [], configuracionResultado.data);
    this.hormigaAcumulado = analisis.totalHormiga;
    this.hormigaCantidad = analisis.cantidadHormiga;
    this.gastosIndependientes = analisis.cantidadIndependientes;
    this.mostrarHormiguero = true;
  }

  cerrarHormiguero() { this.mostrarHormiguero = false; }

  verAnalisisHormiguero() {
    this.cerrarHormiguero();
    this.router.navigate(['/detector-gastos-hormiga']);
  }


}
