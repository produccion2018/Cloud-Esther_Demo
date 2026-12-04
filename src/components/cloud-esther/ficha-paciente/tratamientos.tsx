/* Ubicación: src/components/cloud-esther/ficha-paciente/tratamientos.tsx

   Tratamientos: plan, sesiones y pasos.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { useState, type FormEvent } from "react";
import { storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { normalizarBusqueda } from "@/lib/utils";
import {
  Plus,
  X,
  ChevronDown,
  Stethoscope,
  ReceiptText,
  CalendarDays,
  Check,
  Printer,
  Activity,
  PackageCheck,
  Clock3,
  RotateCw,
  CircleDollarSign,
  PencilLine,
  MessageCircle,
  ClipboardCheck,
} from "lucide-react";
import { documentoPDF } from "@/lib/descargas";
import { membreteHTML, useMarca } from "@/lib/cloud-esther/marca";
import { usePaisClinica } from "@/lib/cloud-esther/coberturas";
import { Autocompletar } from "@/components/ui/autocompletar";
import { PAISES_BASE } from "@/lib/paises";
import { storePresupuestos } from "@/lib/cloud-esther/presupuestos-store";
import {
  plantillasIndicaciones,
  setComunicacion,
  storeComunicacion,
} from "@/lib/cloud-esther/comunicacion-store";
import {
  Acciones,
  BTN_PRIMARIO,
  BTN_SECUNDARIO,
  Badge,
  BotonBorrar,
  BotonMini,
  CIRCULO_ICONO,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  Modal,
  type PropsSeccion,
  SelectField,
  SelectId,
  TEXTAREA,
  TONO_TRATAMIENTO,
  type Tono,
  useProfesionales,
} from "@/components/cloud-esther/ficha-paciente/comun";
import { ResumenCuenta } from "@/components/cloud-esther/ficha-paciente/cuenta";
import {
  type ContextoPaciente,
  DIAS_TRATAMIENTO_INCONCLUSO,
  ESTADOS_TRATAMIENTO,
  ETAPAS_PLAN,
  type EstadoTratamiento,
  type PresupuestoPaciente,
  type PrioridadTratamiento,
  type SesionTratamiento,
  type TratamientoPaciente,
  diasDesdeFecha,
  escapar,
  formatearFecha,
  formatearMonto,
  hoyISO,
  ultimaActividadTratamiento,
} from "@/components/cloud-esther/ficha-paciente/registros";
import { TurnoForm, agendarTurnoPaciente } from "@/components/cloud-esther/ficha-paciente/turnos";

/* ───────────── Tratamientos ───────────── */

/* Nombres de prácticas y sesiones orientativas (SIN precios: los precios los pone cada clínica en
   Presupuestos → Aranceles, en su moneda y para su país). Solo se usa si la clínica no cargó aranceles. */
export const CATALOGO_TRATAMIENTOS: Record<string, { sesiones: number }> = {
  "Primera consulta": { sesiones: 1 },
  Control: { sesiones: 1 },
  "Limpieza dental": { sesiones: 1 },
  Restauración: { sesiones: 1 },
  "Restauración estética": { sesiones: 2 },
  Endodoncia: { sesiones: 3 },
  Extracción: { sesiones: 1 },
  "Control de ortodoncia": { sesiones: 12 },
  Blanqueamiento: { sesiones: 2 },
  "Evaluación de implante": { sesiones: 1 },
  Implante: { sesiones: 4 },
  Corona: { sesiones: 3 },
  Urgencia: { sesiones: 1 },
};

export const PRIORIDADES_TRATAMIENTO = ["Alta", "Media", "Baja"] as const;
export const TONO_PRIORIDAD: Record<PrioridadTratamiento, Tono> = {
  Alta: "rojo",
  Media: "ambar",
  Baja: "gris",
};
export const PASOS_TRATAMIENTO = [
  "Pendiente",
  "Planificado",
  "En tratamiento",
  "Completado",
] as const;

/** Piezas válidas en notación FDI (permanentes 11–48 y temporales 51–85). */
/** Código de la moneda de la clínica (ARS, UYU, CLP…) según su país. */
export function useCodigoMoneda() {
  const pais = usePaisClinica();
  return PAISES_BASE.find((p) => p.codigo === pais)?.moneda.split(/[\s·/]/)[0] || "ARS";
}

/** Cantidad de piezas escritas («36, 37» → 2). Sin piezas = 1. */
export const cantidadPiezas = (pieza: string) =>
  Math.max(1, pieza.split(/[,\s-]+/).filter((p) => /^\d{2}$/.test(p)).length);

/** Lo que reconoce la cobertura del paciente para ese arancel (nomenclador de Coberturas). */
export function coberturaDeArancel(arancelId: string, cobertura: string | undefined) {
  if (!cobertura?.trim()) return null;
  const { coberturas = [], nomenclador = [] } = storePresupuestos.leer();
  const k = cobertura.trim().toLowerCase();
  const c = coberturas.find((x) => x.activa && x.nombre.trim().toLowerCase() === k);
  if (!c) return null;
  const v = nomenclador.find((n) => n.arancelId === arancelId)?.valores[c.id];
  return v && (v.cubre > 0 || v.coseguro > 0) ? { nombre: c.nombre, ...v } : null;
}

export function piezaValida(pieza: string) {
  return pieza
    .split(/[,\s-]+/)
    .filter(Boolean)
    .every((p) => /^([1-4][1-8]|[5-8][1-5])$/.test(p));
}

