import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import { HeaderComponent } from '../../components/header/header.component';

import {
  personCircleOutline,
  notificationsOutline,
  chevronDownOutline,
  restaurantOutline,
  receiptOutline,
  carOutline,
  cubeOutline,
  addOutline,
  homeOutline,
  walletOutline,
  scanCircleOutline,
  barChartOutline,
  bugOutline
} from 'ionicons/icons';

type CategoriaResumen = 'comida' | 'servicios' | 'transporte' | 'otros';

@Component({
  selector: 'app-resumen',
  templateUrl: './resumen.page.html',
  styleUrls: ['./resumen.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, HeaderComponent]
})
export class ResumenPage implements OnInit {

  gastos: any[] = [];
  filtroMesActivo = false;
  mesSeleccionado = new Date().getMonth() + 1;
  anioSeleccionado = new Date().getFullYear();

  totalGastos = 0;

  comidaTotal = 0;
  transporteTotal = 0;
  serviciosTotal = 0;
  otrosTotal = 0;

  porcentajeComida = 0;
  porcentajeTransporte = 0;
  porcentajeServicios = 0;
  porcentajeOtros = 0;

  categoriaPrincipalNombre = 'Comida';
  categoriaPrincipalPorcentaje = 0;
  categoriaPrincipalIcono = 'restaurant-outline';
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

  constructor(
    private router: Router,
    private supabaseService: SupabaseService
  ) {

    addIcons({
      personCircleOutline,
      notificationsOutline,
      chevronDownOutline,
      restaurantOutline,
      receiptOutline,
      carOutline,
      cubeOutline,
      addOutline,
      homeOutline,
      walletOutline,
      scanCircleOutline,
      barChartOutline,
      bugOutline
    });
  }

  async ngOnInit() {
    await this.cargarResumen();
  }

  async ionViewWillEnter() {
    await this.cargarResumen();
  }

  async cargarResumen() {
    const filtro = this.supabaseService.obtenerFiltroMesGastosActual();
    this.filtroMesActivo = filtro.activo;
    this.mesSeleccionado = filtro.mes;
    this.anioSeleccionado = filtro.anio;

    const { data, error } =
      await this.supabaseService.obtenerGastos();

    if (error || !data) {
      console.log(error);
      return;
    }

    const gastosFiltrados = this.supabaseService.filtrarGastosPorMes(data, filtro);

    this.gastos = gastosFiltrados;

    this.totalGastos = gastosFiltrados.reduce(
      (sum: number, gasto: any) =>
        sum + this.obtenerMonto(gasto),
      0
    );

    this.comidaTotal = 0;
    this.transporteTotal = 0;
    this.serviciosTotal = 0;
    this.otrosTotal = 0;

    gastosFiltrados.forEach((gasto: any) => {
      const monto = this.obtenerMonto(gasto);
      const categoria = this.obtenerCategoriaResumen(gasto.categoria);

      if (categoria === 'comida') {
        this.comidaTotal += monto;
        return;
      }

      if (categoria === 'servicios') {
        this.serviciosTotal += monto;
        return;
      }

      if (categoria === 'transporte') {
        this.transporteTotal += monto;
        return;
      }

      this.otrosTotal += monto;
    });

    this.calcularPorcentajes();
    this.calcularCategoriaPrincipal();
  }

  get etiquetaPeriodo() {
    if (!this.filtroMesActivo) {
      return 'Todos los meses';
    }

    return `${this.obtenerNombreMes(this.mesSeleccionado)} ${this.anioSeleccionado}`;
  }

  obtenerNombreMes(numero: number): string {
    return this.meses.find(
      mes => mes.valor === numero
    )?.nombre || '';
  }

  normalizarCategoria(categoria: string = '') {
    return categoria.toLowerCase().trim();
  }

  private obtenerMonto(gasto: any) {
    return Number(gasto?.monto) || 0;
  }

  private obtenerCategoriaResumen(categoria: string = ''): CategoriaResumen {
    const categoriaNormalizada = this.normalizarCategoria(categoria);

    if (categoriaNormalizada === 'comida') {
      return 'comida';
    }

    if (categoriaNormalizada === 'servicios') {
      return 'servicios';
    }

    if (categoriaNormalizada === 'transporte') {
      return 'transporte';
    }

    return 'otros';
  }

  private calcularPorcentajes() {
    this.porcentajeComida = this.calcularPorcentaje(this.comidaTotal);
    this.porcentajeTransporte = this.calcularPorcentaje(this.transporteTotal);
    this.porcentajeServicios = this.calcularPorcentaje(this.serviciosTotal);
    this.porcentajeOtros = this.calcularPorcentaje(this.otrosTotal);
  }

  private calcularPorcentaje(totalCategoria: number) {
    return this.totalGastos > 0 ? (totalCategoria / this.totalGastos) * 100 : 0;
  }

  private calcularCategoriaPrincipal() {
    const categorias = [
      {
        nombre: 'Comida',
        total: this.comidaTotal,
        porcentaje: this.porcentajeComida,
        icono: 'restaurant-outline'
      },
      {
        nombre: 'Servicios',
        total: this.serviciosTotal,
        porcentaje: this.porcentajeServicios,
        icono: 'receipt-outline'
      },
      {
        nombre: 'Transporte',
        total: this.transporteTotal,
        porcentaje: this.porcentajeTransporte,
        icono: 'car-outline'
      },
      {
        nombre: 'Otros',
        total: this.otrosTotal,
        porcentaje: this.porcentajeOtros,
        icono: 'cube-outline'
      }
    ];

    const principal = categorias.sort((a, b) => b.total - a.total)[0];

    this.categoriaPrincipalNombre = principal.nombre;
    this.categoriaPrincipalPorcentaje = principal.porcentaje;
    this.categoriaPrincipalIcono = principal.icono;
  }

  get graficaDistribucion() {
    if (this.totalGastos <= 0) {
      return 'conic-gradient(#eef2f7 0% 100%)';
    }

    const comida = this.porcentajeComida;
    const servicios = comida + this.porcentajeServicios;
    const transporte = servicios + this.porcentajeTransporte;

    return `conic-gradient(
      #0a63d8 0% ${comida}%,
      #76f0a1 ${comida}% ${servicios}%,
      #f5a524 ${servicios}% ${transporte}%,
      #7a8390 ${transporte}% 100%
    )`;
  }

  onNavInicio() {
    this.router.navigate(['/home']);
  }

  irAInicio() {
    this.router.navigate(['/home']);
  }

  onNavGastos() {
    this.router.navigate(['/gastos']);
  }

  irAGastos() {
    this.router.navigate(['/gastos']);
  }

  onNavEscanear() {
    this.router.navigate(['/escaner']);
  }

  irAEscaner() {
    this.router.navigate(['/escaner']);
  }

  onNavResumen() {}

  irAResumen() {}

  irANuevoGasto() {
    this.router.navigate(['/nuevo-gasto']);
  }

  irADetectorHormiga() {
    this.router.navigate(['/detector-gastos-hormiga']);
  }

}
