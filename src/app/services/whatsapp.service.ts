import { Injectable } from '@angular/core';

import { SupabaseService } from './supabase.service';

export interface RespuestaWhatsApp {
  exito: boolean;
  mensaje: string;
  data?: unknown;
  error?: string;
}

export interface GastoHormigaPendiente {
  concepto: string;
  categoria: string;
  monto: number;
  fecha: string;
  descripcion?: string;
  metodo_pago?: string;
}

@Injectable({
  providedIn: 'root'
})
export class WhatsappService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async enviarMensaje(telefono: string, mensaje: string): Promise<RespuestaWhatsApp> {
    const telefonoNormalizado = telefono?.trim();
    const mensajeNormalizado = mensaje?.trim();

    if (!telefonoNormalizado) {
      return {
        exito: false,
        mensaje: 'El telefono es obligatorio.',
        error: 'telefono_vacio'
      };
    }

    if (!mensajeNormalizado) {
      return {
        exito: false,
        mensaje: 'El mensaje es obligatorio.',
        error: 'mensaje_vacio'
      };
    }

    try {
      const { data, error } = await this.supabaseService.supabase.functions.invoke('enviar-whatsapp', {
        body: {
          telefono: telefonoNormalizado,
          mensaje: mensajeNormalizado
        }
      });

      if (error) {
        return {
          exito: false,
          mensaje: 'No se pudo enviar el mensaje de WhatsApp.',
          error: this.obtenerMensajeError(error)
        };
      }

      return {
        exito: true,
        mensaje: 'Mensaje de WhatsApp enviado correctamente.',
        data
      };
    } catch (error) {
      return {
        exito: false,
        mensaje: 'Ocurrio un error inesperado al enviar el mensaje de WhatsApp.',
        error: this.obtenerMensajeError(error)
      };
    }
  }

  async solicitarConfirmacionGastoHormiga(gasto: GastoHormigaPendiente): Promise<RespuestaWhatsApp> {
    if (!gasto.concepto?.trim()) {
      return {
        exito: false,
        mensaje: 'El concepto es obligatorio.',
        error: 'concepto_vacio'
      };
    }

    if (!Number.isFinite(Number(gasto.monto)) || Number(gasto.monto) <= 0) {
      return {
        exito: false,
        mensaje: 'El monto debe ser mayor a cero.',
        error: 'monto_invalido'
      };
    }

    try {
      const { data, error } = await this.supabaseService.supabase.functions.invoke('solicitar-confirmacion-gasto', {
        body: { gasto }
      });

      if (error) {
        return {
          exito: false,
          mensaje: 'No se pudo solicitar la confirmacion por WhatsApp.',
          error: this.obtenerMensajeError(error)
        };
      }

      return {
        exito: true,
        mensaje: 'Confirmacion enviada por WhatsApp.',
        data
      };
    } catch (error) {
      return {
        exito: false,
        mensaje: 'Ocurrio un error inesperado al solicitar la confirmacion.',
        error: this.obtenerMensajeError(error)
      };
    }
  }

  private obtenerMensajeError(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === 'string') {
      return error;
    }

    return 'Error desconocido';
  }
}