export function TratamientoForm({
  inicial,
  presupuestos,
  onSubmit,
  onCancel,
  cobertura,
}: {
  inicial?: TratamientoPaciente | undefined;
  presupuestos: PresupuestoPaciente[];
  onSubmit: (t: Omit<TratamientoPaciente, "id">) => void;
  onCancel: () => void;
  /** Cobertura del paciente (obra social, prepaga…): muestra lo que reconoce */
  cobertura?: string | undefined;
}) {
  const profesionales = useProfesionales();
  const moneda = useCodigoMoneda();
  // Aranceles de la clínica (Presupuestos → Aranceles). Sin aranceles cargados: catálogo orientativo.
  const aranceles = storePresupuestos.usar().aranceles.filter((a) => a.activo);
  const [arancelId, setArancelId] = useState<string | null>(inicial?.arancelId ?? null);
  const [costoAMano, setCostoAMano] = useState(!!inicial);
  const arancel = aranceles.find((a) => a.id === arancelId) ?? null;
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [pieza, setPieza] = useState(inicial?.pieza ?? "");
  const [estado, setEstado] = useState<EstadoTratamiento>(inicial?.estado ?? "Planificado");
  const [prioridad, setPrioridad] = useState<PrioridadTratamiento>(inicial?.prioridad ?? "Media");
  const [profesional, setProfesional] = useState(inicial?.profesional ?? profesionales[0] ?? "");
  const [inicio, setInicio] = useState(inicial?.inicio ?? hoyISO());
  const [sesionesPlan, setSesionesPlan] = useState(String(inicial?.sesionesPlan ?? 1));
  const [costo, setCosto] = useState(inicial?.costo ? String(inicial.costo) : "");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [diagnostico, setDiagnostico] = useState(inicial?.diagnostico ?? "");
  const [evolucion, setEvolucion] = useState(inicial?.evolucion ?? "");
  const [presupuestoId, setPresupuestoId] = useState<number | null>(inicial?.presupuestoId ?? null);
  const [etapa, setEtapa] = useState(inicial?.etapa ?? "");
  const [opcion, setOpcion] = useState<"" | "A" | "B">(inicial?.opcion ?? "");
  const [error, setError] = useState("");

  // Al elegir una práctica se sugieren sesiones y valor (se pueden cambiar).
  // Primero los ARANCELES de la clínica (su precio, en su moneda); si no tiene, el catálogo orientativo.
  const elegirNombre = (v: string) => {
    setNombre(v);
    const k = v.trim().toLowerCase();
    const a = aranceles.find(
      (x) => x.nombre.trim().toLowerCase() === k || `${x.codigo} · ${x.nombre}`.toLowerCase() === k,
    );
    if (a) {
      setNombre(a.nombre);
      setArancelId(a.id);
      if (!inicial) setSesionesPlan(String(a.sesiones ?? 1));
      if (!costoAMano) setCosto(String(a.precio * cantidadPiezas(pieza)));
      return;
    }
    if (
      arancelId &&
      aranceles
        .find((x) => x.id === arancelId)
        ?.nombre.trim()
        .toLowerCase() !== k
    )
      setArancelId(null);
    const sugerido = aranceles.length ? undefined : CATALOGO_TRATAMIENTOS[v];
    if (sugerido && !inicial) setSesionesPlan(String(sugerido.sesiones));
  };
  // Varias piezas: el valor se multiplica por pieza (si no lo cambiaste a mano)
  const cambiarPieza = (v: string) => {
    setPieza(v);
    if (arancel && !costoAMano) setCosto(String(arancel.precio * cantidadPiezas(v)));
  };
  const sugerirPractica = (t: string) => {
    const q = normalizarBusqueda(t);
    if (!aranceles.length)
      return Object.keys(CATALOGO_TRATAMIENTOS)
        .filter((n) => !q || normalizarBusqueda(n).includes(q))
        .slice(0, 8);
    return aranceles
      .filter((a) => !q || normalizarBusqueda(`${a.codigo} ${a.nombre} ${a.categoria}`).includes(q))
      .slice(0, 8)
      .map((a) => a.nombre);
  };
  const cubre = arancel ? coberturaDeArancel(arancel.id, cobertura) : null;

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (pieza.trim() && !piezaValida(pieza.trim())) {
      setError(
        "Revisá la pieza: usá la numeración FDI (11 a 48, o 51 a 85 en temporales). Podés separar varias con coma.",
      );
      return;
    }
    onSubmit({
      nombre: nombre.trim(),
      pieza: pieza.trim(),
      estado,
      prioridad,
      profesional,
      inicio,
      sesionesPlan: Math.max(1, Number(sesionesPlan) || 1),
      costo: Number(costo) || 0,
      notas: notas.trim(),
      diagnostico: diagnostico.trim(),
      evolucion: evolucion.trim(),
      presupuestoId,
      estudioIds: inicial?.estudioIds ?? [],
      fotografiaIds: inicial?.fotografiaIds ?? [],
      sesiones: inicial?.sesiones ?? [],
      historial: inicial?.historial ?? [{ estado, fecha: inicio || hoyISO() }],
      ...(inicial?.fin ? { fin: inicial.fin } : {}),
      ...(arancelId ? { arancelId } : {}),
      ...(etapa ? { etapa } : {}),
      ...(opcion ? { opcion } : {}),
      ...(inicial?.aceptado ? { aceptado: inicial.aceptado } : {}),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Tratamiento *">
        <Autocompletar
          value={nombre}
          onChange={elegirNombre}
          sugerir={sugerirPractica}
          className={INPUT}
          placeholder="Ej: Endodoncia, restauración estética"
          ariaLabel="Tratamiento"
        />
      </Field>
      {arancel && (
        <p className="-mt-1 rounded-xl bg-primary/[0.05] px-3 py-2 text-xs text-muted-foreground">
          Arancel {arancel.codigo}:{" "}
          <b className="text-foreground">{formatearMonto(arancel.precio)}</b>
          {cantidadPiezas(pieza) > 1 ? ` por pieza × ${cantidadPiezas(pieza)}` : ""}
          {(arancel.sesiones ?? 1) > 1 ? ` · ${arancel.sesiones} sesiones` : ""}
          {cubre && (
            <span className="mt-0.5 block text-emerald-700">
              {cubre.nombre} reconoce {formatearMonto(cubre.cubre)}
              {cubre.coseguro ? ` · coseguro ${formatearMonto(cubre.coseguro)}` : ""}
              {cubre.autorizacion ? " · requiere autorización" : ""}
            </span>
          )}
          {costoAMano && Number(costo) !== arancel.precio * cantidadPiezas(pieza) && (
            <button
              type="button"
              onClick={() => {
                setCostoAMano(false);
                setCosto(String(arancel.precio * cantidadPiezas(pieza)));
              }}
              className="ml-2 font-semibold text-primary underline-offset-2 hover:underline"
            >
              Usar el arancel
            </button>
          )}
        </p>
      )}
      {!aranceles.length && !inicial && (
        <p className="-mt-1 text-[11px] text-muted-foreground">
          Cargá tus precios en Presupuestos → Aranceles y el valor se completa solo.
        </p>
      )}
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-3">
        <Field label="Pieza dental">
          <input
            value={pieza}
            onChange={(e) => cambiarPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 21 o 36, 37"
          />
        </Field>
        <Field label="Estado">
          <SelectField
            value={estado}
            onChange={(v) => setEstado(v as EstadoTratamiento)}
            options={ESTADOS_TRATAMIENTO}
          />
        </Field>
        <Field label="Prioridad">
          <SelectField
            value={prioridad}
            onChange={(v) => setPrioridad(v as PrioridadTratamiento)}
            options={PRIORIDADES_TRATAMIENTO}
          />
        </Field>
        <Field label="Etapa del plan">
          <SelectField
            value={etapa}
            onChange={setEtapa}
            options={ETAPAS_PLAN}
            placeholder="Sin etapa"
          />
        </Field>
        <Field label="Alternativa">
          <SelectField
            value={opcion ? `Opción ${opcion}` : ""}
            onChange={(v) => setOpcion(v === "Opción A" ? "A" : v === "Opción B" ? "B" : "")}
            options={["Opción A", "Opción B"]}
            placeholder="Va en cualquier caso"
          />
        </Field>
        <Field label="Profesional">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label="Fecha de inicio">
          <input
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Sesiones estimadas">
          <input
            type="number"
            min={1}
            max={60}
            value={sesionesPlan}
            onChange={(e) => setSesionesPlan(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label={`Valor (${moneda})`}>
          <input
            type="number"
            min={0}
            value={costo}
            onChange={(e) => {
              setCosto(e.target.value);
              setCostoAMano(true);
            }}
            className={INPUT}
            placeholder="0"
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Presupuesto relacionado">
            <SelectId
              value={presupuestoId}
              onChange={setPresupuestoId}
              opciones={presupuestos.map((p) => ({ id: p.id, label: `${p.numero} · ${p.estado}` }))}
              placeholder="Sin vincular"
            />
          </Field>
        </div>
      </div>
      <Field label="Diagnóstico">
        <textarea
          rows={2}
          value={diagnostico}
          onChange={(e) => setDiagnostico(e.target.value)}
          className={TEXTAREA}
          placeholder="Diagnóstico que origina el tratamiento…"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Evolución">
          <textarea
            rows={2}
            value={evolucion}
            onChange={(e) => setEvolucion(e.target.value)}
            className={TEXTAREA}
            placeholder="Cómo viene evolucionando…"
          />
        </Field>
        <Field label="Notas">
          <textarea
            rows={2}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className={TEXTAREA}
            placeholder="Observaciones del tratamiento…"
          />
        </Field>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones
        etiqueta={inicial ? "Guardar cambios" : "Guardar tratamiento"}
        onCancel={onCancel}
      />
    </form>
  );
}

export function SesionForm({
  tratamiento,
  onSubmit,
  onCancel,
  desdeTurno,
}: {
  tratamiento: TratamientoPaciente;
  onSubmit: (s: Omit<SesionTratamiento, "id">) => void;
  onCancel: () => void;
  /** Turno atendido del que sale la sesión (fecha y profesional) */
  desdeTurno?: { fecha: string; profesional: string } | undefined;
}) {
  const profesionales = useProfesionales();
  const [fecha, setFecha] = useState(desdeTurno?.fecha ?? hoyISO());
  const [profesional, setProfesional] = useState(
    desdeTurno?.profesional || tratamiento.profesional || profesionales[0] || "",
  );
  const [detalle, setDetalle] = useState("");
  const numero = (tratamiento.sesiones?.length ?? 0) + 1;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ fecha, profesional, detalle: detalle.trim() });
      }}
      className="space-y-2.5"
    >
      <p className="rounded-lg bg-primary/[0.05] px-3 py-2 text-xs text-muted-foreground">
        Sesión <b className="text-foreground">{numero}</b> de {tratamiento.sesionesPlan ?? 1} ·{" "}
        {tratamiento.nombre}
        {tratamiento.pieza ? ` · pieza ${tratamiento.pieza}` : ""}. También se agrega a la historia
        clínica.
      </p>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            max={hoyISO()}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Profesional">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
      </div>
      <Field label="Qué se hizo *">
        <textarea
          autoFocus
          required
          rows={3}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          className={TEXTAREA}
          placeholder="Ej: Apertura cameral y conductometría. Medicación intraconducto."
        />
      </Field>
      <Acciones etiqueta="Registrar sesión" onCancel={onCancel} />
    </form>
  );
}

