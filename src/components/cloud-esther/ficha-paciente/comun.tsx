/* Ubicación: src/components/cloud-esther/ficha-paciente/comun.tsx

   Utilidades, estilos y piezas comunes de la ficha (insignias, modales, campos).
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useProfesionalesClinica } from "@/lib/cloud-esther/profesionales";
import {
  Plus,
  X,
  Trash2,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  Lock,
  Ban,
  type LucideIcon,
} from "lucide-react";
import { usePaisClinica } from "@/lib/cloud-esther/coberturas";
import { vademecumDe } from "@/lib/cloud-esther/vademecum";
import { useMedicamentosFrecuentes } from "@/components/cloud-esther/pacientes/MedicamentosFrecuentes";
import { Seleccion } from "@/components/ui/seleccion";
import {
  type Cambiar,
  type ContextoPaciente,
  type Correccion,
  type EstadoDiagnostico,
  type EstadoInforme,
  type EstadoLaboratorio,
  type EstadoPresupuesto,
  type EstadoReceta,
  type EstadoTratamiento,
  type EstadoTurnoPaciente,
  PRACTICAS,
  type ProteccionLegal,
  type Registros,
  type SeccionRegistros,
  type TipoMovimiento,
  formatearFecha,
  horasRestantes,
  hoyISO,
  protegido,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Estilos ───────────── */

// Tarjetas de la ficha: borde con degradé, sombra violeta suave y elevación al pasar el mouse
export const ITEM =
  "relative overflow-hidden rounded-[20px] border border-transparent p-3.5 shadow-[0_14px_32px_-24px_rgba(76,29,149,0.55)] transition-all duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-24px_rgba(76,29,149,0.6)]";

export const ESTUDIO_ITEM =
  "relative overflow-hidden rounded-[22px] border border-transparent shadow-[0_16px_36px_-26px_rgba(76,29,149,0.6)] transition-all duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-1 hover:shadow-[0_26px_50px_-26px_rgba(76,29,149,0.65)]";

// Campos de los formularios: más altos, redondeados y con foco violeta suave
export const INPUT =
  "h-11 w-full rounded-xl border border-primary/15 bg-card px-3.5 text-sm shadow-[inset_0_1px_2px_rgba(76,29,149,0.05)] outline-none transition placeholder:text-muted-foreground/70 hover:border-primary/30 focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

export const TEXTAREA =
  "min-h-20 w-full resize-y rounded-xl border border-primary/15 bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_1px_2px_rgba(76,29,149,0.05)] outline-none transition placeholder:text-muted-foreground/70 hover:border-primary/30 focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

export const BTN_PRIMARIO =
  "btn-ce focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2";

export const BTN_SECUNDARIO =
  "btn-ce-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2";

export const CIRCULO_ICONO =
  "grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary/20 via-fuchsia-500/12 to-primary/[0.04] text-primary ring-1 ring-primary/20 shadow-[0_8px_18px_-10px_rgba(124,58,237,0.55),inset_0_1px_0_rgba(255,255,255,0.6)]";

export type Tono = "primary" | "verde" | "ambar" | "rojo" | "gris";

export const TONOS: Record<Tono, string> = {
  primary: "bg-primary/10 text-primary",
  verde: "bg-emerald-100 text-emerald-700",
  ambar: "bg-amber-100 text-amber-700",
  rojo: "bg-destructive/10 text-destructive",
  gris: "bg-muted text-muted-foreground",
};

