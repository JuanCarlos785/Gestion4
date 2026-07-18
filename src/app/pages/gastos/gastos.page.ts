import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router'; 
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import { HeaderComponent } from '../../components/header/header.component';

import {
  searchOutline,
  calendarOutline,
  walletOutline,
  ellipsisVertical,
  busOutline,
  carOutline,
  cardOutline,
  fastFoodOutline,
  medkitOutline,
  receiptOutline,
  restaurantOutline,
  storefrontOutline,
  createOutline,
  trashOutline,
  addOutline,
  homeOutline,
  scanCircleOutline,
  barChartOutline,
  bugOutline
} from 'ionicons/icons';

interface CategoriaFiltro {
  id: string;
  nombre: string;
  icono: string | null;
  personalizada?: boolean;
}

@Component({
  selector: 'app-gastos',
  templateUrl: './gastos.page.html',
  styleUrls: ['./gastos.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, HeaderComponent]
})
export class GastosPage implements OnInit {

  categoriaSeleccionada: string = 'todos';
  terminoBusqueda = '';
  mostrarFiltroFecha = false;
  filtroMesActivo = false;
  mesSeleccionado = new Date().getMonth() + 1;
  anioSeleccionado = new Date().getFullYear();

  categoriasBase: CategoriaFiltro[] = [
    { id: 'todos', nombre: 'Todos', icono: null },
    { id: 'comida', nombre: 'Comida', icono: 'fast-food-outline' },
    { id: 'transporte', nombre: 'Transporte', icono: 'bus-outline' },
    { id: 'servicios', nombre: 'Servicios', icono: 'receipt-outline' },
    { id: 'otros', nombre: 'Otros', icono: 'card-outline' }
  ];
  categorias: CategoriaFiltro[] = [...this.categoriasBase];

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

  fechaFiltro = '';
  gastos: any[] = [];
  gastosOriginales: any[] = [];

  get categoriasVisibles() {
    return this.categorias.filter(
      categoria => categoria.id !== 'todos'
    );
  }

  constructor(private router: Router, private supabaseService: SupabaseService) {
    addIcons({
      searchOutline,
      calendarOutline,
      walletOutline,
      ellipsisVertical,
      busOutline,
      carOutline,
      cardOutline,
      fastFoodOutline,
      medkitOutline,
      receiptOutline,
      restaurantOutline,
      storefrontOutline,
      createOutline,
      trashOutline,
      addOutline,
      homeOutline,
      scanCircleOutline,
      barChartOutline,
      bugOutline
    });
  }

seleccionarCategoria(categoria:string){

  this.categoriaSeleccionada = categoria;
  this.aplicarFiltros();

}

editarGasto(gasto:any){

  this.router.navigate(
    ['/nuevo-gasto'],
    {
      state: {
        gasto: gasto
      }
    }
  );

}

async ngOnInit() {
    this.sincronizarFiltroMesCompartido();
    await this.cargarGastos();
  }

  async ionViewWillEnter() {
    this.sincronizarFiltroMesCompartido();
    await this.cargarGastos();
  }

  private sincronizarFiltroMesCompartido() {
    const filtro = this.supabaseService.obtenerFiltroMesGastosActual();
    this.filtroMesActivo = filtro.activo;
    this.mesSeleccionado = filtro.mes;
    this.anioSeleccionado = filtro.anio;
  }

  async cargarGastos() {

    const { data, error } =
    await this.supabaseService.obtenerGastos();

    if(error){
      console.log(error);
      return;
    }

    this.gastosOriginales = data || [];
    this.actualizarCategoriasDesdeGastos();
    this.aplicarFiltros();
  }

  async eliminar(id:number){

    await this.supabaseService.eliminarGasto(id);

    await this.cargarGastos();
  }

  abrirFiltroFecha() {
    this.mostrarFiltroFecha = !this.mostrarFiltroFecha;
  }

  revisarOtrosMeses() {
    this.mostrarFiltroFecha = true;
  }

  cerrarFiltroFecha() {
    this.mostrarFiltroFecha = false;
  }

  seleccionarMes(mes: number) {
    this.filtroMesActivo = true;
    this.mesSeleccionado = mes;
    this.mostrarFiltroFecha = false;
    this.supabaseService.seleccionarFiltroMesGastos(
      this.mesSeleccionado,
      this.anioSeleccionado
    );
    this.aplicarFiltros();
  }

  seleccionarTodosMeses() {
    this.filtroMesActivo = false;
    this.mostrarFiltroFecha = false;
    this.supabaseService.seleccionarTodosLosMesesGastos();
    this.aplicarFiltros();
  }

  cambiarAnio(cambio: number) {
    this.anioSeleccionado += cambio;

    if (this.filtroMesActivo) {
      this.supabaseService.seleccionarFiltroMesGastos(
        this.mesSeleccionado,
        this.anioSeleccionado
      );
    }

    if (this.filtroMesActivo) {
      this.aplicarFiltros();
    }
  }

  obtenerNombreMes(numero: number): string {
    return this.meses.find(
      mes => mes.valor === numero
    )?.nombre || '';
  }

  obtenerFechaLocal(fecha: string): Date {
    if (!fecha) {
      return new Date(Number.NaN);
    }

    const partesFecha = fecha.split('-').map(Number);

    return partesFecha.length === 3
      ? new Date(partesFecha[0], partesFecha[1] - 1, partesFecha[2])
      : new Date(fecha);
  }

  formatearFechaGasto(fecha: string): string {
    if (!fecha) {
      return '';
    }

    return this.obtenerFechaLocal(fecha).toLocaleDateString('es-MX', {
      day: '2-digit',
      month: '2-digit'
    });
  }

  obtenerVisualCategoria(gasto: any) {
    const categoria = (gasto.categoria || '').toLowerCase();
    const concepto = (gasto.concepto || '').toLowerCase();

    if (categoria === 'gasto hormiga') {
      return { icono: 'bug-outline', color: '#d97119', bgColor: '#fff0df' };
    }

    if (categoria.includes('salud') || concepto.includes('farmacia') || concepto.includes('medic')) {
      return {
        icono: 'medkit-outline',
        color: '#0f9f6e',
        bgColor: '#e7f8f0'
      };
    }

    if (categoria.includes('transporte') || concepto.includes('taxi') || concepto.includes('uber')) {
      return {
        icono: concepto.includes('taxi') ? 'car-outline' : 'bus-outline',
        color: '#0a63d8',
        bgColor: '#e8f1ff'
      };
    }

    if (categoria.includes('comida') || concepto.includes('cafeter')) {
      return {
        icono: 'restaurant-outline',
        color: '#f18416',
        bgColor: '#fff2df'
      };
    }

    if (categoria.includes('servicio') || concepto.includes('internet') || concepto.includes('luz')) {
      return {
        icono: 'receipt-outline',
        color: '#d84b55',
        bgColor: '#ffeded'
      };
    }

    if (concepto.includes('compra') || concepto.includes('tienda')) {
      return {
        icono: 'storefront-outline',
        color: '#7a4bd8',
        bgColor: '#f0ebff'
      };
    }

    return {
      icono: 'card-outline',
      color: '#5f6b7a',
      bgColor: '#eef2f7'
    };
  }

  private actualizarCategoriasDesdeGastos() {
    const categoriasPersonalizadas = new Map<string, CategoriaFiltro>();
    const idsBase = new Set(
      this.categoriasBase.map(categoria => categoria.id)
    );

    this.gastosOriginales.forEach((gasto: any) => {
      const nombre = String(gasto?.categoria || '').trim();
      const id = nombre.toLowerCase();

      if (!nombre || id === 'gasto hormiga' || idsBase.has(id)) {
        return;
      }

      if (!categoriasPersonalizadas.has(id)) {
        categoriasPersonalizadas.set(id, {
          id,
          nombre,
          icono: this.obtenerIconoCategoria(nombre),
          personalizada: true
        });
      }
    });

    const personalizadasOrdenadas = Array.from(categoriasPersonalizadas.values())
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    this.categorias = [
      ...this.categoriasBase,
      ...personalizadasOrdenadas
    ];

    if (
      this.categoriaSeleccionada !== 'todos' &&
      !this.categorias.some(categoria => categoria.id === this.categoriaSeleccionada)
    ) {
      this.categoriaSeleccionada = 'todos';
    }
  }

  private obtenerIconoCategoria(categoria: string) {
    const categoriaNormalizada = categoria.toLowerCase();

    if (categoriaNormalizada.includes('salud') || categoriaNormalizada.includes('farmacia')) {
      return 'medkit-outline';
    }

    if (categoriaNormalizada.includes('transporte') || categoriaNormalizada.includes('taxi') || categoriaNormalizada.includes('uber')) {
      return 'bus-outline';
    }

    if (categoriaNormalizada.includes('comida') || categoriaNormalizada.includes('cafe')) {
      return 'restaurant-outline';
    }

    if (categoriaNormalizada.includes('servicio') || categoriaNormalizada.includes('internet') || categoriaNormalizada.includes('luz')) {
      return 'receipt-outline';
    }

    if (categoriaNormalizada.includes('compra') || categoriaNormalizada.includes('tienda')) {
      return 'storefront-outline';
    }

    return 'card-outline';
  }

  aplicarFiltros() {
    const termino =
      this.terminoBusqueda.trim().toLowerCase();

    this.gastos = this.gastosOriginales.filter((gasto: any) => {
      const coincideBusqueda =
        !termino ||
        (gasto.concepto || '').toLowerCase().includes(termino) ||
        (gasto.categoria || '').toLowerCase().includes(termino) ||
        (this.esGastoHormiga(gasto) && 'hormiga'.includes(termino));

      const coincideCategoria =
        this.categoriaSeleccionada === 'todos' ||
        (gasto.categoria || '').toLowerCase() ===
          this.categoriaSeleccionada.toLowerCase();

      const fechaGasto =
        this.obtenerFechaLocal(gasto.fecha || '');

      const coincideMes =
        !this.filtroMesActivo ||
        (
          fechaGasto.getMonth() + 1 === this.mesSeleccionado &&
          fechaGasto.getFullYear() === this.anioSeleccionado
        );

      return coincideBusqueda && coincideCategoria && coincideMes;
    }).map((gasto: any) => ({
      ...gasto,
      ...this.obtenerVisualCategoria(gasto)
    }));
  }

  esGastoHormiga(gasto: any) {
    return gasto?.es_hormiga === true ||
      String(gasto?.categoria || '').trim().toLowerCase() === 'gasto hormiga';
  }

  onNavInicio() {
    this.router.navigate(['/home']);
  }

  irAInicio() {
    this.router.navigate(['/home']);
  }

  onNavGastos() {}

  irAGastos() {}

  onNavEscanear() {
    this.router.navigate(['/escaner']);
  }

  irAEscaner() {
    this.router.navigate(['/escaner']);
  }

  onNavResumen() {
    this.router.navigate(['/resumen']);
  }

  irAResumen() {
    this.router.navigate(['/resumen']);
  }

  onNavNuevoGasto() {
    this.router.navigate(['/nuevo-gasto']);
  }

  irANuevoGasto() {
    this.router.navigate(['/nuevo-gasto']);
  }

  buscarGasto(event:any){

    const valor =
      event.target.value?.toLowerCase() || '';

    this.terminoBusqueda = valor;
    this.aplicarFiltros();
  }
}