/* Línea de pasos: Pendiente → Planificado → En tratamiento → Completado. */
export function PasosTratamiento({ tratamiento }: { tratamiento: TratamientoPaciente }) {
  if (tratamiento.estado === "Cancelado") {
    return (
      <p className="mt-3 rounded-lg bg-destructive/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-destructive">
        Tratamiento cancelado
        {tratamiento.historial?.find((h) => h.estado === "Cancelado")?.fecha
          ? ` el ${formatearFecha(tratamiento.historial.find((h) => h.estado === "Cancelado")?.fecha ?? "")}`
          : ""}
        .
      </p>
    );
  }
  const estado = tratamiento.estado === "Finalizado" ? "Completado" : tratamiento.estado;
  const actual = PASOS_TRATAMIENTO.indexOf(estado);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1">
      {PASOS_TRATAMIENTO.map((paso, i) => {
        const hecho = i <= actual;
        const fecha = tratamiento.historial?.find((h) => h.estado === paso)?.fecha ?? "";
        return (
          <li key={paso} className="min-w-0">
            <div className="flex items-center">
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                  hecho
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-muted-foreground"
                } ${i === actual ? "ring-4 ring-primary/15" : ""}`}
              >
                {hecho ? <Check className="size-3" /> : i + 1}
              </span>
              {i < PASOS_TRATAMIENTO.length - 1 && (
                <span
                  className={`mx-1 h-0.5 flex-1 rounded-full ${i < actual ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>
            <p
              className={`mt-1 truncate text-[10px] font-semibold ${hecho ? "text-foreground" : "text-muted-foreground"}`}
            >
              {paso}
            </p>
            <p className="truncate whitespace-nowrap text-[10px] text-muted-foreground tabular-nums">
              {hecho && fecha ? (
                <>
                  <span className="hidden @lg:inline">{formatearFecha(fecha)}</span>
                  <span className="@lg:hidden">{formatearFecha(fecha).slice(0, 5)}</span>
                </>
              ) : (
                " "
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/* Plan de tratamiento para imprimir o entregar al paciente. */
/** Agrupa el plan por etapa (en el orden de ETAPAS_PLAN; lo que no tiene etapa va al final). */
export function etapasDelPlan(lista: TratamientoPaciente[]) {
  const orden = [...ETAPAS_PLAN, ""];
  return orden
    .map((e) => ({
      etapa: e,
      items: lista.filter(
        (t) => (t.etapa ?? "") === e || (e === "" && t.etapa && !ETAPAS_PLAN.includes(t.etapa)),
      ),
    }))
    .filter((g) => g.items.length);
}
/** Totales del plan: lo común + cada alternativa (si hay). */
export function totalesPlan(lista: TratamientoPaciente[]) {
  const suma = (l: TratamientoPaciente[]) => l.reduce((a, t) => a + (t.costo ?? 0), 0);
  const comun = suma(lista.filter((t) => !t.opcion));
  const hayA = lista.some((t) => t.opcion === "A");
  const hayB = lista.some((t) => t.opcion === "B");
  return {
    comun,
    conOpciones: hayA || hayB,
    A: hayA ? comun + suma(lista.filter((t) => t.opcion === "A")) : null,
    B: hayB ? comun + suma(lista.filter((t) => t.opcion === "B")) : null,
    total: comun + suma(lista.filter((t) => t.opcion)),
  };
}

export function imprimirPlanTratamiento(
  lista: TratamientoPaciente[],
  paciente: string,
  membrete = "",
) {
  const fila = (t: TratamientoPaciente) =>
    `<tr><td>${escapar(t.nombre)}${t.opcion ? ` <span class="op">Opción ${t.opcion}</span>` : ""}${t.estado === "Completado" || t.estado === "Finalizado" ? ` <span class="ok">Hecho</span>` : ""}</td><td>${escapar(t.pieza || "—")}</td><td>${t.sesionesPlan ?? 1}</td><td class="n">${escapar(formatearMonto(t.costo ?? 0))}</td></tr>`;
  const grupos = etapasDelPlan(lista)
    .map(
      (g, i) =>
        `<tr class="etapa"><td colspan="4">${g.etapa ? `${i + 1}. ${escapar(g.etapa)}` : "Otros tratamientos"}</td></tr>${g.items.map(fila).join("")}`,
    )
    .join("");
  const tot = totalesPlan(lista);
  const pie = tot.conOpciones
    ? `${tot.A !== null ? `<tr><td colspan="3">Total con la opción A</td><td class="n">${escapar(formatearMonto(tot.A))}</td></tr>` : ""}${tot.B !== null ? `<tr><td colspan="3">Total con la opción B</td><td class="n">${escapar(formatearMonto(tot.B))}</td></tr>` : ""}`
    : `<tr><td colspan="3">Total estimado</td><td class="n">${escapar(formatearMonto(tot.comun))}</td></tr>`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Plan de tratamiento · ${escapar(paciente)}</title>
  <style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;color:#1f1535;font-size:13px}h1{font-size:20px;margin:0 0 4px}
  .meta{color:#6b6480;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #eee8fb}
  th{color:#6d28d9;font-weight:600;font-size:12px}.n{text-align:right}tfoot td{font-weight:700;border-top:2px solid #6d28d9}
  tr.etapa td{background:#f5f0ff;color:#5b21b6;font-weight:700;font-size:12px;letter-spacing:.02em}
  .op{display:inline-block;background:#fef3c7;color:#92400e;border-radius:99px;padding:1px 7px;font-size:10px;font-weight:700}
  .ok{display:inline-block;background:#dcfce7;color:#166534;border-radius:99px;padding:1px 7px;font-size:10px;font-weight:700}
  .firma{display:flex;gap:48px;margin-top:56px}.firma p{border-top:1px solid #999;width:220px;padding-top:6px;font-size:11px;color:#6b6480}</style></head><body>
  ${membrete}<h1>Plan de tratamiento</h1><p class="meta">Paciente: <b>${escapar(paciente)}</b> · Emitido el ${escapar(formatearFecha(hoyISO()))}</p>
  <table><thead><tr><th>Tratamiento</th><th>Pieza</th><th>Sesiones</th><th class="n">Valor</th></tr></thead>
  <tbody>${grupos}</tbody><tfoot>${pie}</tfoot></table>
  ${tot.conOpciones ? `<p class="meta" style="margin-top:12px">Las opciones A y B son alternativas: se elige una de las dos.</p>` : ""}
  <p class="meta" style="margin-top:8px">Los valores y la cantidad de sesiones son estimados y pueden cambiar según la evolución clínica.</p>
  <div class="firma"><p>Firma del profesional</p><p>Conformidad del paciente${tot.conOpciones ? " (opción elegida: ___)" : ""}</p></div><script>window.onload=()=>{window.print()}</script></body></html>`;
  const w = documentoPDF(`plan-de-tratamiento-${paciente}`);
  w.document.write(html);
  w.document.close();
  return true;
}

/* Plan de tratamiento para el paciente: por etapas, con alternativas, PDF, WhatsApp y aceptación. */
export function PlanParaPaciente({
  lista,
  contexto,
  onAceptar,
  onCerrar,
  onToast,
}: {
  lista: TratamientoPaciente[];
  contexto?: ContextoPaciente | undefined;
  onAceptar: (opcion: "" | "A" | "B") => void;
  onCerrar: () => void;
  onToast: (m: string) => void;
}) {
  const marca = useMarca();
  const paciente = contexto?.paciente ?? "Paciente";
  const tot = totalesPlan(lista);
  const [elegida, setElegida] = useState<"" | "A" | "B">(
    tot.A !== null ? "A" : tot.B !== null ? "B" : "",
  );
  const aceptado = lista.length > 0 && lista.every((t) => t.aceptado);
  const fechaAceptado = aceptado
    ? lista
        .map((t) => t.aceptado!)
        .sort()
        .pop()!
    : "";
  const textoWhatsApp = () => {
    const nombre = paciente.trim().split(" ")[0] ?? "";
    const lineas = etapasDelPlan(lista).flatMap((g) => [
      g.etapa ? `*${g.etapa}*` : "*Otros tratamientos*",
      ...g.items.map(
        (t) =>
          `• ${t.nombre}${t.pieza ? ` (pieza ${t.pieza})` : ""}${t.opcion ? ` — opción ${t.opcion}` : ""}: ${formatearMonto(t.costo ?? 0)}`,
      ),
    ]);
    const totales = tot.conOpciones
      ? [
          tot.A !== null ? `Total con la opción A: ${formatearMonto(tot.A)}` : "",
          tot.B !== null ? `Total con la opción B: ${formatearMonto(tot.B)}` : "",
        ].filter(Boolean)
      : [`Total estimado: ${formatearMonto(tot.comun)}`];
    return `Hola${nombre ? ` ${nombre}` : ""} 👋 Te compartimos tu plan de tratamiento:\n\n${lineas.join("\n")}\n\n${totales.join("\n")}${tot.conOpciones ? "\n\nLas opciones A y B son alternativas: elegís una." : ""}\n\nCualquier duda, respondé este mensaje.${contexto?.clinica ? `\n${contexto.clinica}` : ""}`;
  };
  return (
    <div className="space-y-3">
      {aceptado && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <Check className="size-4" /> Plan aceptado por el paciente el{" "}
          {formatearFecha(fechaAceptado)}
        </p>
      )}
      <div className="space-y-2.5">
        {etapasDelPlan(lista).map((g, i) => (
          <section
            key={g.etapa || "otros"}
            className="rounded-2xl border border-primary/10 bg-card p-3"
          >
            <p className="flex items-center justify-between gap-2 text-xs font-bold text-primary">
              <span>{g.etapa ? `${i + 1}. ${g.etapa}` : "Otros tratamientos"}</span>
              <span className="tabular-nums">
                {g.items.some((t) => !t.opcion)
                  ? formatearMonto(
                      g.items.filter((t) => !t.opcion).reduce((a, t) => a + (t.costo ?? 0), 0),
                    )
                  : "Según la opción"}
              </span>
            </p>
            <ul className="mt-1.5 space-y-1">
              {g.items.map((t) => (
                <li key={t.id} className="flex items-start gap-2 text-xs">
                  <span className="min-w-0 flex-1">
                    {t.nombre}
                    {t.pieza ? (
                      <span className="text-muted-foreground"> · pieza {t.pieza}</span>
                    ) : null}
                    {t.opcion && (
                      <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Opción {t.opcion}
                      </span>
                    )}
                    {(t.estado === "Completado" || t.estado === "Finalizado") && (
                      <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        Hecho
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold">
                    {formatearMonto(t.costo ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="rounded-2xl bg-primary/[0.05] px-3 py-2.5 text-sm">
        {tot.conOpciones ? (
          <div className="space-y-1">
            {tot.A !== null && (
              <p className="flex justify-between gap-2">
                <span>Total con la opción A</span>
                <b className="tabular-nums">{formatearMonto(tot.A)}</b>
              </p>
            )}
            {tot.B !== null && (
              <p className="flex justify-between gap-2">
                <span>Total con la opción B</span>
                <b className="tabular-nums">{formatearMonto(tot.B)}</b>
              </p>
            )}
          </div>
        ) : (
          <p className="flex justify-between gap-2">
            <span>Total estimado</span>
            <b className="tabular-nums">{formatearMonto(tot.comun)}</b>
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            imprimirPlanTratamiento(
              lista,
              paciente,
              membreteHTML(marca, contexto?.clinica || "Clínica"),
            );
            onToast("Plan de tratamiento listo para imprimir o guardar en PDF");
          }}
          className="btn-ce-outline !min-h-11"
        >
          <Printer className="size-4" /> PDF
        </button>
        <a
          href={`https://wa.me/${numeroWhatsApp(contexto?.telefono) ?? ""}?text=${encodeURIComponent(textoWhatsApp())}`}
          target="_blank"
          rel="noreferrer"
          className="btn-wa !min-h-11 justify-center"
        >
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      </div>
      {!aceptado && (
        <div className="space-y-2 rounded-2xl border border-primary/10 p-3">
          <p className="text-xs font-semibold">¿El paciente aceptó el plan?</p>
          {tot.conOpciones && (
            <div className="flex flex-wrap gap-1.5">
              {(["A", "B"] as const)
                .filter((o) => tot[o] !== null)
                .map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={elegida === o}
                    onClick={() => setElegida(o)}
                    className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${elegida === o ? "bg-primary text-primary-foreground" : "bg-primary/[0.07] text-muted-foreground"}`}
                  >
                    Eligió la opción {o}
                  </button>
                ))}
            </div>
          )}
          {tot.conOpciones && elegida && (
            <p className="text-[11px] text-muted-foreground">
              Los tratamientos de la opción {elegida === "A" ? "B" : "A"} quedan cancelados (eran la
              alternativa).
            </p>
          )}
          <button
            type="button"
            onClick={() => onAceptar(elegida)}
            className={`${BTN_PRIMARIO} w-full justify-center`}
          >
            <Check className="size-4" /> Marcar plan aceptado
          </button>
        </div>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onCerrar} className="btn-ce-outline !min-h-10">
          Cerrar
        </button>
      </div>
    </div>
  );
}

export function TratamientosSec({ datos, cambiar, onToast, onSeccion, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [editar, setEditar] = useState<TratamientoPaciente | null>(null);
  const [sesionDe, setSesionDe] = useState<TratamientoPaciente | null>(null);
  const [sesionTurno, setSesionTurno] = useState<
    { fecha: string; profesional: string } | undefined
  >(undefined);
  const [agendarDe, setAgendarDe] = useState<TratamientoPaciente | null>(null);
  const [verPlan, setVerPlan] = useState(false);
  const [indicacionesDe, setIndicacionesDe] = useState<TratamientoPaciente | null>(null);
  // Plantillas de indicaciones que escribió la clínica (Comunicación → Plantillas)
  const plantillasCom = storeComunicacion.usar().plantillas;
  const mandarIndicaciones = (t: TratamientoPaciente, texto: string, plantillaId: number) => {
    const numero = numeroWhatsApp(contexto?.telefono);
    const nombre = (contexto?.paciente ?? "").trim().split(" ")[0] ?? "";
    const lleno = texto
      .replaceAll("{{paciente}}", nombre)
      .replaceAll("{{clinica}}", contexto?.clinica ?? "la clínica")
      .replace(/\{\{\w+\}\}/g, "");
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(lleno)}`,
      "_blank",
      "noopener,noreferrer",
    );
    cambiar("tratamientos", (prev) =>
      prev.map((x) =>
        x.id === t.id
          ? { ...x, indicacionesEl: hoyISO(), indicacionesTexto: lleno.slice(0, 4000) }
          : x,
      ),
    );
    setComunicacion("plantillas", (prev) =>
      prev.map((x) => (x.id === plantillaId ? { ...x, usos: x.usos + 1 } : x)),
    );
    agregarAuditoria(`Envió las indicaciones de ${t.nombre}`);
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
    setIndicacionesDe(null);
  };
  const [verSesiones, setVerSesiones] = useState<number | null>(null);
  // Turnos de la Agenda conectados a cada tratamiento (de este paciente)
  const turnosAgenda = storeAgenda.usar().turnos;
  const pacienteNombre = (contexto?.paciente ?? "").trim().toLowerCase();
  const turnosDe = (t: TratamientoPaciente) =>
    turnosAgenda.filter(
      (x) => x.tratamientoId === t.id && x.paciente.trim().toLowerCase() === pacienteNombre,
    );
  const proximoTurno = (t: TratamientoPaciente) =>
    turnosDe(t)
      .filter(
        (x) =>
          x.estado !== "Cancelada" &&
          x.estado !== "Ausente" &&
          x.estado !== "Atendida" &&
          x.fecha >= hoyISO(),
      )
      .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))[0];
  // ¿El paciente tiene algún turno agendado? ¿Cuándo vino por última vez?
  const delPaciente = turnosAgenda.filter(
    (x) => x.paciente.trim().toLowerCase() === pacienteNombre,
  );
  const conTurnoFuturo = delPaciente.some(
    (x) => x.fecha >= hoyISO() && x.estado !== "Cancelada" && x.estado !== "Ausente",
  );
  const ultimaVisita =
    delPaciente
      .filter((x) => x.fecha < hoyISO() && x.estado === "Atendida")
      .map((x) => x.fecha)
      .sort()
      .pop() ?? "";
  /** Días parado (sin turno ni visita) si el tratamiento quedó por la mitad; si no, null. */
  const parado = (t: TratamientoPaciente) => {
    if (t.estado !== "En tratamiento" || conTurnoFuturo) return null;
    const ultima = ultimaActividadTratamiento(t, ultimaVisita);
    const dias = diasDesdeFecha(ultima);
    if (!ultima || dias < DIAS_TRATAMIENTO_INCONCLUSO) return null;
    return { dias, invitado: !!t.invitadoRetomar && t.invitadoRetomar > ultima };
  };
  const invitarRetomar = (t: TratamientoPaciente) => {
    const nombre = (contexto?.paciente ?? "").trim().split(" ")[0] ?? "";
    const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 ¿Cómo estás? Vimos que tu ${t.nombre.toLowerCase()}${t.pieza ? ` (pieza ${t.pieza})` : ""} quedó sin terminar. Respondé este mensaje y te damos un turno para continuarlo.${contexto?.clinica ? `\n\n${contexto.clinica}` : ""}`;
    const numero = numeroWhatsApp(contexto?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`,
      "_blank",
      "noopener,noreferrer",
    );
    cambiar("tratamientos", (prev) =>
      prev.map((x) => (x.id === t.id ? { ...x, invitadoRetomar: hoyISO() } : x)),
    );
    agregarAuditoria(`Invitó a retomar ${t.nombre}`);
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
  };
  // Turno atendido sin su sesión registrada (ese día)
  const turnoSinSesion = (t: TratamientoPaciente) =>
    turnosDe(t)
      .filter(
        (x) => x.estado === "Atendida" && !(t.sesiones ?? []).some((s) => s.fecha === x.fecha),
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<"" | "activos" | "Pendiente" | "completados" | "Cancelado">(
    "",
  );

  const esActivo = (t: TratamientoPaciente) =>
    t.estado === "Planificado" || t.estado === "En tratamiento";
  const esCompletado = (t: TratamientoPaciente) =>
    t.estado === "Completado" || t.estado === "Finalizado";
  const ORDEN_PRIORIDAD: Record<PrioridadTratamiento, number> = { Alta: 0, Media: 1, Baja: 2 };
  const todos = [...datos.tratamientos].sort(
    (a, b) =>
      Number(esCompletado(a) || a.estado === "Cancelado") -
        Number(esCompletado(b) || b.estado === "Cancelado") ||
      ORDEN_PRIORIDAD[a.prioridad ?? "Media"] - ORDEN_PRIORIDAD[b.prioridad ?? "Media"] ||
      (b.inicio || "").localeCompare(a.inicio || ""),
  );
  const texto = normalizarBusqueda(busqueda);
  const lista = todos.filter((t) => {
    const okFiltro = !filtro
      ? true
      : filtro === "activos"
        ? esActivo(t)
        : filtro === "completados"
          ? esCompletado(t)
          : t.estado === filtro;
    const okTexto =
      !texto || normalizarBusqueda(`${t.nombre} ${t.pieza} ${t.profesional}`).includes(texto);
    return okFiltro && okTexto;
  });

  const activos = datos.tratamientos.filter(esActivo).length;
  const pendientes = datos.tratamientos.filter((t) => t.estado === "Pendiente").length;
  const completados = datos.tratamientos.filter(esCompletado).length;
  const vigentes = datos.tratamientos.filter((t) => t.estado !== "Cancelado");
  const valorPlan = vigentes.reduce((acc, t) => acc + (t.costo ?? 0), 0);
  const sesionesHechas = vigentes.reduce((acc, t) => acc + (t.sesiones?.length ?? 0), 0);
  const sesionesTotales = vigentes.reduce((acc, t) => acc + (t.sesionesPlan ?? 1), 0);

  const agregarAuditoria = (accion: string) =>
    cambiar("auditoria", (prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        usuario: "Profesional",
        accion,
        fecha: hoyISO(),
        hora: new Date().toTimeString().slice(0, 5),
      },
    ]);

  const cambiarEstado = (t: TratamientoPaciente, estado: EstadoTratamiento) => {
    // TODO backend: PATCH /pacientes/:id/tratamientos/:tratamientoId { estado }
    cambiar("tratamientos", (prev) =>
      prev.map((x) =>
        x.id === t.id
          ? {
              ...x,
              estado,
              historial: [
                ...(x.historial ?? []).filter((h) => h.estado !== estado),
                { estado, fecha: hoyISO() },
              ],
              ...(estado === "Completado" ? { fin: hoyISO() } : {}),
            }
          : x,
      ),
    );
    agregarAuditoria(`${t.nombre}: ${estado.toLowerCase()}`);
    onToast(`${t.nombre}: ${estado.toLowerCase()}`);
  };

  const registrarSesion = (t: TratamientoPaciente, s: Omit<SesionTratamiento, "id">) => {
    // TODO backend: POST /pacientes/:id/tratamientos/:tratamientoId/sesiones
    const sesiones = [...(t.sesiones ?? []), { ...s, id: Date.now() }];
    const iniciar = t.estado === "Pendiente" || t.estado === "Planificado";
    cambiar("tratamientos", (prev) =>
      prev.map((x) =>
        x.id === t.id
          ? {
              ...x,
              sesiones,
              evolucion: s.detalle,
              ...(iniciar
                ? {
                    estado: "En tratamiento" as const,
                    historial: [
                      ...(x.historial ?? []),
                      { estado: "En tratamiento" as const, fecha: s.fecha },
                    ],
                  }
                : {}),
            }
          : x,
      ),
    );
    cambiar("historia", (prev) => [
      ...prev,
      {
        id: Date.now() + 1,
        fecha: s.fecha,
        profesional: s.profesional,
        motivo: `${t.nombre} · sesión ${sesiones.length}`,
        pieza: t.pieza,
        detalle: s.detalle,
      },
    ]);
    agregarAuditoria(`Registró la sesión ${sesiones.length} de ${t.nombre}`);
    onToast(
      sesiones.length >= (t.sesionesPlan ?? 1)
        ? `Sesión registrada. Se completaron las ${t.sesionesPlan ?? 1} sesiones: ya podés marcarlo como completado.`
        : `Sesión ${sesiones.length} de ${t.sesionesPlan ?? 1} registrada y agregada a la historia clínica`,
    );
  };

  const crearPresupuesto = (t: TratamientoPaciente) => {
    // TODO backend: POST /pacientes/:id/presupuestos
    const id = Date.now();
    const numero = `PR-${String(datos.presupuestos.length + 1).padStart(4, "0")}`;
    cambiar("presupuestos", (prev) => [
      ...prev,
      {
        id,
        numero,
        fecha: hoyISO(),
        estado: "Borrador",
        lineas: [{ descripcion: t.nombre, pieza: t.pieza, cantidad: 1, precio: t.costo ?? 0 }],
        notas: `Generado desde el tratamiento ${t.nombre}.`,
        tratamientoId: t.id,
        profesional: t.profesional,
      },
    ]);
    cambiar("tratamientos", (prev) =>
      prev.map((x) => (x.id === t.id ? { ...x, presupuestoId: id } : x)),
    );
    onToast(`Presupuesto ${numero} creado en borrador`);
  };

  const FILTROS: { id: typeof filtro; label: string }[] = [
    { id: "", label: `Todos (${todos.length})` },
    { id: "activos", label: `En curso (${activos})` },
    { id: "Pendiente", label: `Pendientes (${pendientes})` },
    { id: "completados", label: `Completados (${completados})` },
    { id: "Cancelado", label: "Cancelados" },
  ];

  return (
    <div className="space-y-3">
      <Encabezado
        icon={Stethoscope}
        titulo="Tratamientos"
        descripcion="Plan de tratamiento del paciente: sesiones, avance, valores y presupuestos."
        etiquetaBoton="Agregar tratamiento"
        onAgregar={() => setAbierto(true)}
      />

      <div className="grid grid-cols-2 gap-2.5 @2xl:grid-cols-4">
        <ResumenCuenta
          etiqueta="En curso"
          valor={String(activos)}
          icon={Activity}
          tono="text-primary"
        />
        <ResumenCuenta
          etiqueta="Pendientes"
          valor={String(pendientes)}
          icon={Clock3}
          tono={pendientes ? "text-amber-600" : ""}
        />
        <ResumenCuenta
          etiqueta="Sesiones realizadas"
          valor={`${sesionesHechas} / ${sesionesTotales}`}
          icon={Check}
          tono="text-emerald-600"
        />
        <ResumenCuenta
          etiqueta="Valor del plan"
          valor={formatearMonto(valorPlan)}
          icon={CircleDollarSign}
        />
      </div>

      {todos.length > 0 && (
        <div className="card-grad flex flex-wrap items-center gap-1.5 p-2">
          {FILTROS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                filtro === f.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar tratamiento, pieza o profesional"
            className="ml-auto h-8 w-full rounded-full border border-border bg-background px-3 text-xs outline-none focus:border-primary sm:w-64"
          />
          <button type="button" className={BTN_SECUNDARIO} onClick={() => setVerPlan(true)}>
            <Printer className="size-4" />
            Plan para el paciente
          </button>
        </div>
      )}

      {todos.length === 0 ? (
        <EstadoVacio
          icon={Stethoscope}
          titulo="Sin tratamientos"
          texto="Cada tratamiento pasa por estos estados:"
          chips={PASOS_TRATAMIENTO}
        />
      ) : lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-primary/20 px-3 py-4 text-center text-xs text-muted-foreground">
          No hay tratamientos que coincidan.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @4xl:grid-cols-2">
          {lista.map((t) => {
            const hechas = t.sesiones?.length ?? 0;
            const plan = t.sesionesPlan ?? 1;
            const avance = esCompletado(t) ? 100 : Math.min(100, Math.round((hechas / plan) * 100));
            const presupuesto = datos.presupuestos.find((p) => p.id === t.presupuestoId);
            const cerrado = esCompletado(t) || t.estado === "Cancelado";
            const proximo = proximoTurno(t);
            const atendidoSinSesion = cerrado ? undefined : turnoSinSesion(t);
            const quieto = parado(t);
            return (
              <li key={t.id} className="card-grad flex flex-col p-4">
                <div className="flex items-start gap-3">
                  {/* En el celular el ícono decorativo se oculta: el ancho queda para los datos. */}
                  <span className={`${CIRCULO_ICONO} size-10 max-sm:hidden`}>
                    <Stethoscope className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Nombre e importe en la misma fila; debajo, los estados en una sola línea. */}
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-sm font-semibold">{t.nombre}</p>
                      {(t.costo ?? 0) > 0 && (
                        <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums">
                          {formatearMonto(t.costo ?? 0)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {t.pieza && <Badge tono="primary">Pieza {t.pieza}</Badge>}
                      <Badge tono={TONO_TRATAMIENTO[t.estado]}>{t.estado}</Badge>
                      {!cerrado && (
                        <Badge tono={TONO_PRIORIDAD[t.prioridad ?? "Media"]}>
                          Prioridad {(t.prioridad ?? "Media").toLowerCase()}
                        </Badge>
                      )}
                      {!cerrado && proximo && (
                        <Badge tono="verde">
                          Próxima sesión {formatearFecha(proximo.fecha).slice(0, 5)} {proximo.hora}
                        </Badge>
                      )}
                      {t.etapa && <Badge tono="gris">{t.etapa}</Badge>}
                      {t.opcion && <Badge tono="ambar">Opción {t.opcion}</Badge>}
                      {t.aceptado && !cerrado && <Badge tono="verde">Plan aceptado</Badge>}
                      {t.indicacionesEl && (
                        <Badge tono="gris">
                          Indicaciones {formatearFecha(t.indicacionesEl).slice(0, 5)}
                        </Badge>
                      )}
                      {quieto && (
                        <Badge tono={quieto.invitado ? "gris" : "ambar"}>
                          {quieto.invitado
                            ? `Invitado a retomar ${formatearFecha(t.invitadoRetomar ?? "").slice(0, 5)}`
                            : `Sin venir hace ${quieto.dias} días`}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {t.profesional && <span>{t.profesional}</span>}
                      {t.inicio && <span>Inicio: {formatearFecha(t.inicio)}</span>}
                      {t.fin && <span>Fin: {formatearFecha(t.fin)}</span>}
                      {presupuesto && (
                        <span>
                          Presupuesto {presupuesto.numero} · {presupuesto.estado}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <PasosTratamiento tratamiento={t} />

                <div className="mt-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold">
                      Sesiones {hechas} de {plan}
                    </span>
                    <span className="text-muted-foreground">{avance}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-primary/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-fuchsia-500 transition-all"
                      style={{ width: `${avance}%` }}
                    />
                  </div>
                </div>

                {atendidoSinSesion && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                    <span className="min-w-0 flex-1">
                      Turno del {formatearFecha(atendidoSinSesion.fecha)} atendido: ¿registrás la
                      sesión?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSesionTurno({
                          fecha: atendidoSinSesion.fecha,
                          profesional: atendidoSinSesion.odontologo,
                        });
                        setSesionDe(t);
                      }}
                      className="rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Registrar sesión
                    </button>
                  </div>
                )}

                {(t.diagnostico || t.evolucion || t.notas) && (
                  <div className="mt-2 space-y-0.5 rounded-lg bg-primary/[0.04] px-2.5 py-1.5 text-xs text-muted-foreground">
                    {t.diagnostico && (
                      <p>
                        <b className="font-semibold text-foreground">Diagnóstico:</b>{" "}
                        {t.diagnostico}
                      </p>
                    )}
                    {t.evolucion && (
                      <p>
                        <b className="font-semibold text-foreground">Última evolución:</b>{" "}
                        {t.evolucion}
                      </p>
                    )}
                    {t.notas && <p className="italic">{t.notas}</p>}
                  </div>
                )}

                {hechas > 0 && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setVerSesiones(verSesiones === t.id ? null : t.id)}
                      className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      <ChevronDown
                        className={`size-3.5 transition-transform ${verSesiones === t.id ? "rotate-180" : ""}`}
                      />
                      {verSesiones === t.id ? "Ocultar sesiones" : `Ver sesiones (${hechas})`}
                    </button>
                    {verSesiones === t.id && (
                      <ol className="mt-1.5 space-y-1.5 border-l-2 border-primary/20 pl-3">
                        {t.sesiones?.map((s, i) => (
                          <li key={s.id} className="text-xs">
                            <p className="font-semibold">
                              Sesión {i + 1} · {formatearFecha(s.fecha)}
                              {s.profesional && (
                                <span className="font-normal text-muted-foreground">
                                  {" "}
                                  · {s.profesional}
                                </span>
                              )}
                            </p>
                            <p className="text-muted-foreground">{s.detalle}</p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                <div className="min-h-3 flex-1" />
                <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border/60 pt-2.5">
                  {t.estado === "Pendiente" && (
                    <BotonMini
                      icon={Check}
                      label="Planificar"
                      onClick={() => cambiarEstado(t, "Planificado")}
                    />
                  )}
                  {!cerrado && (
                    <BotonMini
                      icon={Plus}
                      label="Registrar sesión"
                      onClick={() => setSesionDe(t)}
                    />
                  )}
                  {t.estado === "En tratamiento" && (
                    <BotonMini
                      icon={PackageCheck}
                      label="Completar"
                      onClick={() => cambiarEstado(t, "Completado")}
                    />
                  )}
                  {!cerrado && (
                    <BotonMini
                      icon={CalendarDays}
                      label={proximo ? "Otra sesión" : "Agendar sesión"}
                      onClick={() => setAgendarDe(t)}
                    />
                  )}
                  {quieto && !quieto.invitado && (
                    <BotonMini
                      icon={MessageCircle}
                      label="Invitar a retomar"
                      onClick={() => invitarRetomar(t)}
                    />
                  )}
                  {t.estado !== "Cancelado" &&
                    t.estado !== "Pendiente" &&
                    (hechas > 0 || esCompletado(t)) && (
                      <BotonMini
                        icon={ClipboardCheck}
                        label="Indicaciones"
                        onClick={() => setIndicacionesDe(t)}
                      />
                    )}
                  {presupuesto && onSeccion ? (
                    <BotonMini
                      icon={ReceiptText}
                      label="Presupuesto"
                      onClick={() => onSeccion("presupuestos")}
                    />
                  ) : (
                    !cerrado && (
                      <BotonMini
                        icon={ReceiptText}
                        label="Crear presupuesto"
                        onClick={() => crearPresupuesto(t)}
                      />
                    )
                  )}
                  <BotonMini icon={PencilLine} label="Editar" onClick={() => setEditar(t)} />
                  {!cerrado && (
                    <BotonMini
                      icon={X}
                      label="Cancelar"
                      onClick={() => cambiarEstado(t, "Cancelado")}
                    />
                  )}
                  {t.estado === "Cancelado" && (
                    <BotonMini
                      icon={RotateCw}
                      label="Reactivar"
                      onClick={() => cambiarEstado(t, "Planificado")}
                    />
                  )}
                  <BotonBorrar
                    etiqueta="Eliminar tratamiento"
                    onClick={() => {
                      // TODO backend: DELETE /pacientes/:id/tratamientos/:tratamientoId
                      cambiar("tratamientos", (prev) => prev.filter((x) => x.id !== t.id));
                      onToast("Tratamiento eliminado");
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(abierto || editar) && (
        <Modal
          title={editar ? "Editar tratamiento" : "Agregar tratamiento"}
          onClose={() => {
            setAbierto(false);
            setEditar(null);
          }}
        >
          <TratamientoForm
            inicial={editar ?? undefined}
            presupuestos={datos.presupuestos}
            cobertura={contexto?.cobertura}
            onCancel={() => {
              setAbierto(false);
              setEditar(null);
            }}
            onSubmit={(t) => {
              if (editar) {
                // TODO backend: PUT /pacientes/:id/tratamientos/:tratamientoId
                cambiar("tratamientos", (prev) =>
                  prev.map((x) =>
                    x.id === editar.id
                      ? {
                          ...x,
                          ...t,
                          historial:
                            t.estado !== editar.estado
                              ? [
                                  ...(x.historial ?? []).filter((h) => h.estado !== t.estado),
                                  { estado: t.estado, fecha: hoyISO() },
                                ]
                              : (x.historial ?? []),
                        }
                      : x,
                  ),
                );
                onToast("Tratamiento actualizado");
              } else {
                // TODO backend: POST /pacientes/:id/tratamientos
                cambiar("tratamientos", (prev) => [...prev, { ...t, id: Date.now() }]);
                agregarAuditoria(`Agregó el tratamiento ${t.nombre}`);
                onToast("Tratamiento guardado");
              }
              setAbierto(false);
              setEditar(null);
            }}
          />
        </Modal>
      )}
      {sesionDe && (
        <Modal title="Registrar sesión" onClose={() => setSesionDe(null)}>
          <SesionForm
            tratamiento={sesionDe}
            desdeTurno={sesionTurno}
            onCancel={() => {
              setSesionDe(null);
              setSesionTurno(undefined);
            }}
            onSubmit={(s) => {
              registrarSesion(sesionDe, s);
              setSesionDe(null);
              setSesionTurno(undefined);
            }}
          />
        </Modal>
      )}

      {indicacionesDe && (
        <Modal title="Indicaciones para el paciente" onClose={() => setIndicacionesDe(null)}>
          {(() => {
            const opciones = plantillasIndicaciones(plantillasCom, indicacionesDe.nombre);
            const nombre = (contexto?.paciente ?? "").trim().split(" ")[0] ?? "";
            return opciones.length === 0 ? (
              <div className="space-y-2 text-sm">
                <p>Todavía no tenés plantillas de indicaciones.</p>
                <p className="text-xs text-muted-foreground">
                  Creálas en Comunicación → Plantillas con un nombre como «Indicaciones post
                  extracción» o «Cuidados después del blanqueamiento»: las escribe tu clínica con
                  sus propias indicaciones.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  {indicacionesDe.nombre}
                  {indicacionesDe.pieza ? ` · pieza ${indicacionesDe.pieza}` : ""} — elegí qué
                  mandarle por WhatsApp:
                </p>
                {opciones.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => mandarIndicaciones(indicacionesDe, p.texto, p.id)}
                    className="w-full rounded-2xl border border-primary/12 bg-card p-3 text-left transition hover:border-primary/35 hover:bg-primary/[0.03]"
                  >
                    <span className="block text-sm font-semibold">{p.nombre}</span>
                    <span className="mt-0.5 line-clamp-3 block text-xs text-muted-foreground">
                      {p.texto
                        .replaceAll("{{paciente}}", nombre)
                        .replaceAll("{{clinica}}", contexto?.clinica ?? "la clínica")}
                    </span>
                  </button>
                ))}
              </div>
            );
          })()}
        </Modal>
      )}

      {verPlan && (
        <Modal title="Plan de tratamiento" onClose={() => setVerPlan(false)}>
          <PlanParaPaciente
            lista={todos.filter((t) => t.estado !== "Cancelado")}
            contexto={contexto}
            onToast={onToast}
            onCerrar={() => setVerPlan(false)}
            onAceptar={(opcion) => {
              const hoy = hoyISO();
              cambiar("tratamientos", (prev) =>
                prev.map((x) => {
                  if (x.estado === "Cancelado") return x;
                  // La alternativa no elegida queda cancelada
                  if (opcion && x.opcion && x.opcion !== opcion)
                    return {
                      ...x,
                      estado: "Cancelado" as const,
                      historial: [
                        ...(x.historial ?? []),
                        { estado: "Cancelado" as const, fecha: hoy },
                      ],
                      notas: [x.notas, `No elegida: el paciente eligió la opción ${opcion}.`]
                        .filter(Boolean)
                        .join(" "),
                    };
                  return { ...x, aceptado: hoy };
                }),
              );
              agregarAuditoria(
                `El paciente aceptó el plan de tratamiento${opcion ? ` (opción ${opcion})` : ""}`,
              );
              onToast(`Plan aceptado${opcion ? ` con la opción ${opcion}` : ""}`);
              setVerPlan(false);
            }}
          />
        </Modal>
      )}

      {agendarDe && (
        <Modal title="Agendar sesión" onClose={() => setAgendarDe(null)}>
          <TurnoForm
            etiqueta="Agendar sesión"
            inicialMotivo={(() => {
              const plan = agendarDe.sesionesPlan ?? 1;
              // Sesiones hechas + turnos atendidos sin registrar + turnos ya agendados + esta
              const fechas = new Set((agendarDe.sesiones ?? []).map((x) => x.fecha));
              const n =
                fechas.size +
                turnosDe(agendarDe).filter((x) => x.estado === "Atendida" && !fechas.has(x.fecha))
                  .length +
                turnosDe(agendarDe).filter(
                  (x) =>
                    x.estado !== "Cancelada" && x.estado !== "Ausente" && x.estado !== "Atendida",
                ).length +
                1;
              return `${agendarDe.nombre}${agendarDe.pieza ? ` pieza ${agendarDe.pieza}` : ""}${plan > 1 ? ` · sesión ${Math.min(n, plan)} de ${plan}` : ""}`;
            })()}
            inicialProfesional={agendarDe.profesional}
            onCancel={() => setAgendarDe(null)}
            onSubmit={(nuevo) => {
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente", {
                tratamientoId: agendarDe.id,
              });
              if (error) {
                onToast(error);
                return;
              }
              setAgendarDe(null);
              onToast(
                `Sesión agendada el ${formatearFecha(nuevo.fecha)} a las ${nuevo.hora} (también figura en la Agenda)`,
              );
            }}
          />
        </Modal>
      )}
    </div>
  );
}
