import { useEffect, useState } from "react";
import { CalendarOff, Plus, RotateCcw, X } from "lucide-react";
import { storeAgenda, type Feriado } from "@/lib/cloud-esther/agenda-store";
import {
  NOTA_FERIADOS,
  agregarCierre,
  quitarFeriado,
  sincronizarFeriadosPais,
} from "@/lib/cloud-esther/feriados-pais";
import { PAISES_BASE } from "@/lib/paises";
import { capitalizarSede } from "@/lib/utils";

/* Ubicación: src/components/cloud-esther/FeriadosClinica.tsx
   FERIADOS Y DÍAS QUE CIERRA LA CLÍNICA (el mismo panel en Configuración y en la Agenda).
   Los feriados nacionales se cargan solos según el país; la clínica quita los que trabaja y
   agrega sus cierres. La Agenda los marca y los turnos online no ofrecen esos días. */

const INPUT =
  "h-10 w-full rounded-xl border border-primary/12 bg-white px-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:border-primary/45 focus:ring-4 focus:ring-primary/10 dark:bg-card";

const ETIQ = "mb-1 block text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground";

const hoyIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const lindo = (iso: string, conDia = true) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("es-AR", {
    ...(conDia ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
  });

const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

type Fila = { f: Feriado; desde: string; hasta: string; dias: number };

export function FeriadosClinica({
  pais,
  puedeEditar,
  onToast,
}: {
  pais: string;
  puedeEditar: boolean;
  onToast: (m: string) => void;
}) {
  const { feriados = [], turnos } = storeAgenda.usar();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const anioHoy = new Date().getFullYear();
  const [anio, setAnio] = useState(anioHoy);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [motivo, setMotivo] = useState("");
  if (!montado) return null;

  const P = pais.toUpperCase();
  const nombrePais = PAISES_BASE.find((p) => p.codigo === P)?.nombre ?? "";
  const hoy = hoyIso();

  // Los días seguidos de un mismo cierre se muestran juntos
  const delAnio = feriados.filter((f) => f.fecha.startsWith(String(anio)));
  const filas: Fila[] = [];
  for (const f of delAnio) {
    const ult = filas[filas.length - 1];
    if (f.grupo && ult && ult.f.grupo === f.grupo) {
      ult.hasta = f.fecha;
      ult.dias++;
    } else filas.push({ f, desde: f.fecha, hasta: f.fecha, dias: 1 });
  }
  const turnosEn = (d: string, h: string) =>
    turnos.filter((t) => t.fecha >= d && t.fecha <= h && t.estado !== "Cancelada").length;

  const cerrar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desde || !motivo.trim()) return;
    if (hasta && hasta < desde) return onToast("La fecha «hasta» tiene que ser después de «desde»");
    const n = agregarCierre(desde, hasta, capitalizarSede(motivo.trim()).slice(0, 60));
    const k = turnosEn(desde, hasta || desde);
    setDesde("");
    setHasta("");
    setMotivo("");
    onToast(
      n
        ? `Listo: ${n === 1 ? "ese día queda cerrado" : `${n} días cerrados`}${k ? `. Ojo: hay ${k} turno${k === 1 ? "" : "s"} para pasar` : ""}`
        : "Esos días ya estaban cargados",
    );
  };

  const recargar = () => {
    const st = storeAgenda.leer();
    if (st.feriadosPais) storeAgenda.poner({ ...st, feriadosPais: { ...st.feriadosPais, anios: [], quitados: [] } });
    sincronizarFeriadosPais(P);
    onToast(`Feriados de ${nombrePais || "tu país"} cargados de nuevo`);
  };

  return (
    <div className="space-y-4">
      {!P ? (
        <p className="rounded-2xl bg-amber-500/10 px-3 py-2.5 text-sm text-amber-800">
          Elegí el país de tu clínica en <b>Información de la clínica</b> y los feriados nacionales se cargan solos.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-primary/[0.04] px-3 py-2.5 text-xs text-foreground/80">
          <span>
            Feriados nacionales de <b>{nombrePais || P}</b> cargados solos. Quitá los días que atendés.{" "}
            {NOTA_FERIADOS[P] ?? ""}
          </span>
          {puedeEditar && (
            <button type="button" onClick={recargar} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
              <RotateCcw className="size-3.5" /> Volver a cargarlos
            </button>
          )}
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={cerrar} data-movil="1col" className="grid gap-2 sm:grid-cols-[160px_190px_1fr_auto]">
          <label className="block">
            <span className={ETIQ}>Cierra el</span>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={INPUT} aria-label="Cierra desde" />
          </label>
          <label className="block">
            <span className={ETIQ}>Hasta (si son varios días)</span>
            <input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} className={INPUT} aria-label="Hasta (opcional)" />
          </label>
          <label className="block">
            <span className={ETIQ}>Motivo</span>
            <input
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej.: Vacaciones, Feriado de la ciudad"
              className={INPUT}
              aria-label="Motivo"
            />
          </label>
          <button type="submit" disabled={!desde || !motivo.trim()} className="btn-ce !min-h-10 justify-center self-end disabled:opacity-50">
            <Plus className="size-4" /> Cerrar esos días
          </button>
        </form>
      )}

      <div className="flex items-center gap-1.5">
        {[anioHoy, anioHoy + 1].map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => setAnio(y)}
            aria-pressed={anio === y}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${anio === y ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-primary/[0.06]"}`}
          >
            {y}
          </button>
        ))}
        <span className="ml-auto text-[11px] text-muted-foreground">
          {delAnio.length} día{delAnio.length === 1 ? "" : "s"} sin atención
        </span>
      </div>

      {filas.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-primary/20 px-4 py-6 text-center">
          <CalendarOff className="size-5 text-muted-foreground" />
          <p className="text-sm font-semibold">Sin días cerrados en {anio}</p>
          <p className="text-xs text-muted-foreground">Cargá los días que la clínica no atiende.</p>
        </div>
      ) : (
        <ul data-movil="1col" className="grid gap-1.5 sm:grid-cols-2">
          {filas.map(({ f, desde: d, hasta: h, dias }) => {
            const k = d >= hoy ? turnosEn(d, h) : 0;
            const pasado = h < hoy;
            return (
              <li
                key={f.id}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${pasado ? "border-border/60 opacity-60" : f.origen === "pais" ? "border-rose-200 bg-rose-50/50 dark:border-rose-500/30 dark:bg-rose-500/5" : "border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/5"}`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl text-xs font-bold text-white ${f.origen === "pais" ? "bg-gradient-to-br from-rose-500 to-pink-500" : "bg-gradient-to-br from-amber-500 to-orange-500"}`}
                >
                  {Number(d.slice(8, 10))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{f.nombre}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {mayus(dias > 1 ? `${lindo(d, false)} al ${lindo(h, false)} · ${dias} días` : lindo(d))}
                    {" · "}
                    {f.origen === "pais" ? "Feriado nacional" : "Cierre de la clínica"}
                    {k > 0 && <b className="text-destructive"> · {k} turno{k === 1 ? "" : "s"} para pasar</b>}
                  </span>
                </span>
                {puedeEditar && (
                  <button
                    type="button"
                    onClick={() => {
                      quitarFeriado(f);
                      onToast(f.origen === "pais" ? "Listo: ese día se atiende" : "Cierre quitado");
                    }}
                    aria-label={`Quitar ${f.nombre}`}
                    title={f.origen === "pais" ? "Este día atendemos" : "Quitar"}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">
        Estos días se marcan en la Agenda y en los turnos online no se ofrecen horarios. Si igual das un turno, la Agenda te avisa antes.
      </p>
    </div>
  );
}
