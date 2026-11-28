import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, Copy, KeyRound, Loader2, Send, Trash2, Webhook as IconoWebhook, X, XCircle } from "lucide-react";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import {
  borrarWebhook,
  cambiarWebhook,
  crearWebhook,
  probarWebhook,
  secretoWebhook,
  verWebhooks,
  type Webhook,
} from "@/lib/clinica/api";

/* Ubicación: src/components/cloud-esther/WebhooksClinica.tsx
   WEBHOOKS (Plus y Enterprise): el sistema de la clínica recibe un aviso FIRMADO cada vez que
   hay un turno nuevo, reprogramado, cancelado o atendido, un paciente nuevo o un cobro.
   El secreto para verificar la firma se muestra UNA sola vez. Se ve si cada aviso llegó. */

const NOMBRE: Record<string, string> = {
  "turno.creado": "Turno nuevo",
  "turno.reprogramado": "Turno reprogramado",
  "turno.cancelado": "Turno cancelado",
  "turno.atendido": "Turno atendido",
  "paciente.creado": "Paciente nuevo",
  "cobro.registrado": "Cobro registrado",
  prueba: "Prueba",
};
const TODOS = Object.keys(NOMBRE).filter((k) => k !== "prueba");
const INPUT = "h-10 w-full rounded-xl border border-primary/15 bg-white px-3 text-sm outline-none focus:border-primary/40";

