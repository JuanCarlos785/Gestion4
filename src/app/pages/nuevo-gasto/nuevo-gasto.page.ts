import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { FormsModule } from "@angular/forms";
import { SupabaseService } from '../../services/supabase.service';
import { WhatsappService } from '../../services/whatsapp.service';
import { HeaderComponent } from '../../components/header/header.component';

import {
  arrowBackOutline,
  personCircleOutline,
  addOutline,
  chevronDownOutline,
  scanOutline,
  homeOutline,
  walletOutline,
  scanCircleOutline,
  barChartOutline,
  bugOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-nuevo-gasto',
  templateUrl: './nuevo-gasto.page.html',
  styleUrls: ['./nuevo-gasto.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, FormsModule, HeaderComponent]
})
export class NuevoGastoPage implements OnInit {

  categoriasBase = [
    { id: 'comida', nombre: 'Comida' },
    { id: 'transporte', nombre: 'Transporte' },
    { id: 'servicios', nombre: 'Servicios' },
    { id: 'otros', nombre: 'Otros' }
  ];

  id:number | null = null;
  concepto = '';
  categoria = '';
  categoriasPersonalizadas: string[] = [];
  nuevaCategoria = '';
  mostrarMenuCategorias = false;
  usandoNuevaCategoria = false;
  monto:number = 0;
  fecha = new Date().toISOString().slice(0, 10);
  descripcion = '';
  metodoPago = 'efectivo';
  esHormiga = false;
  enviandoWhatsApp = false;
  telefonoUsuario = '';
  notificacionesWhatsAppActivas = true;
  mostrarModalHormiga = false;
  mensajeModeradorHormiga = '';
  private resolverConfirmacionHormiga: ((confirmado: boolean) => void) | null = null;

  constructor(
    private router: Router,
    private supabaseService: SupabaseService,
    private whatsappService: WhatsappService
  ) {
    addIcons({
      arrowBackOutline,
      personCircleOutline,
      addOutline,
      chevronDownOutline,
      scanOutline,
      homeOutline,
      walletOutline,
      scanCircleOutline,
      barChartOutline,
      bugOutline
    });
  }

async ngOnInit() {
  await this.prepararFormulario();
}

async ionViewWillEnter() {
  await this.prepararFormulario();
}

  private async prepararFormulario() {
    const datos = history.state || {};
    const navigation = this.router.getCurrentNavigation();
    const estadoNavegacion = navigation?.extras.state || datos;

    this.limpiarFormulario();

    if (estadoNavegacion?.['gasto']) {
      this.cargarGastoEnFormulario(estadoNavegacion['gasto']);
    } else if (this.tieneDatosDeGasto(estadoNavegacion)) {
      this.cargarDatosEnFormulario(estadoNavegacion);
    }

    await this.cargarCategoriasPersonalizadas();
    await this.cargarTelefonoUsuario();
  }

  get categoriaMostrada() {
    if (this.usandoNuevaCategoria) {
      return this.nuevaCategoria.trim() || 'Nueva categoria';
    }

    return this.categoriasBase.find(
      categoria => categoria.id === this.categoria
    )?.nombre || this.categoria || 'Seleccionar';
  }

  get tieneCategoriasPersonalizadas() {
    return this.categoriasPersonalizadas.length > 0;
  }

  // REGRESAR A GASTOS
    onVolver() {
    this.router.navigate(['/gastos']);
  }

