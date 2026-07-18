import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonFooter, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HeaderComponent } from '../../components/header/header.component';
import {
  chevronBackOutline,
  personCircle,
  cameraOutline,
  imageOutline,
  documentTextOutline,
  trashOutline,
  sparkles,
  addOutline,
  homeOutline,
  walletOutline,
  scanCircleOutline,
  barChartOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-escaner',
  templateUrl: './escaner.page.html',
  styleUrls: ['./escaner.page.scss'],
  standalone: true,
  imports: [IonContent, IonFooter, IonIcon, CommonModule, HeaderComponent]
})
export class EscanerPage implements OnInit {

  nombreArchivo: string = '';
  imagenTicket: string = '';
  
  constructor(private router: Router, private http: HttpClient) {
    addIcons({
      chevronBackOutline,
      personCircle,
      cameraOutline,
      imageOutline,
      documentTextOutline,
      trashOutline,
      sparkles,
      addOutline,
      homeOutline,
      walletOutline,
      scanCircleOutline,
      barChartOutline
    });
  }

  private async postWithRetries(url: string, body: any, attempts = 3, baseDelay = 800): Promise<any> {
    for (let i = 0; i < attempts; i++) {
      try {
        const res = await firstValueFrom(this.http.post(url, body));
        return res;
      } catch (err: any) {
        const serialized: any = {
          time: new Date().toISOString(),
          attempt: i + 1,
          name: err?.name || null,
          message: err?.message || null,
          status: err?.status ?? err?.statusCode ?? null,
          statusText: err?.statusText || null,
          url: err?.url || null,
          error: null
        };

        try {
          // Try to store a stringifiable version of the error
          serialized.error = typeof err?.error === 'string' ? err.error : JSON.stringify(err?.error || err);
        } catch (e) {
          serialized.error = String(err);
        }

        try {
          localStorage.setItem('ia_error', JSON.stringify(serialized));
        } catch (e) {
          console.warn('No se pudo guardar ia_error en localStorage', e);
        }

        if (i === attempts - 1) {
          throw err;
        }

        const delay = baseDelay * Math.pow(2, i);
        await new Promise((res) => setTimeout(res, delay));
      }
    }

    throw new Error('No se pudo completar la solicitud: numero de intentos invalido.');
  }

  async onTomarFoto() {
    const image = await Camera.getPhoto({
      quality: 90,
      allowEditing: true,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera
    });

    this.imagenTicket = image.dataUrl || '';
    this.nombreArchivo =
      image.path?.split('/').pop() ||
      `ticket_${Date.now()}.jpg`;
  }

  ngOnInit() {}

  onVolver() {
    this.router.navigate(['/home']);
  }

  async onAbrirGaleria() {
    const image = await Camera.getPhoto({
      quality: 90,
      allowEditing: true,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Photos
    });

    this.imagenTicket = image.dataUrl || '';
    this.nombreArchivo =
      image.path?.split('/').pop() ||
      `imagen_${Date.now()}.jpg`;
  }

    onEliminarFoto() {
      this.imagenTicket = '';
      this.nombreArchivo = '';
    }

  abrirVistaPrevia() {

    if (!this.imagenTicket) {
      return;
    }

    const ventana = window.open('', '_blank');

    if (ventana) {
      ventana.document.write(`
        <html>
          <head>
            <title>Vista previa del ticket</title>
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
            <img src="${this.imagenTicket}" />
          </body>
        </html>
      `);
      ventana.document.close();
    }

  }

async onAnalizarConIA() {

  if (!this.imagenTicket) {
    alert('Primero selecciona un ticket.');
    return;
  }

  const body = {
    contents: [
      {
        parts: [
          {
            text: `Analiza este ticket y responde SOLO un JSON válido con esta estructura:

{
  "concepto": "",
  "monto": 0,
  "categoria": "",
  "fecha": "",
  "metodoPago": "",
  "descripcion": ""
}

Si algún dato no se encuentra, coloca null.
No agregues explicaciones ni texto extra.`
          },
          {
            inline_data: {
              mime_type: "image/jpeg",
              data: this.imagenTicket.split(',')[1]
            }
          }
        ]
      }
    ]
  };

  try {

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${environment.openaiApiKey}`;

    const respuesta: any = await this.postWithRetries(url, body, 3, 800);

    // Intentar extraer texto de varias posibles estructuras de respuesta
    let textoIA: string = '';
    try {
      textoIA = (
        respuesta?.candidates?.[0]?.content?.parts?.[0]?.text ||
        respuesta?.candidates?.[0]?.content?.[0]?.text ||
        respuesta?.candidates?.[0]?.output?.[0]?.content?.[0]?.text ||
        respuesta?.output?.[0]?.content?.[0]?.text ||
        JSON.stringify(respuesta)
      );
    } catch (err) {
      textoIA = JSON.stringify(respuesta);
    }

    // Eliminar bloques de código que la IA pueda haber añadido
    textoIA = String(textoIA).replace(/```json/g, '').replace(/```/g, '').trim();

    // Intentar parsear JSON; si falla, tratar de extraer el primer bloque JSON
    let datosExtraidos: any;
    try {
      datosExtraidos = JSON.parse(textoIA);
    } catch (err) {
      console.error('JSON parse failed, attempting regex extract', err, textoIA);
      const match = textoIA.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          datosExtraidos = JSON.parse(match[0]);
        } catch (err2) {
          console.error('Regex JSON parse also failed', err2, match[0]);
          alert('No se pudo interpretar la respuesta de la IA. Revisa la consola para más detalles.');
          return;
        }
      } else {
        console.error('No JSON found in IA response', textoIA);
        alert('La IA no regresó un JSON válido. Revisa la consola para más detalles.');
        return;
      }
    }

    this.router.navigate(['/confirmar-gasto'], {
      state: {
        ...datosExtraidos,
        imagenTicket: this.imagenTicket,
        nombreArchivo: this.nombreArchivo
      }
    });

  } catch (error: any) {
    console.error(error);
    try {
      const stored = localStorage.getItem('ia_error');
      if (stored) {
        alert('No se pudo analizar el ticket. Detalles guardados en localStorage bajo la clave "ia_error".');
      } else {
        alert('No se pudo analizar el ticket. Revisa la consola para más detalles.');
      }
    } catch (e) {
      alert('No se pudo analizar el ticket. Revisa la consola para más detalles.');
    }
  }
}

  // NAVEGACIÓN BOTTOM BAR
  irAInicio() { this.router.navigate(['/home']); }
  irAGastos() { this.router.navigate(['/gastos']); }
  irAResumen() { this.router.navigate(['/resumen']); }
  irAEscaner() { this.router.navigate(['/escaner']); }
  irANuevoGasto() { this.router.navigate(['/nuevo-gasto']); }

  onNavInicio() { this.router.navigate(['/home']); }
  onNavGastos() { this.router.navigate(['/gastos']); }
  onNavResumen() { this.router.navigate(['/resumen']); }
  onNavEscaner() { this.router.navigate(['/escaner']); }
}