export const TONO_TRATAMIENTO: Record<EstadoTratamiento, Tono> = {
  Pendiente: "ambar",
  Planificado: "gris",
  "En tratamiento": "primary",
  Completado: "verde",
  Finalizado: "verde",
  Cancelado: "rojo",
};
export const TONO_PRESUPUESTO: Record<EstadoPresupuesto, Tono> = {
  Borrador: "gris",
  Enviado: "ambar",
  Aprobado: "verde",
  Rechazado: "rojo",
};
export const TONO_TURNO: Record<EstadoTurnoPaciente, Tono> = {
  Pendiente: "ambar",
  Confirmado: "primary",
  Atendido: "verde",
  Cancelado: "rojo",
};
export const TONO_RECETA: Record<EstadoReceta, Tono> = {
  Borrador: "gris",
  Emitida: "primary",
  Dispensada: "verde",
  Anulada: "rojo",
};
export const TONO_MOVIMIENTO: Record<TipoMovimiento, Tono> = {
  Cargo: "ambar",
  Pago: "verde",
  "Nota de crédito": "primary",
};
export const TONO_INFORME: Record<EstadoInforme, Tono> = {
  "Sin informar": "ambar",
  Informado: "verde",
};
export const TONO_DIAGNOSTICO: Record<EstadoDiagnostico, Tono> = {
  Activo: "primary",
  Resuelto: "verde",
};
export const TONO_LABORATORIO: Record<EstadoLaboratorio, Tono> = {
  Enviado: "ambar",
  "En proceso": "primary",
  "Listo para retirar": "verde",
  Entregado: "gris",
};

/* ───────────── Piezas comunes ───────────── */

