import { Injectable, computed, signal } from '@angular/core';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { supabase as supabaseClient } from './supabase.client';

export interface ConfiguracionGastoHormiga {
  frecuencia_minima: number;
  mensaje_moderacion: string;
  alertas_activas: boolean;
}

export interface AlertaGastoHormiga {
  clave: string;
  categoria: string;
  nombre: string;
  cantidad: number;
  total: number;
  promedio: number;
  porcentaje: number;
  anterior: number;
  diferencia: number;
  diferenciaPorcentual: number | null;
  proyeccionAnual: number;
}

export interface FiltroMesGastos {
  activo: boolean;
  mes: number;
  anio: number;
}

export interface SemaforoGastoHormiga {
  totalMensual: number;
  cantidadGastos: number;
  gastos: GastoHormigaMensual[];
  limiteSaludable: number;
  limitePrecaucion: number;
  estado: 'saludable' | 'precaucion' | 'exceso';
  icono: string;
  etiqueta: string;
  fuenteLimites: string;
}

export interface GastoHormigaMensual {
  concepto: string;
  categoria: string;
  monto: number;
  fecha: string;
}

export interface PerfilWhatsApp {
  telefono: string;
  notificacionesWhatsappActivas: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class SupabaseService {
  public readonly supabase: SupabaseClient = supabaseClient;

  private readonly usuarioActualSignal = signal<User | null>(null);
  private readonly cargandoSesionSignal = signal(true);
  private readonly filtroMesGastosSignal = signal<FiltroMesGastos>({
    activo: false,
    mes: new Date().getMonth() + 1,
    anio: new Date().getFullYear()
  });

  readonly usuarioActual = this.usuarioActualSignal.asReadonly();
  readonly cargandoSesion = this.cargandoSesionSignal.asReadonly();
  readonly estaAutenticado = computed(() => !!this.usuarioActualSignal());
  readonly filtroMesGastos = this.filtroMesGastosSignal.asReadonly();

  readonly configuracionHormigaPredeterminada: ConfiguracionGastoHormiga = {
    frecuencia_minima: 5,
    mensaje_moderacion: '¿Realmente necesitas hacer este gasto? Recuerda tu meta de ahorro.',
    alertas_activas: true
  };

  constructor() {
    this.sincronizarSesion();

    this.supabase.auth.onAuthStateChange((_event, session) => {
      this.usuarioActualSignal.set(session?.user ?? null);
      this.cargandoSesionSignal.set(false);
    });
  }

  private async sincronizarSesion() {
    const {
      data: { user }
    } = await this.supabase.auth.getUser();

    this.usuarioActualSignal.set(user);
    this.cargandoSesionSignal.set(false);
  }

  async login(email: string, password: string) {
    const resultado = await this.supabase.auth.signInWithPassword({
      email,
      password
    });

    this.usuarioActualSignal.set(resultado.data.user ?? null);
    this.cargandoSesionSignal.set(false);

    return resultado;
  }

  async logout() {
    const resultado = await this.supabase.auth.signOut();
    this.usuarioActualSignal.set(null);
    this.cargandoSesionSignal.set(false);
    return resultado;
  }

  async register(nombre: string, email: string, password: string, telefono?: string) {
    const { data, error } = await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nombre,
          telefono: telefono || null
        }
      }
    });

    if (error) {
      return { data: null, error };
    }

    const user = data.user;

    if (!user) {
      return {
        data: null,
        error: { message: 'No se pudo crear el usuario.' }
      };
    }

    this.usuarioActualSignal.set(data.user);
    this.cargandoSesionSignal.set(false);

    return { data, error: null };
  }

  async obtenerUsuarioActual() {
    const {
      data: { user }
    } = await this.supabase.auth.getUser();

    this.usuarioActualSignal.set(user);
    this.cargandoSesionSignal.set(false);

    return user;
  }

  async obtenerGastos() {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: [], error: null };
    }

    return await this.supabase
      .from('gastos')
      .select('*')
      .eq('user_id', user.id)
      .order('fecha', { ascending: false });
  }

  seleccionarFiltroMesGastos(mes: number, anio: number) {
    this.filtroMesGastosSignal.set({ activo: true, mes, anio });
  }

  seleccionarTodosLosMesesGastos() {
    const filtroActual = this.filtroMesGastosSignal();
    this.filtroMesGastosSignal.set({ ...filtroActual, activo: false });
  }

  obtenerFiltroMesGastosActual() {
    return this.filtroMesGastosSignal();
  }

  filtrarGastosPorMes(gastos: any[], filtro = this.filtroMesGastosSignal()) {
    if (!filtro.activo) {
      return gastos;
    }

    return gastos.filter((gasto: any) => {
      const fechaGasto = this.obtenerFechaLocal(gasto?.fecha || '');

      return fechaGasto.getMonth() + 1 === filtro.mes &&
        fechaGasto.getFullYear() === filtro.anio;
    });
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

  async obtenerResumenFinanciero() {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: null };
    }

    return await this.supabase.rpc('obtener_resumen_financiero');
  }

  async actualizarPerfil(profileData: { nombre?: string; telefono?: string; avatar_url?: string }) {
    return await this.supabase.auth.updateUser({ data: profileData });
  }

  async obtenerPerfilWhatsAppActual(): Promise<{ data: PerfilWhatsApp | null; error: any }> {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: { message: 'Usuario no autenticado' } };
    }

    const { data, error } = await this.supabase
      .from('perfiles')
      .select('telefono, notificaciones_whatsapp_activas')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return { data: null, error };
    }

    const telefonoPerfil = typeof data?.telefono === 'string'
      ? data.telefono.trim()
      : '';
    const telefonoMetadata = typeof user.user_metadata?.['telefono'] === 'string'
      ? user.user_metadata['telefono'].trim()
      : '';

    return {
      data: {
        telefono: telefonoPerfil || telefonoMetadata,
        notificacionesWhatsappActivas: data?.notificaciones_whatsapp_activas !== false
      },
      error: null
    };
  }

  async subirAvatar(archivo: File) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: { message: 'Usuario no autenticado' } };
    }

    const extension = archivo.name.split('.').pop()?.toLowerCase() || 'png';
    const nombreArchivo = `${user.id}.${extension}`;
    const ruta = `avatars/${nombreArchivo}`;

    const { data, error } = await this.supabase.storage
      .from('avatars')
      .upload(ruta, archivo, { upsert: true });

    if (error || !data) {
      return { data: null, error };
    }

    const { data: urlData } = this.supabase.storage
      .from('avatars')
      .getPublicUrl(ruta);

    if (!urlData) {
      return { data: null, error: { message: 'No se pudo obtener la URL pública del avatar.' } };
    }

    return { data: urlData, error: null };
  }

  async insertarGasto(gasto: any) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: { message: 'Usuario no autenticado' } };
    }

    const resultado = await this.supabase
      .from('gastos')
      .insert([
        {
          ...gasto,
          user_id: user.id
        }
      ]);

    if (resultado.error?.code === 'PGRST204' && 'es_hormiga' in gasto) {
      const { es_hormiga, ...gastoSinMarca } = gasto;
      return await this.supabase.from('gastos').insert([{ ...gastoSinMarca, user_id: user.id }]);
    }

    return resultado;
  }

  async obtenerConfiguracionHormiga(): Promise<{ data: ConfiguracionGastoHormiga; error: any }> {
    const user = await this.obtenerUsuarioActual();
    if (!user) return { data: { ...this.configuracionHormigaPredeterminada }, error: null };

    const { data, error } = await this.supabase
      .from('configuracion_gastos_hormiga')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error || !data) {
      return { data: { ...this.configuracionHormigaPredeterminada }, error };
    }

    return {
      data: {
        frecuencia_minima: Number(data.frecuencia_minima),
        mensaje_moderacion: data.mensaje_moderador || data.mensaje_moderacion || this.configuracionHormigaPredeterminada.mensaje_moderacion,
        alertas_activas: data.alertas_activadas ?? data.alertas_activas ?? true
      },
      error: null
    };
  }

  async guardarConfiguracionHormiga(configuracion: ConfiguracionGastoHormiga) {
    const user = await this.obtenerUsuarioActual();
    if (!user) return { data: null, error: { message: 'Usuario no autenticado' } };

    const resultado = await this.supabase.from('configuracion_gastos_hormiga').upsert({
      user_id: user.id,
      frecuencia_minima: configuracion.frecuencia_minima,
      mensaje_moderador: configuracion.mensaje_moderacion,
      alertas_activadas: configuracion.alertas_activas
    }, { onConflict: 'user_id' });

    // Compatible con la primera versión de la tabla, que usaba otros nombres.
    if (resultado.error?.code === 'PGRST204') {
      return await this.supabase.from('configuracion_gastos_hormiga').upsert({
        user_id: user.id,
        frecuencia_minima: configuracion.frecuencia_minima,
        mensaje_moderacion: configuracion.mensaje_moderacion,
        alertas_activas: configuracion.alertas_activas
      }, { onConflict: 'user_id' });
    }
    return resultado;
  }

  esGastoHormiga(gasto: any) {
    return gasto.es_hormiga === true || String(gasto.categoria || '').trim().toLowerCase() === 'gasto hormiga';
  }

  analizarGastosHormiga(gastos: any[], configuracion: ConfiguracionGastoHormiga, fechaBase = new Date()) {
    const inicioActual = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
    const inicioSiguiente = new Date(fechaBase.getFullYear(), fechaBase.getMonth() + 1, 1);
    const inicioAnterior = new Date(fechaBase.getFullYear(), fechaBase.getMonth() - 1, 1);
    const fechaDeGasto = (gasto: any) => this.obtenerFechaLocal(String(gasto.fecha || ''));
    const esDelPeriodo = (gasto: any, inicio: Date, fin: Date) => {
      const fecha = fechaDeGasto(gasto);
      return fecha >= inicio && fecha < fin;
    };
    const actuales = gastos.filter(g => esDelPeriodo(g, inicioActual, inicioSiguiente));
    const anteriores = gastos.filter(g => esDelPeriodo(g, inicioAnterior, inicioActual));
    const esManual = (gasto: any) => this.esGastoHormiga(gasto);
    const agrupar = (lista: any[]) => lista.filter(esManual).reduce((map, gasto) => {
      const categoria = String(gasto.categoria || 'otros').trim().toLowerCase();
      const nombre = String(gasto.concepto || categoria).trim();
      const clave = categoria; // Se agrupa por categoría para una lectura clara en el resumen.
      if (!map[clave]) map[clave] = { categoria, nombre, cantidad: 0, total: 0 };
      map[clave].cantidad += 1;
      map[clave].total += Number(gasto.monto) || 0;
      return map;
    }, {} as Record<string, any>);
    const gruposActuales = agrupar(actuales);
    const gruposAnteriores = agrupar(anteriores);
    const totalMes = actuales.reduce((total, gasto) => total + (Number(gasto.monto) || 0), 0);
    let alertas: AlertaGastoHormiga[] = Object.entries(gruposActuales)
      .filter(([, grupo]: any) => grupo.cantidad >= configuracion.frecuencia_minima)
      .map(([clave, grupo]: any) => {
        const anterior = gruposAnteriores[clave]?.total || 0;
        const diferencia = grupo.total - anterior;
        return {
          ...grupo,
          clave,
          promedio: grupo.total / grupo.cantidad,
          porcentaje: totalMes ? (grupo.total / totalMes) * 100 : 0,
          anterior,
          diferencia,
          diferenciaPorcentual: anterior ? (diferencia / anterior) * 100 : null,
          proyeccionAnual: grupo.total * 12
        };
      })
      .sort((a, b) => b.total - a.total);
    const totalHormiga = actuales
      .filter(esManual)
      .reduce((total, gasto) => total + (Number(gasto.monto) || 0), 0);
    const cantidadHormiga = actuales.filter(esManual).length;
    const anterior = anteriores.filter(esManual).reduce((total, gasto) => total + (Number(gasto.monto) || 0), 0);
    const diferencia = totalHormiga - anterior;
    alertas = configuracion.alertas_activas && cantidadHormiga >= configuracion.frecuencia_minima ? [{
      clave: 'hormiguero', categoria: 'Gasto hormiga', nombre: 'Gastos hormiga', cantidad: cantidadHormiga,
      total: totalHormiga, promedio: totalHormiga / cantidadHormiga, porcentaje: totalMes ? totalHormiga / totalMes * 100 : 0,
      anterior, diferencia, diferenciaPorcentual: anterior ? diferencia / anterior * 100 : null, proyeccionAnual: totalHormiga * 12
    }] : [];
    const cantidadIndependientes = actuales.length - cantidadHormiga;
    return { alertas, totalMes, totalHormiga, cantidadHormiga, cantidadIndependientes, anterior, diferencia, diferenciaPorcentual: anterior ? diferencia / anterior * 100 : null, proyeccionAnual: totalHormiga * 12, otrosGastos: Math.max(0, totalMes - totalHormiga) };
  }

  async eliminarGasto(id: number) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: 'Usuario no autenticado' };
    }

    return await this.supabase
      .from('gastos')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);
  }

  async actualizarGasto(id: number, gasto: any) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: 'Usuario no autenticado' };
    }

    const resultado = await this.supabase
      .from('gastos')
      .update(gasto)
      .eq('id', id)
      .eq('user_id', user.id);

    if (resultado.error?.code === 'PGRST204' && 'es_hormiga' in gasto) {
      const { es_hormiga, ...gastoSinMarca } = gasto;
      return await this.supabase.from('gastos').update(gastoSinMarca).eq('id', id).eq('user_id', user.id);
    }

    return resultado;
  }

  async obtenerUltimosGastos(limite: number = 3) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: [], error: null };
    }

    return await this.supabase
      .from('gastos')
      .select('*')
      .eq('user_id', user.id)
      .order('id', { ascending: false })
      .limit(limite);
  }

  async obtenerIngresos() {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: [], error: null };
    }

    return await this.supabase
      .from('ingresos')
      .select('*')
      .eq('user_id', user.id)
      .order('fecha', { ascending: false });
  }

  async obtenerSemaforoGastoHormiga(fechaBase = new Date()): Promise<SemaforoGastoHormiga> {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return this.crearSemaforoGastoHormiga(0, [], 400, 800, 'limites predeterminados');
    }

    const [{ data: gastos }, { data: ingresos }] = await Promise.all([
      this.obtenerGastos(),
      this.obtenerIngresos()
    ]);

    const gastosLista = gastos || [];
    const ingresosLista = ingresos || [];
    const inicioMes = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
    const inicioSiguienteMes = new Date(fechaBase.getFullYear(), fechaBase.getMonth() + 1, 1);
    const gastosHormigaMes = gastosLista
      .filter((gasto: any) => this.esGastoHormiga(gasto))
      .filter((gasto: any) => {
        const fecha = this.obtenerFechaLocal(String(gasto?.fecha || ''));
        return fecha >= inicioMes && fecha < inicioSiguienteMes;
      })
      .map((gasto: any) => ({
        concepto: String(gasto?.concepto || gasto?.descripcion || gasto?.categoria || 'Gasto hormiga').trim(),
        categoria: String(gasto?.categoria || 'otros').trim(),
        monto: Number(gasto?.monto) || 0,
        fecha: String(gasto?.fecha || '')
      }))
      .sort((a: GastoHormigaMensual, b: GastoHormigaMensual) =>
        this.obtenerFechaLocal(b.fecha).getTime() - this.obtenerFechaLocal(a.fecha).getTime()
      );
    const totalHormigaMes = gastosHormigaMes
      .reduce((total: number, gasto: any) => total + (Number(gasto?.monto) || 0), 0);

    const limites = this.calcularLimitesHormigaPersonalizados(
      gastosLista,
      ingresosLista,
      user.user_metadata || {},
      fechaBase
    );

    return this.crearSemaforoGastoHormiga(
      totalHormigaMes,
      gastosHormigaMes,
      limites.limiteSaludable,
      limites.limitePrecaucion,
      limites.fuente
    );
  }

  async insertarIngreso(ingreso: any) {
    const user = await this.obtenerUsuarioActual();

    if (!user) {
      return { data: null, error: 'Usuario no autenticado' };
    }

    return await this.supabase
      .from('ingresos')
      .insert([
        {
          ...ingreso,
          user_id: user.id
        }
      ]);
  }

  private calcularLimitesHormigaPersonalizados(
    gastos: any[],
    ingresos: any[],
    metadata: Record<string, any>,
    fechaBase: Date
  ) {
    const presupuestoMensual = this.obtenerNumeroMetadata(
      metadata,
      ['presupuesto_mensual', 'presupuestoMensual', 'presupuesto']
    );
    const metaAhorro = this.obtenerNumeroMetadata(
      metadata,
      ['meta_ahorro', 'metaAhorro', 'ahorro_meta', 'ahorroMeta']
    );
    const ingresoMensualConfigurado = this.obtenerNumeroMetadata(
      metadata,
      ['ingreso_mensual', 'ingresoMensual', 'ingreso']
    );

    const basePlanificada = presupuestoMensual > 0
      ? Math.max(0, presupuestoMensual - metaAhorro)
      : Math.max(0, ingresoMensualConfigurado - metaAhorro);

    if (basePlanificada > 0) {
      return this.crearLimitesDesdeBase(basePlanificada, presupuestoMensual > 0 ? 'presupuesto configurado' : 'ingreso mensual configurado');
    }

    const ingresoMes = this.obtenerTotalIngresosDelMes(ingresos, fechaBase);

    if (ingresoMes > 0) {
      return this.crearLimitesDesdeBase(Math.max(0, ingresoMes - metaAhorro), 'ingresos registrados del mes');
    }

    const promedioTresMeses = this.obtenerPromedioHormigaTresMeses(gastos, fechaBase);

    if (promedioTresMeses > 0) {
      return {
        limiteSaludable: Math.max(100, promedioTresMeses * 0.8),
        limitePrecaucion: Math.max(200, promedioTresMeses * 1.2),
        fuente: 'promedio de los ultimos 3 meses'
      };
    }

    return {
      limiteSaludable: 400,
      limitePrecaucion: 800,
      fuente: 'limites predeterminados'
    };
  }

  private crearLimitesDesdeBase(baseMensual: number, fuente: string) {
    return {
      limiteSaludable: Math.max(100, baseMensual * 0.05),
      limitePrecaucion: Math.max(200, baseMensual * 0.10),
      fuente
    };
  }

  private crearSemaforoGastoHormiga(
    totalMensual: number,
    gastos: GastoHormigaMensual[],
    limiteSaludable: number,
    limitePrecaucion: number,
    fuenteLimites: string
  ): SemaforoGastoHormiga {
    if (totalMensual <= limiteSaludable) {
      return {
        totalMensual,
        cantidadGastos: gastos.length,
        gastos,
        limiteSaludable,
        limitePrecaucion,
        estado: 'saludable',
        icono: '\uD83D\uDFE2',
        etiqueta: 'Saludable',
        fuenteLimites
      };
    }

    if (totalMensual <= limitePrecaucion) {
      return {
        totalMensual,
        cantidadGastos: gastos.length,
        gastos,
        limiteSaludable,
        limitePrecaucion,
        estado: 'precaucion',
        icono: '\uD83D\uDFE1',
        etiqueta: 'Precaucion',
        fuenteLimites
      };
    }

    return {
      totalMensual,
      cantidadGastos: gastos.length,
      gastos,
      limiteSaludable,
      limitePrecaucion,
      estado: 'exceso',
      icono: '\uD83D\uDD34',
      etiqueta: 'Exceso',
      fuenteLimites
    };
  }

  private obtenerTotalIngresosDelMes(ingresos: any[], fechaBase: Date) {
    const inicioMes = new Date(fechaBase.getFullYear(), fechaBase.getMonth(), 1);
    const inicioSiguienteMes = new Date(fechaBase.getFullYear(), fechaBase.getMonth() + 1, 1);

    return ingresos
      .filter((ingreso: any) => {
        const fecha = this.obtenerFechaLocal(String(ingreso?.fecha || ''));
        return fecha >= inicioMes && fecha < inicioSiguienteMes;
      })
      .reduce((total: number, ingreso: any) => total + (Number(ingreso?.monto) || 0), 0);
  }

  private obtenerPromedioHormigaTresMeses(gastos: any[], fechaBase: Date) {
    const totales = [1, 2, 3].map((mesesAtras) => {
      const inicio = new Date(fechaBase.getFullYear(), fechaBase.getMonth() - mesesAtras, 1);
      const fin = new Date(fechaBase.getFullYear(), fechaBase.getMonth() - mesesAtras + 1, 1);

      return gastos
        .filter((gasto: any) => this.esGastoHormiga(gasto))
        .filter((gasto: any) => {
          const fecha = this.obtenerFechaLocal(String(gasto?.fecha || ''));
          return fecha >= inicio && fecha < fin;
        })
        .reduce((total: number, gasto: any) => total + (Number(gasto?.monto) || 0), 0);
    });

    const mesesConDatos = totales.filter(total => total > 0);

    if (!mesesConDatos.length) {
      return 0;
    }

    return mesesConDatos.reduce((total, monto) => total + monto, 0) / mesesConDatos.length;
  }

  private obtenerNumeroMetadata(metadata: Record<string, any>, llaves: string[]) {
    for (const llave of llaves) {
      const valor = Number(metadata[llave]);

      if (Number.isFinite(valor) && valor > 0) {
        return valor;
      }
    }

    return 0;
  }
}
