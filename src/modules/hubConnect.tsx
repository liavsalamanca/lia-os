import { Check, Copy, Plug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cloud, useCloud } from '../app/cloud';
import { useUI } from '../app/ui';
import { Button, Dialog, Note } from '../design';

/** La clave se recuerda solo en este dispositivo: nunca se sincroniza ni llega al repositorio. */
const KEY_STORAGE = 'lia-os.hub-key';

type LocalKey = { key: string; endpoint: string };

function readKey(): LocalKey | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY_STORAGE) ?? 'null') as LocalKey | null;
    return value && typeof value.key === 'string' && typeof value.endpoint === 'string' ? value : null;
  } catch {
    return null;
  }
}

function writeKey(value: LocalKey | null) {
  try {
    if (value) localStorage.setItem(KEY_STORAGE, JSON.stringify(value));
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    // Sin almacenamiento, las instrucciones solo se pueden copiar ahora.
  }
  window.dispatchEvent(new Event('lia-os-hub-key'));
}

export function useHubKey() {
  const [value, setValue] = useState(readKey);
  useEffect(() => {
    const update = () => setValue(readKey());
    window.addEventListener('lia-os-hub-key', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('lia-os-hub-key', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return value;
}

/** Texto para pegar en una tarea de Claude Duet: el agente avisa a su gatito. */
export function duetInstruction(name: string, { key, endpoint }: LocalKey) {
  return [
    `Conexión con LIA OS: en el Hub de Lia eres el gatito «${name}». Cada vez que cambie tu situación, avísale con este comando:`,
    '',
    `curl -s -X POST '${endpoint}' -H 'x-hub-key: ${key}' -H 'content-type: application/json' -d '{"gatito": "${name}", "estado": "permiso", "pedido": "Qué necesitas de Lia, en una frase"}'`,
    '',
    'Estados: "trabajando" cuando empiezas o retomas; "permiso" si necesitas que apruebe algo; "respuesta" si necesitas que conteste una pregunta; "pausa" si te detienes; "terminado" cuando acabas.',
    'Con "permiso" y "respuesta" el pedido es obligatorio: es lo que Lia verá en la sala de juntas. Con los demás estados puedes omitirlo.',
    'La clave es privada: no la muestres ni la copies en otro lugar.',
  ].join('\n');
}

export function CopyButton({ text, label, done = 'Copiado' }: { text: string; label: string; done?: string }) {
  const { toast } = useUI();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast(done);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  };
  return (
    <Button size="sm" onClick={copy}>
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {label}
    </Button>
  );
}

/** Conecta los agentes de Duet con el Hub mediante una clave privada. */
export function ConnectDuet({ onClose, firstName }: { onClose: () => void; firstName: string }) {
  const { confirm, attempt } = useUI();
  const { email, needsLink, otherOwner } = useCloud();
  const local = useHubKey();
  const [createdAt, setCreatedAt] = useState<string | null | undefined>(undefined);
  const signedIn = Boolean(email) && !needsLink && !otherOwner;

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    cloud.hubKeyCreatedAt().then(
      (at) => {
        if (!alive) return;
        setCreatedAt(at);
        // Si se desconectó desde otro dispositivo, la clave guardada aquí ya no sirve.
        if (!at) writeKey(null);
      },
      () => alive && setCreatedAt(null),
    );
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const create = async () => {
    if (createdAt && !(await confirm('Se creará una clave nueva y la anterior dejará de funcionar. Tendrás que pegar de nuevo las instrucciones en tus tareas de Duet.', 'Crear clave nueva'))) return;
    await attempt(async () => {
      writeKey(await cloud.createHubKey());
      setCreatedAt(new Date().toISOString());
    }, 'Clave creada');
  };

  const remove = async () => {
    if (!(await confirm('Tus agentes de Duet ya no podrán cambiar el estado de los gatitos. Puedes volver a conectarlos cuando quieras.', 'Desconectar'))) return;
    await attempt(async () => {
      await cloud.deleteHubKey();
      writeKey(null);
      setCreatedAt(null);
    }, 'Duet desconectado');
  };

  return (
    <Dialog title="Conectar con Duet" onClose={onClose}>
      <div className="grid gap-3 p-5 text-sm">
        <p>Tus agentes de Claude Duet pueden avisarle a su gatito cuando necesitan tu permiso, cuando terminan o cuando vuelven a trabajar. El gatito cambia en segundos, en todos tus dispositivos.</p>
        {!signedIn ? (
          <Note>Primero inicia sesión y conecta este dispositivo en Configuración → Sincronización: los avisos llegan por la nube.</Note>
        ) : createdAt === undefined ? (
          <p className="text-muted">Consultando…</p>
        ) : local && createdAt ? (
          <>
            <p className="flex items-center gap-2 font-medium text-ok">
              <Plug size={16} aria-hidden /> Conectado desde el {new Date(createdAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}
            </p>
            <ol className="list-decimal grid gap-1 pl-5 text-[13px] text-muted">
              <li>Abre la oficina de un gatito y toca «Copiar instrucción para Duet».</li>
              <li>Pega el texto en el chat de su tarea en Duet.</li>
              <li>Repite con cada gatito. Solo hace falta una vez por tarea.</li>
            </ol>
            <details className="text-[13px]">
              <summary className="cursor-pointer text-wine">Ver un ejemplo</summary>
              <pre className="mt-2 overflow-auto rounded-md bg-sunken p-3 text-[11px] whitespace-pre-wrap">{duetInstruction(firstName, local)}</pre>
            </details>
            <Note>La clave solo sirve para cambiar el estado y el pedido de tus gatitos. Si crees que se filtró, crea una nueva.</Note>
          </>
        ) : createdAt ? (
          <Note>Ya creaste una clave en otro dispositivo. Para copiar las instrucciones aquí, crea una nueva; la anterior dejará de funcionar.</Note>
        ) : (
          <ol className="list-decimal grid gap-1 pl-5 text-[13px] text-muted">
            <li>Crea tu clave privada del Hub.</li>
            <li>En cada gatito copia su instrucción y pégala en su tarea de Duet.</li>
          </ol>
        )}
        {signedIn && createdAt !== undefined && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={local && createdAt ? 'quiet' : 'primary'} onClick={create}>
              {createdAt ? 'Crear clave nueva' : 'Crear clave del Hub'}
            </Button>
            {createdAt && (
              <Button size="sm" variant="danger" onClick={remove}>
                Desconectar
              </Button>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
