import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

interface GastoPendiente {
  concepto: string;
  categoria: string;
  monto: number;
  fecha: string;
  descripcion?: string;
  metodo_pago?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const whapiToken = Deno.env.get('WHAPI_TOKEN') || '';

    if (!supabaseUrl || !anonKey || !serviceRoleKey || !whapiToken) {
      return json({ error: 'Faltan variables de entorno.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const {
      data: { user },
      error: userError
    } = await supabaseUser.auth.getUser();

    if (userError || !user) {
      return json({ error: 'Usuario no autenticado.' }, 401);
    }

    const { gasto } = await req.json() as { gasto?: GastoPendiente };

    if (!gasto?.concepto || !gasto?.monto) {
      return json({ error: 'Concepto y monto son obligatorios.' }, 400);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: perfil, error: perfilError } = await supabaseAdmin
      .from('perfiles')
      .select('telefono, notificaciones_whatsapp_activas')
      .eq('id', user.id)
      .maybeSingle();

    if (perfilError) {
      return json({ error: perfilError.message }, 500);
    }

    const telefono = String(perfil?.telefono || user.user_metadata?.telefono || '').trim();

    if (!telefono) {
      return json({ error: 'El perfil no tiene telefono configurado.' }, 400);
    }

    if (perfil?.notificaciones_whatsapp_activas === false) {
      return json({ error: 'Las notificaciones de WhatsApp estan desactivadas.' }, 400);
    }

    const { data: confirmacion, error: confirmacionError } = await supabaseAdmin
      .from('confirmaciones_gasto_hormiga')
      .insert({
        user_id: user.id,
        telefono,
        concepto: gasto.concepto,
        categoria: gasto.categoria || 'otros',
        monto: gasto.monto,
        fecha: gasto.fecha,
        descripcion: gasto.descripcion || null,
        metodo_pago: gasto.metodo_pago || 'efectivo'
      })
      .select('id')
      .single();

    if (confirmacionError || !confirmacion) {
      return json({ error: confirmacionError?.message || 'No se pudo crear la confirmacion.' }, 500);
    }

    const monto = Number(gasto.monto).toLocaleString('es-MX', {
      style: 'currency',
      currency: 'MXN'
    });
    const texto = `Detecte un gasto de ${monto} en ${gasto.concepto}.\n\nDeseas registrarlo como gasto hormiga?`;
    const botones = [
      { id: `hormiga:${confirmacion.id}:registrar`, title: 'Si, registrar' },
      { id: `hormiga:${confirmacion.id}:no`, title: 'No' },
      { id: `hormiga:${confirmacion.id}:cambiar_categoria`, title: 'Cambiar categoria' }
    ];

    const whapiResponse = await fetch('https://gate.whapi.cloud/messages/interactive', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${whapiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to: telefono,
        type: 'button',
        body: { text: texto },
        action: {
          buttons: botones.map((boton) => ({
            type: 'reply',
            reply: boton
          }))
        }
      })
    });

    const whapiData = await whapiResponse.json().catch(() => null);

    if (!whapiResponse.ok) {
      await supabaseAdmin
        .from('confirmaciones_gasto_hormiga')
        .update({ estado: 'expirado', opcion_elegida: 'error_whapi' })
        .eq('id', confirmacion.id);

      return json({ error: 'WHAPI rechazo el mensaje.', detail: whapiData }, 502);
    }

    await supabaseAdmin
      .from('confirmaciones_gasto_hormiga')
      .update({ whapi_message_id: whapiData?.id || whapiData?.message?.id || null })
      .eq('id', confirmacion.id);

    return json({ ok: true, confirmacion_id: confirmacion.id });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Error desconocido' }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  });
}