export function Badge({ tono = "gris", children }: { tono?: Tono; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-black/[0.04] ${TONOS[tono]}`}
    >
      {children}
    </span>
  );
}

export function Encabezado({
  titulo,
  descripcion,
  etiquetaBoton,
  onAgregar,
  icon: Icon,
  botonClassName,
}: {
  titulo: string;
  descripcion: string;
  etiquetaBoton: string;
  onAgregar: () => void;
  icon?: LucideIcon;
  botonClassName?: string;
}) {
  return (
    <div className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[22px] border border-primary/12 bg-gradient-to-r from-primary/[0.08] via-fuchsia-500/[0.04] to-transparent p-3.5 sm:p-4">
      <span
        aria-hidden
        className="pointer-events-none absolute -left-10 -top-14 size-40 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative flex items-center gap-3">
        {Icon && (
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary via-violet-500 to-fuchsia-500 text-white shadow-[0_12px_24px_-12px_rgba(124,58,237,0.95),inset_0_1px_0_rgba(255,255,255,0.35)]">
            <Icon className="size-[22px]" />
          </span>
        )}
        <div>
          <h4 className="text-lg font-bold tracking-tight">{titulo}</h4>
          <p className="text-[13px] text-muted-foreground">{descripcion}</p>
        </div>
      </div>
      <button onClick={onAgregar} className={`relative ${BTN_PRIMARIO} ${botonClassName ?? ""}`}>
        <Plus className="size-4" />
        {etiquetaBoton}
      </button>
    </div>
  );
}

export function EstadoVacio({
  icon: Icon,
  titulo,
  texto,
  chips,
}: {
  icon: LucideIcon;
  titulo: string;
  texto: string;
  chips?: readonly string[];
}) {
  return (
    <div className="relative grid min-h-44 place-items-center overflow-hidden rounded-[22px] border border-dashed border-primary/25 bg-gradient-to-br from-primary/[0.04] via-card to-fuchsia-500/[0.04] p-7 text-center">
      <div>
        <span className="relative mx-auto grid size-16 place-items-center">
          <span
            aria-hidden
            className="ce-esther-halo absolute -inset-2 rounded-full bg-gradient-to-br from-primary/25 to-fuchsia-400/25 blur-xl"
          />
          <span
            aria-hidden
            className="absolute -inset-1.5 rounded-full border border-dashed border-primary/25"
          />
          <span className="relative grid size-16 place-items-center rounded-full bg-gradient-to-br from-primary/15 via-fuchsia-500/10 to-transparent text-primary ring-1 ring-primary/15">
            <Icon className="size-7" />
          </span>
        </span>
        <p className="mt-3 text-[15px] font-bold">{titulo}</p>
        <p className="text-sm text-muted-foreground">{texto}</p>
        {chips && (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {chips.map((c) => (
              <span
                key={c}
                className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium"
              >
                {c}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* Correcciones y anulación (protección legal) de evoluciones y notas clínicas */
export function RegistroLegal({ r }: { r: ProteccionLegal }) {
  if (!r.correcciones?.length && !r.anulada) return null;
  return (
    <div className="mt-2 space-y-1.5">
      {r.anulada && (
        <p className="rounded-lg border border-rose-300/60 bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
          <b>Anulada</b> el {formatearFecha(r.anulada.fecha.slice(0, 10))} por {r.anulada.autor}:{" "}
          {r.anulada.motivo}
        </p>
      )}
      {(r.correcciones ?? []).map((c, i) => (
        <p
          key={i}
          className="rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <b>Corrección</b> del {formatearFecha(c.fecha.slice(0, 10))} · {c.autor}:{" "}
          <span className="whitespace-pre-line">{c.texto}</span>
        </p>
      ))}
    </div>
  );
}

export function AccionesLegales({
  r,
  etiqueta,
  onBorrar,
  onCorregir,
  onAnular,
}: {
  r: ProteccionLegal;
  etiqueta: string;
  onBorrar: () => void;
  onCorregir: (c: Correccion) => void;
  onAnular: (a: NonNullable<ProteccionLegal["anulada"]>) => void;
}) {
  const { usuario } = useSesion();
  const autor = usuario?.nombre ?? "Usuario";
  const [modo, setModo] = useState<"" | "corregir" | "anular">("");
  const [texto, setTexto] = useState("");
  if (!protegido(r))
    return (
      <span className="flex items-center gap-1">
        <span
          title={`Se puede borrar o cambiar por ${horasRestantes(r)} h más. Después queda protegida.`}
          className="hidden rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline dark:text-emerald-300"
        >
          Editable {horasRestantes(r)} h
        </span>
        <BotonBorrar etiqueta={etiqueta} onClick={onBorrar} />
      </span>
    );
  if (r.anulada)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700 dark:text-rose-300">
        <Ban className="size-3" /> Anulada
      </span>
    );
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-1">
        <span
          title="Pasaron más de 24 h: ya no se edita ni se borra. Se agrega una corrección o se anula con un motivo (queda registrado)."
          className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary"
        >
          <Lock className="size-3" /> Protegida
        </span>
        <button
          type="button"
          onClick={() => setModo(modo === "corregir" ? "" : "corregir")}
          className="rounded-full px-2 py-1 text-[11px] font-semibold text-primary transition hover:bg-primary/10"
        >
          Corregir
        </button>
        <button
          type="button"
          onClick={() => setModo(modo === "anular" ? "" : "anular")}
          className="rounded-full px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/10"
        >
          Anular
        </button>
      </div>
      {modo && (
        <div className="w-full min-w-[15rem] max-w-sm rounded-xl border border-primary/15 bg-white p-2 shadow-sm dark:bg-card">
          <textarea
            autoFocus
            rows={2}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={
              modo === "corregir"
                ? "Qué se corrige o agrega…"
                : "Motivo de la anulación (ej: cargada en el paciente equivocado)"
            }
            className={TEXTAREA}
          />
          <div className="mt-1.5 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setModo("");
                setTexto("");
              }}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-primary/5"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={texto.trim().length < 3}
              onClick={() => {
                const fecha = new Date().toISOString();
                if (modo === "corregir") onCorregir({ fecha, autor, texto: texto.trim() });
                else onAnular({ fecha, autor, motivo: texto.trim() });
                setModo("");
                setTexto("");
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-40 ${modo === "anular" ? "bg-rose-600" : "bg-primary"}`}
            >
              {modo === "corregir" ? "Guardar corrección" : "Anular"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Deja en el historial de cambios de la ficha cada corrección o anulación */
export function auditarLegal(cambiar: Cambiar, usuario: string, accion: string) {
  const ahora = new Date();
  cambiar("auditoria", (prev) => [
    ...prev,
    { id: Date.now(), usuario, accion, fecha: hoyISO(), hora: ahora.toTimeString().slice(0, 5) },
  ]);
}

export function BotonBorrar({
  onClick,
  etiqueta,
  compacto = false,
}: {
  onClick: () => void;
  etiqueta: string;
  compacto?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={etiqueta}
      className={`grid shrink-0 place-items-center rounded-full border border-transparent text-muted-foreground transition-all duration-200 hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 ${
        compacto ? "size-7" : "size-8"
      }`}
    >
      <Trash2 className={compacto ? "size-3.5" : "size-4"} />
    </button>
  );
}

export function BotonMini({
  icon: Icon,
  label,
  onClick,
  compacto = false,
}: {
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
  compacto?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={
        compacto
          ? "flex min-h-7 items-center justify-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          : "btn-ce-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      }
    >
      {Icon && <Icon className={compacto ? "size-2.5" : "size-3"} />}
      {label}
    </button>
  );
}

export function Modal({
  title,
  onClose,
  children,
  ancho = "max-w-xl",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  ancho?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Se dibuja en <body>: así queda por encima del encabezado y de la barra inferior del
  // celular (si no, el botón de guardar quedaba tapado).
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-[radial-gradient(circle_at_50%_0%,rgba(124,58,237,0.32),rgba(15,5,30,0.5))] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[calc(100dvh-1.5rem)] w-full ${ancho} overflow-y-auto overscroll-contain rounded-[26px] border border-primary/15 bg-card p-5 shadow-[0_40px_90px_-30px_rgba(76,29,149,0.75)] sm:p-6`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-fuchsia-500 to-pink-400"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-gradient-to-br from-primary/12 to-fuchsia-400/12 blur-3xl"
        />
        <div className="relative mb-4 flex items-start justify-between gap-4 border-b border-primary/10 pb-3">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted/60 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-semibold text-foreground/80">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <Seleccion
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} appearance-none pr-9 ${value === "" ? "text-muted-foreground" : ""}`}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Seleccion>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function SelectId({
  value,
  onChange,
  opciones,
  placeholder,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  opciones: { id: number; label: string }[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <Seleccion
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className={`${INPUT} appearance-none pr-9 ${value === null ? "text-muted-foreground" : ""}`}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Seleccion>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function ControlesZoom({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
  const paso = (d: number) =>
    setZoom(Math.min(2.5, Math.max(0.5, Math.round((zoom + d) * 100) / 100)));
  const claseBoton =
    "grid size-7 place-items-center rounded-full border border-border bg-card shadow-sm transition-all duration-200 hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={() => paso(-0.25)} aria-label="Alejar" className={claseBoton}>
        <ZoomOut className="size-3.5" />
      </button>
      <span className="w-11 text-center text-xs font-medium tabular-nums">
        {Math.round(zoom * 100)}%
      </span>
      <button type="button" onClick={() => paso(0.25)} aria-label="Acercar" className={claseBoton}>
        <ZoomIn className="size-3.5" />
      </button>
      <BotonMini label="Restablecer" onClick={() => setZoom(1)} />
    </div>
  );
}

export function Acciones({
  etiqueta,
  onCancel,
  enviando = false,
}: {
  etiqueta: string;
  onCancel: () => void;
  enviando?: boolean;
}) {
  return (
    <div className="flex justify-end gap-3 pt-1">
      <button type="button" onClick={onCancel} disabled={enviando} className={BTN_SECUNDARIO}>
        Cancelar
      </button>
      <button type="submit" disabled={enviando} className={BTN_PRIMARIO}>
        {enviando ? "Enviando…" : etiqueta}
      </button>
    </div>
  );
}

/** Odontólogos activos del equipo de la empresa. */
// Profesionales para la receta: equipo clínico + gente de Acceso + usuario
// logueado, unificados (ver profesionales.ts).
export function useProfesionales() {
  return useProfesionalesClinica();
}

export function Datalists() {
  const profesionales = useProfesionales();
  const { propios: medsPropios } = useMedicamentosFrecuentes();
  const paisDl = usePaisClinica();
  return (
    <>
      <datalist id="dl-profesionales">
        {profesionales.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <datalist id="dl-practicas">
        {PRACTICAS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <datalist id="dl-medicamentos">
        {[
          ...new Set([
            ...medsPropios.map((m) => m.nombre),
            ...vademecumDe(paisDl).map((m) => m.nombre),
          ]),
        ].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </>
  );
}

export type PropsSeccion = {
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  contexto?: ContextoPaciente | undefined;
  onSeccion?: (s: SeccionRegistros) => void;
};