  irAPerfil() {
    this.router.navigate(['/perfil-usuario']);
  }

async onGuardar(event: Event) {

  event.preventDefault();
  const categoriaParaGuardar = this.obtenerCategoriaParaGuardar();

  if (!categoriaParaGuardar) {
    alert('Selecciona o escribe una categoria.');
    return;
  }

  const gasto = {
    concepto: this.concepto,
    categoria: categoriaParaGuardar,
    monto: this.monto,
    fecha: this.fecha,
    descripcion: this.descripcion,
    metodo_pago: this.metodoPago,
    es_hormiga: this.esHormiga
  };

  if (!this.id) {
    const { data: configuracion } = await this.supabaseService.obtenerConfiguracionHormiga();
    if (gasto.es_hormiga && configuracion.alertas_activas) {
      if (this.notificacionesWhatsAppActivas && this.telefonoUsuario) {
        const respuestaConfirmacion = await this.whatsappService.solicitarConfirmacionGastoHormiga({
          concepto: this.concepto || this.descripcion || categoriaParaGuardar,
          categoria: categoriaParaGuardar,
          monto: Number(this.monto),
          fecha: this.fecha,
          descripcion: this.descripcion,
          metodo_pago: this.metodoPago
        });

        if (respuestaConfirmacion.exito) {
          alert('Te enviamos una confirmacion por WhatsApp. El gasto se registrara cuando respondas.');
          this.router.navigate(['/gastos']);
          this.limpiarFormulario();
          return;
        }

        console.error('No se pudo solicitar confirmacion por WhatsApp:', respuestaConfirmacion.error);
      }

      if (!(await this.confirmarGastoHormiga(configuracion.mensaje_moderacion))) return;
    }
  }

  let error;

  if (this.id) {
    // EDITAR
    ({ error } = await this.supabaseService.actualizarGasto(
      this.id,
      gasto
    ));
  } else {
    // NUEVO
    ({ error } = await this.supabaseService.insertarGasto(
      gasto
    ));
  }

  if (error) {
    console.log(error);
    alert('Error al guardar');
    return;
  }

  if (!this.id && gasto.es_hormiga && this.notificacionesWhatsAppActivas && this.telefonoUsuario) {
    await this.notificarGastoHormiga(
      this.telefonoUsuario,
      this.concepto || this.descripcion || categoriaParaGuardar,
      Number(this.monto)
    );
  } else if (!this.id && gasto.es_hormiga && !this.telefonoUsuario) {
    console.warn('No se envio WhatsApp: el perfil actual no tiene telefono configurado.');
  } else if (!this.id && gasto.es_hormiga && !this.notificacionesWhatsAppActivas) {
    console.warn('No se envio WhatsApp: las notificaciones de WhatsApp estan desactivadas para este perfil.');
  }

  this.router.navigate(['/gastos']);
  this.limpiarFormulario();
}

  async notificarGastoHormiga(
    telefono: string,
    descripcion: string,
    monto: number
  ): Promise<void> {
    this.enviandoWhatsApp = true;

    try {
      const montoFormateado = monto.toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN'
      });
      const semaforo = await this.supabaseService.obtenerSemaforoGastoHormiga();
      const totalMensualFormateado = this.formatearMoneda(semaforo.totalMensual);
      const limiteSaludableFormateado = this.formatearMoneda(semaforo.limiteSaludable);
      const limitePrecaucionFormateado = this.formatearMoneda(semaforo.limitePrecaucion);
      const ticketHormiga = this.construirTicketHormiga(semaforo.gastos);

      const mensaje =
        `\uD83D\uDC1C Alerta de Gasto Facil\n\n` +
        `Registraste un gasto hormiga:\n` +
        `Concepto: ${descripcion}\n` +
        `Monto: ${montoFormateado}\n\n` +
        `\uD83D\uDC1C Semaforo hormiga\n\n` +
        `\uD83D\uDFE2 Saludable: $0-${limiteSaludableFormateado}\n` +
        `\uD83D\uDFE1 Precaucion: ${this.formatearMoneda(semaforo.limiteSaludable + 1)}-${limitePrecaucionFormateado}\n` +
        `\uD83D\uDD34 Exceso: mas de ${limitePrecaucionFormateado}\n\n` +
        `Actualmente llevas: ${totalMensualFormateado}\n` +
        `Gastos hormiga del mes: ${semaforo.cantidadGastos}\n` +
        `Estado: ${semaforo.icono} ${semaforo.etiqueta}\n` +
        `Calculado con: ${semaforo.fuenteLimites}.\n\n` +
        `${ticketHormiga}\n` +
        `Recuerda: los gastos pequeños tambien cuentan.`;

      const respuesta = await this.whatsappService.enviarMensaje(
        telefono,
        mensaje
      );

      if (!respuesta.exito) {
        console.error('No se pudo enviar la notificacion:', respuesta.error);
        return;
      }