export function WebhooksClinica({ onClose, onToast }: { onClose: () => void; onToast: (m: string) => void }) {
  const real = useClinicaReal();
  const [lista, setLista] = useState<Webhook[] | null>(null);
  const [url, setUrl] = useState("");
  const [eventos, setEventos] = useState<string[]>(["turno.creado", "turno.cancelado"]);
  const [secreto, setSecreto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [ayuda, setAyuda] = useState(false);

  const cargar = () => {
    if (!real) return;
    verWebhooks(real.slug)
      .then((r) => setLista(r.webhooks))
      .catch((e) => setError(e instanceof Error ? e.message : "No se pudieron ver los webhooks"));
  };
  useEffect(cargar, [real?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const hacer = async (clave: string, fn: () => Promise<void>) => {
    setOcupado(clave);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo hacer");
    } finally {
      setOcupado("");
    }
  };
  const crear = () =>
    hacer("crear", async () => {
      if (!real) return;
      if (!/^https:\/\//.test(url.trim())) throw new Error("La dirección tiene que empezar con https://");
      const r = await crearWebhook(real.slug, url.trim(), eventos);
      setSecreto(r.secreto);
      setUrl("");
      onToast("Webhook creado");
      cargar();
    });
  const fecha = (iso: string) =>
    new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Webhooks"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <IconoWebhook className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Webhooks</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tu sistema recibe un aviso firmado cada vez que hay un turno, un paciente o un cobro nuevo. Lo usa quien tiene
                su propio sistema o un programador.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        {!real ? (
          <p className="mt-4 rounded-2xl bg-sky-50 px-3 py-2.5 text-xs text-sky-800 ring-1 ring-sky-200">
            En el demo no se mandan avisos. En tu clínica, el Administrador pega la dirección de su sistema (https), elige qué
            avisos quiere y desde ese momento le llegan firmados.
          </p>
        ) : (
          <>
            {secreto && (
              <div className="mt-4 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
                <p className="text-sm font-semibold text-amber-900">Guardá este secreto ahora: no se vuelve a mostrar</p>
                <p className="mt-0.5 text-[11px] text-amber-800">Con él tu sistema verifica que el aviso viene de Cloud Esther.</p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2 py-1.5 text-xs">{secreto}</code>
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900"
                    onClick={() => void navigator.clipboard?.writeText(secreto).then(() => onToast("Secreto copiado"))}
                  >
                    <Copy className="size-3.5" /> Copiar
                  </button>
                </div>
                <button type="button" className="mt-2 text-xs font-semibold text-amber-900 underline" onClick={() => setSecreto(null)}>
                  Ya lo guardé
                </button>
              </div>
            )}
            {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

            <div className="mt-4 space-y-2">
              {lista === null && !error && (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Cargando…
                </p>
              )}
              {lista?.map((w) => {
                const ultimo = w.envios[0];
                return (
                  <div key={w.id} className="rounded-2xl border border-primary/12 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{w.url}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{w.eventos.map((e) => NOMBRE[e] ?? e).join(" · ")}</p>
                        {ultimo && (
                          <p className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${ultimo.ok ? "text-emerald-700" : "text-rose-600"}`}>
                            {ultimo.ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}
                            Último aviso: {ultimo.ok ? "llegó" : `no llegó (${ultimo.codigo || "sin respuesta"})`} · {fecha(ultimo.fecha)}
                          </p>
                        )}
                      </div>
                      <label className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={w.activo}
                          onChange={(e) =>
                            void hacer(w.id, async () => {
                              await cambiarWebhook(real.slug, w.id, { activo: e.target.checked });
                              cargar();
                            })
                          }
                          className="size-4 accent-[var(--color-primary)]"
                        />
                        {w.activo ? "Activo" : "Apagado"}
                      </label>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={!!ocupado}
                        onClick={() =>
                          void hacer(w.id, async () => {
                            const r = await probarWebhook(real.slug, w.id);
                            onToast(r.ok ? `Llegó (respondió ${r.codigo} en ${r.ms} ms)` : `No llegó: ${r.codigo ? `respondió ${r.codigo}` : "no respondió"}`);
                            cargar();
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-white px-3 py-1 text-xs font-semibold text-primary"
                      >
                        {ocupado === w.id ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />} Probar
                      </button>
                      <button
                        type="button"
                        onClick={() => setAbierto(abierto === w.id ? null : w.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-muted-foreground"
                      >
                        <ChevronDown className={`size-3.5 transition ${abierto === w.id ? "rotate-180" : ""}`} /> Envíos
                      </button>
                      <button
                        type="button"
                        disabled={!!ocupado}
                        onClick={() =>
                          void hacer(w.id, async () => {
                            setSecreto((await secretoWebhook(real.slug, w.id)).secreto);
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-3 py-1 text-xs font-semibold text-muted-foreground"
                      >
                        <KeyRound className="size-3.5" /> Secreto nuevo
                      </button>
                      <button
                        type="button"
                        disabled={!!ocupado}
                        onClick={() =>
                          void hacer(w.id, async () => {
                            await borrarWebhook(real.slug, w.id);
                            onToast("Webhook borrado");
                            cargar();
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-semibold text-rose-600"
                      >
                        <Trash2 className="size-3.5" /> Borrar
                      </button>
                    </div>
                    {abierto === w.id && (
                      <ul className="mt-2 space-y-1 border-t border-primary/[0.07] pt-2 text-[11.5px]">
                        {w.envios.length === 0 && <li className="text-muted-foreground">Todavía no se mandó nada.</li>}
                        {w.envios.map((e) => (
                          <li key={`${e.id}-${e.intento}`} className="flex items-center justify-between gap-2">
                            <span className="min-w-0 truncate">
                              {NOMBRE[e.evento] ?? e.evento}
                              {e.intento > 1 ? ` · intento ${e.intento}` : ""}
                            </span>
                            <span className={`shrink-0 font-semibold ${e.ok ? "text-emerald-700" : "text-rose-600"}`}>
                              {e.ok ? "Llegó" : `Falló (${e.codigo || "sin respuesta"})`} · {fecha(e.fecha)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {lista && lista.length < 3 && (
              <div className="mt-4 rounded-2xl bg-primary/[0.035] p-3">
                <p className="text-sm font-semibold">Nuevo webhook</p>
                <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://tu-sistema.com/avisos" className={`${INPUT} mt-2`} aria-label="Dirección del webhook" />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TODOS.map((e) => {
                    const on = eventos.includes(e);
                    return (
                      <button
                        key={e}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setEventos((p) => (on ? p.filter((x) => x !== e) : [...p, e]))}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-primary/20 bg-white text-foreground/80"}`}
                      >
                        {NOMBRE[e]}
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="btn-ce mt-3" disabled={ocupado === "crear" || !eventos.length || !url.trim()} onClick={() => void crear()}>
                  {ocupado === "crear" ? <Loader2 className="size-4 animate-spin" /> : <IconoWebhook className="size-4" />} Crear webhook
                </button>
              </div>
            )}

            <button type="button" onClick={() => setAyuda((v) => !v)} className="mt-4 text-xs font-semibold text-primary hover:underline">
              {ayuda ? "Ocultar" : "Para el programador: cómo llega cada aviso"}
            </button>
            {ayuda && (
              <div className="mt-2 space-y-1.5 rounded-2xl bg-muted/50 p-3 text-[11.5px] leading-5 text-foreground/85">
                <p>
                  Llega un <b>POST</b> con JSON: <code>{"{ id, evento, fecha, clinica, datos }"}</code>.
                </p>
                <p>
                  Encabezados: <code>X-CloudEsther-Evento</code>, <code>X-CloudEsther-Id</code> (si llega dos veces es el mismo),{" "}
                  <code>X-CloudEsther-Fecha</code> y <code>X-CloudEsther-Firma</code>.
                </p>
                <p>
                  Firma: <code>sha256=</code> + HMAC-SHA256 con tu secreto de <code>fecha + "." + cuerpo</code>. Si no respondés 2xx, se
                  reintenta al minuto y a los 5 minutos.
                </p>
                <p>Los avisos no llevan el tratamiento ni datos de salud.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
