import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !serviceRoleKey) {
      return json({ error: 'Faltan variables de entorno.' }, 500);
    }

    const payload = await req.json();
    const respuesta = extraerRespuestaBoton(payload);

    if (!respuesta) {
      return json({ ok: true, ignored: true });
    }

    const [, confirmacionId, opcion] = respuesta.id.split(':');

    if (!confirmacionId || !opcion) {
      return json({ error: 'Identificador de boton invalido.' }, 400);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: confirmacion, error: confirmacionError } = await supabaseAdmin
      .from('confirmaciones_gasto_hormiga')
      .select('*')
      .eq('id', confirmacionId)
      .maybeSingle();

    if (confirmacionError) {
      return json({ error: confirmacionError.message }, 500);
    }

    if (!confirmacion || confirmacion.estado !== 'pendiente') {
      return json({ ok: true, ignored: true });
    }

    if (new Date(confirmacion.expires_at).getTime() < Date.now()) {
      await supabaseAdmin
        .from('confirmaciones_gasto_hormiga')
        .update({
          estado: 'expirado',
          opcion_elegida: respuesta.texto,
          responded_at: new Date().toISOString()
        })
        .eq('id', confirmacionId);

      return json({ ok: true, expired: true });
    }

    if (opcion === 'registrar') {
      const { error: insertError } = await supabaseAdmin
        .from('gastos')
        .insert({
          user_id: confirmacion.user_id,
          concepto: confirmacion.concepto,
          categoria: confirmacion.categoria,
          monto: confirmacion.monto,
          fecha: confirmacion.fecha,
          descripcion: confirmacion.descripcion,
          metodo_pago: confirmacion.metodo_pago,
          es_hormiga: true
        });

      if (insertError) {
        return json({ error: insertError.message }, 500);
      }

      await actualizarConfirmacion(supabaseAdmin, confirmacionId, 'registrado', respuesta.texto);
      return json({ ok: true, estado: 'registrado' });
    }

    if (opcion === 'cambiar_categoria') {
      await actualizarConfirmacion(supabaseAdmin, confirmacionId, 'cambiar_categoria', respuesta.texto);
      return json({ ok: true, estado: 'cambiar_categoria' });
    }

    await actualizarConfirmacion(supabaseAdmin, confirmacionId, 'descartado', respuesta.texto);
    return json({ ok: true, estado: 'descartado' });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Error desconocido' }, 500);
  }
});

function extraerRespuestaBoton(payload: any): { id: string; texto: string } | null {
  const candidato =
    payload?.messages?.[0]?.interactive?.button_reply ||
    payload?.messages?.[0]?.button ||
    payload?.message?.interactive?.button_reply ||
    payload?.message?.button ||
    payload?.interactive?.button_reply ||
    payload?.button;

  const id = candidato?.id || candidato?.payload || candidato?.text;
  const texto = candidato?.title || candidato?.text || id;

  if (typeof id !== 'string' || !id.startsWith('hormiga:')) {
    return null;
  }

  return { id, texto: String(texto || id) };
}

async function actualizarConfirmacion(
  supabaseAdmin: any,
  id: string,
  estado: string,
  opcionElegida: string
) {
  await supabaseAdmin
    .from('confirmaciones_gasto_hormiga')
    .update({
      estado,
      opcion_elegida: opcionElegida,
      responded_at: new Date().toISOString()
    })
    .eq('id', id);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  });
}
