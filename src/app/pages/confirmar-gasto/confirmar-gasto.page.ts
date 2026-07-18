import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { SupabaseService } from '../../services/supabase.service';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from '../../components/header/header.component';

import {
  personCircleOutline,
  notificationsOutline,
  sparklesOutline,
  eyeOutline,
  businessOutline,
  basketOutline,
  calendarClearOutline,
  restaurantOutline,
  cashOutline,
  chevronDownOutline,
  documentTextOutline,
  addOutline,
  homeOutline,
  walletOutline,
  scanCircleOutline,
  barChartOutline,
  bugOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-confirmar-gasto',
  templateUrl: './confirmar-gasto.page.html',
  styleUrls: ['./confirmar-gasto.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, FormsModule, HeaderComponent]
})
export class ConfirmarGastoPage implements OnInit {

  concepto = '';
  categoria = '';
  fecha = '';
  descripcion = '';
  metodoPago = 'efectivo';
  monto = 0;
  establecimiento = '';
  esHormiga = false;

  imagenTicket: string = '';
  imagenTicketFallback = 'assets/Images/image4.png';
  nombreArchivo: string = '';

  datosIA: any = {};

  constructor(private router: Router, private supabaseService: SupabaseService) {
    // Registramos todos los iconos del prototipo Figma
    addIcons({
      personCircleOutline,
      notificationsOutline,
      sparklesOutline,
      eyeOutline,
      businessOutline,
      basketOutline,
      calendarClearOutline,
      restaurantOutline,
      cashOutline,
      chevronDownOutline,
      documentTextOutline,
      addOutline,
      homeOutline,
      walletOutline,
      scanCircleOutline,
      barChartOutline,
      bugOutline
    });
  }

  ngOnInit() {
    const navigation = history.state;

    this.datosIA = navigation;

    this.concepto = navigation.concepto || '';
    this.monto = navigation.monto || 0;
    this.categoria = this.normalizarCategoriaFormulario(navigation.categoria || 'comida');
    this.fecha = this.normalizarFecha(navigation.fecha);
    this.descripcion = navigation.descripcion || 'Escaneado desde ticket';
    this.metodoPago = this.normalizarMetodoPago(navigation.metodoPago);
    this.establecimiento = navigation.establecimiento || navigation.comercio || 'OXXO';
    this.imagenTicket = navigation.imagenTicket || '';
    this.nombreArchivo = navigation.nombreArchivo || '';
    this.esHormiga = this.obtenerMarcaHormiga(navigation);
  }

  onVolver() {
    this.router.navigate(['/gastos']);
  }

async onGuardarGasto() {

  const { error } =
  await this.supabaseService.insertarGasto({

    concepto: this.concepto,
    categoria: this.categoria,
    monto: this.monto,
    fecha: this.fecha,
    descripcion: this.descripcion,
    metodo_pago: this.metodoPago,
    es_hormiga: this.esHormiga

  });

  if(error){
    console.log(error);
    return;
  }

  this.router.navigate(['/gastos']);

}

  onCorregirManualmente() {

    this.router.navigate(
      ['/nuevo-gasto'],
      {
        state: {
          concepto: this.concepto,
          monto: this.monto,
          categoria: this.categoria,
          fecha: this.fecha,
          descripcion: this.descripcion,
          metodoPago: this.metodoPago,
          es_hormiga: this.esHormiga
        }
      }
    );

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
    const categoriaNormalizada = String(categoria || '').trim().toLowerCase();
    return categoriaNormalizada === 'gasto hormiga' ? 'otros' : categoriaNormalizada;
  }

  abrirTicketOriginal() {

  const imagen = this.imagenTicket || this.imagenTicketFallback;
  const titulo = this.nombreArchivo || 'Ticket escaneado';

  const ventana = window.open('', '_blank');

  if (ventana) {
    ventana.document.write(`
      <html>
        <head>
          <title>${titulo}</title>
          <style>
            body{
              margin:0;
              background:#111;
              display:flex;
              justify-content:center;
              align-items:center;
              height:100vh;
            }
            img{
              max-width:95%;
              max-height:95%;
              object-fit:contain;
            }
          </style>
        </head>
        <body>
          <img src="${imagen}" />
        </body>
      </html>
    `);

    ventana.document.close();
  }

}
  // NAVEGACIÓN BOTTOM BAR
  irAInicio() { this.router.navigate(['/home']); }
  irAGastos() { this.router.navigate(['/gastos']); }
  irAEscaner() { this.router.navigate(['/escaner']); }
  irAResumen() { this.router.navigate(['/resumen']); }
  irANuevoGasto() { this.router.navigate(['/nuevo-gasto']); }

  onNavInicio() { this.router.navigate(['/home']); }
  onNavGastos() { this.router.navigate(['/gastos']); }
  onNavEscanear() { this.router.navigate(['/escaner']); }
  onNavResumen() { this.router.navigate(['/resumen']); }
}
