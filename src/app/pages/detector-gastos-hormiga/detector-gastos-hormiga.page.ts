import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { addOutline, barChartOutline, bugOutline, calendarOutline, homeOutline, scanCircleOutline, settingsOutline, walletOutline } from 'ionicons/icons';
import { AlertaGastoHormiga, ConfiguracionGastoHormiga, SupabaseService } from '../../services/supabase.service';
import { HeaderComponent } from '../../components/header/header.component';

@Component({
  selector: 'app-detector-gastos-hormiga',
  templateUrl: './detector-gastos-hormiga.page.html',
  styleUrls: ['./detector-gastos-hormiga.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonFooter, IonIcon, HeaderComponent]
})
export class DetectorGastosHormigaPage implements OnInit {
  configuracion: ConfiguracionGastoHormiga;
  alertas: AlertaGastoHormiga[] = [];
  totalMes = 0;
  totalHormiga = 0;
  otrosGastos = 0;
  cantidadHormiga = 0;
  anterior = 0;
  diferencia = 0;
  diferenciaPorcentual: number | null = null;
  proyeccionAnual = 0;
  guardando = false;
  guardado = false;
  mostrarFiltroFecha = false;
  filtroMesActivo = false;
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

  constructor(private router: Router, private supabaseService: SupabaseService) {
    this.configuracion = { ...supabaseService.configuracionHormigaPredeterminada };
    addIcons({ addOutline, barChartOutline, bugOutline, calendarOutline, homeOutline, scanCircleOutline, settingsOutline, walletOutline });
  }

  async ngOnInit() { await this.cargarDetector(); }
  async ionViewWillEnter() { await this.cargarDetector(); }

  async cargarDetector() {
    this.sincronizarFiltroMesCompartido();
    const [configuracionResultado, gastosResultado] = await Promise.all([
      this.supabaseService.obtenerConfiguracionHormiga(),
      this.supabaseService.obtenerGastos()
    ]);
    this.configuracion = configuracionResultado.data;
    const fechaBase = new Date(this.anioSeleccionado, this.mesSeleccionado - 1, 1);
    const analisis = this.supabaseService.analizarGastosHormiga(gastosResultado.data || [], this.configuracion, fechaBase);
    this.alertas = analisis.alertas;
    this.totalMes = analisis.totalMes;
    this.totalHormiga = analisis.totalHormiga;
    this.otrosGastos = analisis.otrosGastos;
    this.cantidadHormiga = analisis.cantidadHormiga;
    this.anterior = analisis.anterior;
    this.diferencia = analisis.diferencia;
    this.diferenciaPorcentual = analisis.diferenciaPorcentual;
    this.proyeccionAnual = analisis.proyeccionAnual;
  }

  private sincronizarFiltroMesCompartido() {
    const filtro = this.supabaseService.obtenerFiltroMesGastosActual();
    this.filtroMesActivo = filtro.activo;
    this.mesSeleccionado = filtro.activo ? filtro.mes : new Date().getMonth() + 1;
    this.anioSeleccionado = filtro.activo ? filtro.anio : new Date().getFullYear();
  }

  abrirFiltroFecha() {
    this.mostrarFiltroFecha = !this.mostrarFiltroFecha;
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
    this.cargarDetector();
  }

  cambiarAnio(cambio: number) {
    this.anioSeleccionado += cambio;

    if (this.filtroMesActivo) {
      this.supabaseService.seleccionarFiltroMesGastos(
        this.mesSeleccionado,
        this.anioSeleccionado
      );
      this.cargarDetector();
    }
  }

  get etiquetaPeriodo() {
    return `${this.obtenerNombreMes(this.mesSeleccionado)} ${this.anioSeleccionado}`;
  }

  obtenerNombreMes(numero: number): string {
    return this.meses.find(
      mes => mes.valor === numero
    )?.nombre || '';
  }

  async guardarConfiguracion() {
    this.guardando = true;
    this.guardado = false;
    const { error } = await this.supabaseService.guardarConfiguracionHormiga(this.configuracion);
    this.guardando = false;
    if (error) { alert('No se pudo guardar la configuración. Verifica que hayas ejecutado el script de Supabase.'); return; }
    this.guardado = true;
    await this.cargarDetector();
  }

  get graficaHormiga() {
    if (!this.totalMes) return 'conic-gradient(#e7edf5 0 100%)';
    const porcentaje = (this.totalHormiga / this.totalMes) * 100;
    return `conic-gradient(#f28a2e 0 ${porcentaje}%, #dfe7f1 ${porcentaje}% 100%)`;
  }

  irAInicio() { this.router.navigate(['/home']); }
  irAGastos() { this.router.navigate(['/gastos']); }
  irAEscaner() { this.router.navigate(['/escaner']); }
  irAResumen() { this.router.navigate(['/resumen']); }
  irANuevoGasto() { this.router.navigate(['/nuevo-gasto']); }
}
