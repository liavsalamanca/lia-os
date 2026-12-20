// Buzón del Hub: los agentes de Claude Duet cambian aquí el estado de su gatito.
// Se despliega con --no-verify-jwt: el agente no tiene sesión, el acceso lo da la clave del Hub.
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { AGENTS_COLLECTION, handleHubUpdate } from '../_shared/hub.ts';

// La clave de servicio solo existe en el servidor de Supabase; nunca llega al navegador.
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve((request) =>
  handleHubUpdate(request, {
    async userForKeyHash(hash) {
      const { data, error } = await admin.from('hub_keys').select('user_id').eq('token_hash', hash).maybeSingle();
      if (error) throw error;
      return data?.user_id ?? null;
    },
    async agentsFor(userId) {
      const { data, error } = await admin.from('records').select('id, data').eq('user_id', userId).eq('collection', AGENTS_COLLECTION).eq('deleted', false).limit(500);
      if (error) throw error;
      return data ?? [];
    },
    // Solo toca el gatito de esa persona; Realtime avisa a sus dispositivos.
    async saveAgent(userId, id, data, modifiedAt) {
      const { error } = await admin
        .from('records')
        .upsert({ user_id: userId, collection: AGENTS_COLLECTION, id, data, deleted: false, modified_at: modifiedAt }, { onConflict: 'user_id,collection,id' });
      if (error) throw error;
    },
  }),
);
