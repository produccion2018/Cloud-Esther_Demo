import { useEffect, useState } from "react";
import { CalendarDays, Copy, Loader2, RefreshCw, X } from "lucide-react";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { apagarCalendario, crearCalendario, verCalendario } from "@/lib/clinica/api";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { numeroWhatsApp, telefonoInternacional } from "@/lib/clinica/whatsapp";
import { IconoWhatsApp } from "@/components/cloud-esther/IconoWhatsApp";

/* Ubicación: src/components/cloud-esther/CalendarioCelular.tsx
   CALENDARIO DEL CELULAR: cada persona del equipo agrega SUS turnos al calendario de su celular
   (Google Calendar o el del iPhone) con un enlace secreto. Se actualiza solo. El calendario
   muestra el nombre y la inicial del apellido del paciente y la sede, nunca el tratamiento.
   El Administrador puede sacar el enlace de otra persona y mandárselo por WhatsApp. */

export function CalendarioCelular({ onClose, onToast }: { onClose: () => void; onToast: (m: string) => void }) {
  const real = useClinicaReal();
  const { miembros } = useEquipo();
  const esAdmin = real?.rol === "admin";
  const email = (real?.sesion.usuario.email ?? "").toLowerCase();
  const yo = miembros.find((m) => (m.email ?? "").toLowerCase() === email);
  const [quien, setQuien] = useState<string>(yo?.id ?? "");
  const [url, setUrl] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const miembro = miembros.find((m) => m.id === quien) ?? yo;
  const esOtro = !!miembro && miembro.id !== yo?.id;

  useEffect(() => {
    if (!real) return;
    let vivo = true;
    setError("");
    setUrl(null);
    verCalendario(real.slug, esOtro ? miembro?.id : undefined)
      .then((r) => vivo && setUrl(r.url))
      .catch((e) => vivo && setError(e instanceof Error ? e.message : "No se pudo ver el calendario"));
    return () => {
      vivo = false;
    };
  }, [real?.slug, quien]); // eslint-disable-line react-hooks/exhaustive-deps

  const crear = async () => {
    if (!real) return;
    setCargando(true);
    setError("");
    try {
      const r = await crearCalendario(real.slug, esOtro ? miembro?.id : undefined);
      setUrl(r.url);
      onToast(url ? "Enlace nuevo listo: el anterior dejó de funcionar" : "Enlace listo");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear el enlace");
    } finally {
      setCargando(false);
    }
  };
  const apagar = async () => {
    if (!real) return;
    setCargando(true);
    try {
      await apagarCalendario(real.slug, esOtro ? miembro?.id : undefined);
      setUrl(null);
      onToast("Enlace apagado: el calendario deja de actualizarse");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo apagar");
    } finally {
      setCargando(false);
    }
  };
  const webcal = url ? url.replace(/^https?:\/\//, "webcal://") : "";
  const google = url ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` : "";
  const tel = numeroWhatsApp(miembro?.phone ? telefonoInternacional(miembro.phone) : null);
  const texto = url
    ? `Hola ${miembro?.firstName ?? ""}, este es el enlace para ver tus turnos en el calendario de tu celular:\n\nGoogle Calendar: ${google}\niPhone: ${webcal}\n\nNo lo compartas: es solo tuyo.`
    : "";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Turnos en el calendario del celular"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CalendarDays className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Turnos en el calendario del celular</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tus turnos aparecen solos en Google Calendar o en el calendario del iPhone, y se actualizan cuando cambian.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        {!real ? (
          <p className="mt-4 rounded-2xl bg-sky-50 px-3 py-2.5 text-xs text-sky-800 ring-1 ring-sky-200">
            En el demo no se crea el enlace. En tu clínica, cada profesional toca «Agregar a Google Calendar» o «Agregar al
            iPhone» y desde ahí ve sus turnos en el celular, sin contraseñas.
          </p>
        ) : (
          <>
            {esAdmin && miembros.length > 1 && (
              <label className="mt-4 block">
                <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">De quién</span>
                <select
                  value={miembro?.id ?? ""}
                  onChange={(e) => setQuien(e.target.value)}
                  className="h-10 w-full rounded-xl border border-primary/15 bg-white px-3 text-sm outline-none focus:border-primary/40"
                >
                  {!yo && <option value="">Elegí una persona</option>}
                  {miembros.map((m) => (
                    <option key={m.id} value={m.id}>
                      {`${m.firstName} ${m.lastName}`.trim()}
                      {m.id === yo?.id ? " (vos)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
            {!error && !miembro && esAdmin && <p className="mt-3 text-xs text-muted-foreground">Elegí de quién es el calendario.</p>}
            {miembro && !url && !error && (
              <button type="button" className="btn-ce mt-4 w-full justify-center" onClick={() => void crear()} disabled={cargando}>
                {cargando ? <Loader2 className="size-4 animate-spin" /> : <CalendarDays className="size-4" />}
                {esOtro ? `Crear el enlace de ${miembro.firstName}` : "Crear mi enlace"}
              </button>
            )}
            {url && (
              <div className="mt-4 space-y-2">
                <a href={google} target="_blank" rel="noreferrer" className="btn-ce w-full justify-center">
                  Agregar a Google Calendar
                </a>
                <a href={webcal} className="btn-ce-outline w-full justify-center">
                  Agregar al iPhone
                </a>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-white px-3 py-1.5 text-xs font-semibold text-primary"
                    onClick={() => {
                      void navigator.clipboard?.writeText(url).then(() => onToast("Enlace copiado"));
                    }}
                  >
                    <Copy className="size-3.5" /> Copiar enlace
                  </button>
                  {esOtro && (
                    <a
                      href={`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <IconoWhatsApp className="size-3.5" /> Mandárselo
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={() => void crear()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted-foreground"
                  >
                    <RefreshCw className="size-3.5" /> Cambiar enlace
                  </button>
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={() => void apagar()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600"
                  >
                    Apagar
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        <ul className="mt-4 space-y-1 text-[11px] leading-5 text-muted-foreground">
          <li>· El calendario muestra el nombre y la inicial del apellido del paciente y la sede. Nunca el tratamiento.</li>
          <li>· El iPhone lo actualiza cada pocos minutos; Google Calendar, cada algunas horas.</li>
          <li>· El enlace es solo tuyo. Si se lo pasaste a alguien por error, tocá «Cambiar enlace».</li>
        </ul>
      </div>
    </div>
  );
}