      console.log('Notificacion enviada');
    } catch (error) {
      console.error('No se pudo enviar la notificacion:', error);
    } finally {
      this.enviandoWhatsApp = false;
    }
  }

  alternarMenuCategorias() {
    this.mostrarMenuCategorias = !this.mostrarMenuCategorias;
  }

  seleccionarCategoria(categoria: string) {
    this.categoria = categoria;
    this.usandoNuevaCategoria = false;
    this.nuevaCategoria = '';
    this.mostrarMenuCategorias = false;
  }

  activarNuevaCategoria() {
    this.usandoNuevaCategoria = true;
    this.categoria = '';
    this.mostrarMenuCategorias = false;
  }

  private async confirmarGastoHormiga(mensaje: string): Promise<boolean> {
    this.mensajeModeradorHormiga = mensaje;
    this.mostrarModalHormiga = true;

    return await new Promise<boolean>((resolve) => {
      this.resolverConfirmacionHormiga = resolve;
    });
  }

  confirmarModalHormiga() {
    this.cerrarModalHormiga(true);
  }

  cancelarModalHormiga() {
    this.cerrarModalHormiga(false);
  }

  private cerrarModalHormiga(confirmado: boolean) {
    this.mostrarModalHormiga = false;
    this.resolverConfirmacionHormiga?.(confirmado);
    this.resolverConfirmacionHormiga = null;
  }

  onEscanearTicket() {
    this.router.navigate(['/escaner']);
  }

  private cargarGastoEnFormulario(gasto: any) {
    this.id = gasto.id;
    this.concepto = gasto.concepto || '';
    this.categoria = this.normalizarCategoriaFormulario(gasto.categoria);
    this.monto = gasto.monto || 0;
    this.fecha = this.normalizarFecha(gasto.fecha);
    this.descripcion = gasto.descripcion || '';
    this.metodoPago = this.normalizarMetodoPago(gasto.metodo_pago);
    this.esHormiga = this.obtenerMarcaHormiga(gasto);
    this.configurarCategoriaPersonalizada();
  }

  private formatearMoneda(monto: number) {
    return monto.toLocaleString('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0
    });
  }

  private construirTicketHormiga(gastos: { concepto: string; categoria: string; monto: number }[]) {
    if (!gastos.length) {
      return 'Ticket hormiga del mes:\nSin gastos hormiga registrados.';
    }

    const maximoRenglones = 8;
    const renglones = gastos
      .slice(0, maximoRenglones)
      .map((gasto, indice) => {
        const concepto = gasto.concepto || 'Gasto hormiga';
        const categoria = gasto.categoria || 'otros';
        return `${indice + 1}. ${concepto} (${categoria}) - ${this.formatearMoneda(gasto.monto)}`;
      });

    if (gastos.length > maximoRenglones) {
      renglones.push(`... y ${gastos.length - maximoRenglones} gastos mas.`);
    }

    return `Ticket del mes:\n${renglones.join('\n')}`;
  }

  private cargarDatosEnFormulario(datos: any) {
    this.concepto = datos.concepto || '';
    this.monto = datos.monto || 0;
    this.categoria = this.normalizarCategoriaFormulario(datos.categoria);
    this.fecha = this.normalizarFecha(datos.fecha);
    this.descripcion = datos.descripcion || '';
    this.metodoPago = this.normalizarMetodoPago(datos.metodoPago);
    this.esHormiga = this.obtenerMarcaHormiga(datos);
    this.configurarCategoriaPersonalizada();
  }

  private tieneDatosDeGasto(datos: any) {
    return datos?.concepto !== undefined ||
      datos?.monto !== undefined ||
      datos?.categoria !== undefined ||
      datos?.descripcion !== undefined ||
      datos?.metodoPago !== undefined;
  }

  private limpiarFormulario() {
    this.id = null;
    this.concepto = '';
    this.categoria = '';
    this.nuevaCategoria = '';
    this.mostrarMenuCategorias = false;
    this.usandoNuevaCategoria = false;
    this.monto = 0;
    this.fecha = new Date().toISOString().slice(0, 10);
    this.descripcion = '';
    this.metodoPago = 'efectivo';
    this.esHormiga = false;
    this.notificacionesWhatsAppActivas = true;
    this.mostrarModalHormiga = false;
    this.mensajeModeradorHormiga = '';
    this.resolverConfirmacionHormiga = null;
  }

  private normalizarFecha(fecha: any) {
    if (!fecha) {
      return new Date().toISOString().slice(0, 10);
    }

    const texto = String(fecha).trim();
    const coincidencia = texto.match(/\d{4}-\d{2}-\d{2}/);

    if (coincidencia) {
      return coincidencia[0];
    }

    const fechaParseada = new Date(texto);

    if (!Number.isNaN(fechaParseada.getTime())) {
      return fechaParseada.toISOString().slice(0, 10);
    }

    return new Date().toISOString().slice(0, 10);
  }

  private normalizarMetodoPago(metodoPago: any) {
    const metodo = String(metodoPago || '').toLowerCase();

    if (metodo.includes('tarjeta')) {
      return 'tarjeta';
    }

    if (metodo.includes('transfer')) {
      return 'transferencia';
    }

    return 'efectivo';
  }

  private obtenerMarcaHormiga(gasto: any) {
    return gasto?.es_hormiga === true ||
      String(gasto?.categoria || '').trim().toLowerCase() === 'gasto hormiga';
  }

  private normalizarCategoriaFormulario(categoria: any) {
    const categoriaTexto = String(categoria || '').trim();
    const categoriaNormalizada = categoriaTexto.toLowerCase();

    if (categoriaNormalizada === 'gasto hormiga') {
      return 'otros';
    }

    return this.categoriasBase.some(item => item.id === categoriaNormalizada)
      ? categoriaNormalizada
      : categoriaTexto;
  }

  private configurarCategoriaPersonalizada() {
    if (!this.categoria) {
      return;
    }

    const esBase = this.categoriasBase.some(
      categoria => categoria.id === this.categoria
    );

    if (!esBase) {
      this.usandoNuevaCategoria = true;
      this.nuevaCategoria = this.categoria;
      this.registrarCategoriaPersonalizadaLocal(this.categoria);
      this.categoria = '';
    }
  }

  private obtenerCategoriaParaGuardar() {
    if (this.usandoNuevaCategoria) {
      return this.nuevaCategoria.trim();
    }

    return this.categoria.trim();
  }

  private async cargarCategoriasPersonalizadas() {
    const { data, error } = await this.supabaseService.obtenerGastos();

    if (error || !data) {
      return;
    }

    data.forEach((gasto: any) => {
      this.registrarCategoriaPersonalizadaLocal(gasto?.categoria);
    });
  }

  private registrarCategoriaPersonalizadaLocal(categoria: any) {
    const categoriaTexto = String(categoria || '').trim();
    const categoriaNormalizada = categoriaTexto.toLowerCase();

    if (!categoriaTexto || categoriaNormalizada === 'gasto hormiga') {
      return;
    }

    const esBase = this.categoriasBase.some(
      item => item.id === categoriaNormalizada
    );

    const yaExiste = this.categoriasPersonalizadas.some(
      item => item.toLowerCase() === categoriaNormalizada
    );

    if (!esBase && !yaExiste) {
      this.categoriasPersonalizadas.push(categoriaTexto);
      this.categoriasPersonalizadas.sort((a, b) => a.localeCompare(b, 'es'));
    }
  }

  private async cargarTelefonoUsuario() {
    const { data, error } = await this.supabaseService.obtenerPerfilWhatsAppActual();

    if (error) {
      console.warn('No se pudo cargar el perfil de WhatsApp:', error);
    }

    this.telefonoUsuario = data?.telefono || '';
    this.notificacionesWhatsAppActivas = data?.notificacionesWhatsappActivas !== false;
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

  onNavResumen() {
    this.router.navigate(['/resumen']);
  }

  irAResumen() {
    this.router.navigate(['/resumen']);
  }

  irANuevoGasto() {
    this.limpiarFormulario();
    this.router.navigate(['/nuevo-gasto']);
  }
}
