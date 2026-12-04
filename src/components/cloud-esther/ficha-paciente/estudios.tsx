/* Ubicación: src/components/cloud-esther/ficha-paciente/estudios.tsx

   Estudios y diagnóstico por imagen, fotografías, órdenes, carga rápida e informes.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CaraEsther } from "@/components/cloud-esther/esther-ai/CaraEsther";
import { useConIA, useNivel } from "@/lib/cloud-esther/niveles";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import {
  Plus,
  X,
  Stethoscope,
  FileText,
  CalendarDays,
  Check,
  Paperclip,
  Upload,
  Loader2,
  Share2,
  MonitorSmartphone,
  Images,
  GitCompare,
  Ruler,
  Link2,
  Activity,
  Download,
  ZoomIn,
  ZoomOut,
  Eye,
  Square,
  Clock3,
  Camera,
  RotateCw,
  SunMedium,
  Contrast,
  ScanLine,
  Maximize2,
  RefreshCcw,
  ClipboardList,
  MessageCircle,
  Ban,
  type LucideIcon,
} from "lucide-react";
import { descargarPDF, pdfBlobDeHtml } from "@/lib/descargas";
import { membreteHTML, useMarca } from "@/lib/cloud-esther/marca";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { usePaisClinica } from "@/lib/cloud-esther/coberturas";
import { Autocompletar } from "@/components/ui/autocompletar";
import { crearEnlaceEstudio } from "@/lib/clinica/enlace-estudio";
import {
  clavePublicacion,
  puedePublicarPortal,
  setPortal,
  storePortal,
} from "@/lib/cloud-esther/portal-store";
import {
  completarPlantilla,
  usePlantillasInforme,
} from "@/components/cloud-esther/pacientes/PlantillasInforme";
import { PIEZAS_FDI, sugerirDiagnostico } from "@/lib/cloud-esther/vademecum";
import { achicarFoto, guardarArchivo, urlPersistenteImagen } from "@/lib/clinica/subir-imagen";
import {
  Acciones,
  BTN_PRIMARIO,
  Badge,
  BotonBorrar,
  BotonMini,
  CIRCULO_ICONO,
  ESTUDIO_ITEM,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  SelectField,
  SelectId,
  TEXTAREA,
  TONO_DIAGNOSTICO,
  TONO_INFORME,
  TONO_TRATAMIENTO,
  useProfesionales,
} from "@/components/cloud-esther/ficha-paciente/comun";
import { ResumenCuenta } from "@/components/cloud-esther/ficha-paciente/cuenta";
import {
  type Anotacion,
  type Cambiar,
  type ContextoPaciente,
  type DiagnosticoPaciente,
  ESTADOS_DIAGNOSTICO,
  ESTADOS_INFORME,
  type EstadoDiagnostico,
  type EstadoInforme,
  type EstudioPaciente,
  type FotografiaClinica,
  type OrdenEstudio,
  type Registros,
  type SimulacionEstetica,
  TIPOS_ESTUDIO,
  TIPOS_FOTOGRAFIA,
  TIPOS_MEDICION,
  TIPOS_SIMULACION,
  type TratamientoPaciente,
  esImagen,
  escapar,
  formatearFecha,
  formatearTamano,
  hoyISO,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Estudios y diagnóstico por imagen ───────────── */

export function iconoEstudio(tipo: string): LucideIcon {
  if (tipo.startsWith("Fotografía")) return Camera;
  if (tipo.startsWith("Tomografía")) return Activity;
  if (tipo.includes("Bitewing") || tipo.includes("Cefalométrica") || tipo.includes("Oclusal"))
    return ScanLine;
  return FileText;
}

/* Ilustración de ejemplo cuando el estudio no tiene imagen adjunta (según el tipo de estudio). */
export function IlustracionEstudio({ tipo, className = "" }: { tipo: string; className?: string }) {
  const esFoto = tipo.startsWith("Fotografía");
  const fondo = esFoto ? ["#fdf2f8", "#fce7f3"] : ["#1e293b", "#0b1220"];
  const hueso = "#cbd5e1";
  const diente = "#e2e8f0";
  const id = `ilu-${tipo.replace(/\W/g, "")}`;
  let contenido: ReactNode;
  if (tipo.includes("panorámica") || tipo.includes("Cefalométrica")) {
    contenido = (
      <g>
        <path
          d="M18 34 Q60 6 102 34"
          fill="none"
          stroke={hueso}
          strokeOpacity="0.25"
          strokeWidth="10"
        />
        <path
          d="M18 56 Q60 82 102 56"
          fill="none"
          stroke={hueso}
          strokeOpacity="0.25"
          strokeWidth="10"
        />
        {Array.from({ length: 10 }, (_, i) => {
          const x = 22 + i * 8.4;
          const yTop = 30 - Math.sin((i / 9) * Math.PI) * 12;
          const yBot = 50 + Math.sin((i / 9) * Math.PI) * 12;
          return (
            <g key={i}>
              <rect x={x} y={yTop} width="6" height="11" rx="2.5" fill={diente} opacity="0.85" />
              <rect x={x} y={yBot} width="6" height="11" rx="2.5" fill={diente} opacity="0.85" />
            </g>
          );
        })}
      </g>
    );
  } else if (tipo.includes("periapical") || tipo.includes("Oclusal")) {
    contenido = (
      <g>
        {[36, 56, 76].map((x, i) => (
          <g key={x}>
            <path
              d={`M${x} 20 q0 -8 8 -8 q8 0 8 8 v10 q0 4 -3 6 l-2 26 q-1 4 -3 0 l-1 -18 l-1 18 q-2 4 -3 0 l-2 -26 q-3 -2 -3 -6 z`}
              fill={diente}
              opacity={i === 1 ? 0.95 : 0.7}
            />
            {i === 1 && <circle cx={x + 11} cy="22" r="3" fill="#0b1220" opacity="0.55" />}
          </g>
        ))}
      </g>
    );
  } else if (tipo.includes("Bitewing")) {
    contenido = (
      <g>
        {[20, 42, 64, 86].map((x) => (
          <g key={x}>
            <rect x={x} y="18" width="16" height="20" rx="5" fill={diente} opacity="0.85" />
            <rect x={x} y="44" width="16" height="20" rx="5" fill={diente} opacity="0.85" />
          </g>
        ))}
      </g>
    );
  } else if (tipo.startsWith("Tomografía")) {
    contenido = (
      <g>
        <ellipse
          cx="60"
          cy="40"
          rx="34"
          ry="26"
          fill="none"
          stroke={hueso}
          strokeOpacity="0.5"
          strokeWidth="3"
        />
        <ellipse
          cx="60"
          cy="40"
          rx="22"
          ry="16"
          fill="none"
          stroke={diente}
          strokeOpacity="0.8"
          strokeWidth="4"
          strokeDasharray="5 3"
        />
        <line
          x1="20"
          y1="40"
          x2="100"
          y2="40"
          stroke="#a78bfa"
          strokeOpacity="0.6"
          strokeWidth="1"
        />
        <line
          x1="60"
          y1="10"
          x2="60"
          y2="70"
          stroke="#a78bfa"
          strokeOpacity="0.6"
          strokeWidth="1"
        />
      </g>
    );
  } else if (esFoto) {
    contenido = (
      <g>
        <path d="M22 36 Q60 70 98 36 Q60 50 22 36 Z" fill="#f472b6" opacity="0.55" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect
            key={i}
            x={30 + i * 7.5}
            y={37 + Math.abs(i - 3.5) * -1}
            width="6.5"
            height="9"
            rx="2"
            fill="#ffffff"
          />
        ))}
      </g>
    );
  } else {
    contenido = <path d="M46 16 h20 l12 12 v36 h-32 z" fill={diente} opacity="0.8" />;
  }
  return (
    <svg
      viewBox="0 0 120 80"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id} cx="50%" cy="40%" r="75%">
          <stop offset="0%" stopColor={fondo[0]} />
          <stop offset="100%" stopColor={fondo[1]} />
        </radialGradient>
      </defs>
      <rect width="120" height="80" fill={`url(#${id})`} />
      {contenido}
    </svg>
  );
}

export function VistaEstudio({
  estudio,
  alto = "h-28",
}: {
  estudio: EstudioPaciente | null;
  alto?: string;
}) {
  return (
    <div
      className={`relative grid ${alto} place-items-center overflow-hidden rounded-lg border border-border bg-muted/40`}
    >
      {estudio && estudio.url && esImagen(estudio.archivoNombre) ? (
        <img src={estudio.url} alt={estudio.tipo} className="h-full w-full object-contain" />
      ) : estudio ? (
        <>
          <IlustracionEstudio tipo={estudio.tipo} className="h-full w-full" />
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-medium text-white">
            Imagen de ejemplo
          </span>
        </>
      ) : (
        <div className="text-center text-muted-foreground">
          <Images className="mx-auto size-7 text-primary/60" />
          <p className="mt-1 text-[11px]">Elegí un estudio</p>
        </div>
      )}
    </div>
  );
}

export function EstudioForm({
  tratamientos,
  onSubmit,
  onCancel,
  inicial,
}: {
  tratamientos: TratamientoPaciente[];
  onSubmit: (e: Omit<EstudioPaciente, "id">) => void;
  onCancel: () => void;
  /** Llegó el estudio de una orden: se completa con lo que se pidió */
  inicial?: OrdenEstudio | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [tipo, setTipo] = useState(
    inicial && TIPOS_ESTUDIO.includes(inicial.tipo) ? inicial.tipo : (TIPOS_ESTUDIO[0] ?? ""),
  );
  const [fecha, setFecha] = useState(hoyISO());
  const [zona, setZona] = useState(inicial?.zona ?? "");
  const [solicitante, setSolicitante] = useState(inicial?.profesional ?? "");
  const [profesional, setProfesional] = useState("");
  const [pieza, setPieza] = useState(inicial?.piezas ?? "");
  const [observaciones, setObservaciones] = useState("");
  const [diagnostico, setDiagnostico] = useState("");
  const [estadoInforme, setEstadoInforme] = useState<EstadoInforme>("Sin informar");
  const [tratamientoId, setTratamientoId] = useState<number | null>(null);
  const slug = useClinicaReal()?.slug ?? null;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      tipo,
      fecha,
      zona: zona.trim(),
      solicitante: solicitante.trim(),
      profesional: profesional.trim() || solicitante.trim(),
      pieza: pieza.trim(),
      observaciones: observaciones.trim(),
      diagnostico: diagnostico.trim(),
      archivoNombre: archivo?.name ?? "",
      // Clínica real → Cloudinary; demo → data URL. Nunca blob: (se rompe al recargar).
      url: archivo ? await urlPersistenteImagen(archivo, slug) : "",
      estadoInforme,
      tratamientoId,
      ...(inicial ? { ordenId: inicial.id } : {}),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de estudio *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_ESTUDIO} />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Zona">
          <input
            value={zona}
            onChange={(e) => setZona(e.target.value)}
            className={INPUT}
            placeholder="Ej: maxilar superior"
          />
        </Field>
        <Field label="Diente relacionado">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 16"
          />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Nombre del profesional"
          />
        </Field>
        <Field label="Profesional solicitante">
          <input
            list="dl-profesionales"
            value={solicitante}
            onChange={(e) => setSolicitante(e.target.value)}
            className={INPUT}
            placeholder="Nombre del solicitante"
          />
        </Field>
        <Field label="Estado de informe">
          <SelectField
            value={estadoInforme}
            onChange={(v) => setEstadoInforme(v as EstadoInforme)}
            options={ESTADOS_INFORME}
          />
        </Field>
        {tratamientos.length > 0 && (
          <Field label="Vincular a tratamiento">
            <SelectId
              value={tratamientoId}
              onChange={setTratamientoId}
              opciones={tratamientos.map((t) => ({
                id: t.id,
                label: t.pieza ? `${t.nombre} · pieza ${t.pieza}` : t.nombre,
              }))}
              placeholder="Sin vincular"
            />
          </Field>
        )}
      </div>
      <Field label="Diagnóstico / informe *">
        <textarea
          required
          rows={3}
          value={diagnostico}
          onChange={(e) => setDiagnostico(e.target.value)}
          className={TEXTAREA}
          placeholder="Hallazgos y diagnóstico…"
        />
      </Field>
      <Field label="Observaciones">
        <textarea
          rows={2}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          className={TEXTAREA}
          placeholder="Observaciones clínicas…"
        />
      </Field>
      <div>
        <span className="mb-1 block text-xs font-medium">Archivo adjunto</span>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 py-3 text-left text-sm transition-colors hover:bg-primary/10"
        >
          <Paperclip className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate">
            {archivo
              ? `${archivo.name} · ${formatearTamano(archivo.size)}`
              : "Adjuntar imagen o PDF (opcional)"}
          </span>
        </button>
      </div>
      <Acciones etiqueta="Cargar estudio" onCancel={onCancel} />
    </form>
  );
}

export function VisorEstudio({
  estudio,
  anotaciones,
  onClose,
}: {
  estudio: EstudioPaciente;
  anotaciones: Anotacion[];
  onClose: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [rotacion, setRotacion] = useState(0);
  const [espejo, setEspejo] = useState(false);
  const [brillo, setBrillo] = useState(100);
  const [contraste, setContraste] = useState(100);
  const [invertido, setInvertido] = useState(false);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const [desplazamiento, setDesplazamiento] = useState({ x: 0, y: 0 });
  const [modoRecorte, setModoRecorte] = useState(false);
  // Recorte en % del área de la imagen (arriba, derecha, abajo, izquierda).
  const [recorte, setRecorte] = useState<{ t: number; r: number; b: number; l: number } | null>(
    null,
  );
  const [seleccion, setSeleccion] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const arrastre = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const marcoRef = useRef<HTMLDivElement>(null);

  const limitarZoom = (z: number) => Math.min(5, Math.max(0.5, Math.round(z * 100) / 100));
  const restablecer = () => {
    setZoom(1);
    setRotacion(0);
    setEspejo(false);
    setBrillo(100);
    setContraste(100);
    setInvertido(false);
    setDesplazamiento({ x: 0, y: 0 });
    setRecorte(null);
    setModoRecorte(false);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => limitarZoom(z + 0.25));
      if (e.key === "-") setZoom((z) => limitarZoom(z - 0.25));
      if (e.key.toLowerCase() === "r") setRotacion((r) => (r + 90) % 360);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onClose]);

  const porcentaje = (e: { clientX: number; clientY: number }) => {
    const r = marcoRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return {
      x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
    };
  };

  const estiloImagen = {
    transform: `translate(${desplazamiento.x}px, ${desplazamiento.y}px) rotate(${rotacion}deg) scale(${espejo ? -zoom : zoom}, ${zoom})`,
    filter: `brightness(${brillo}%) contrast(${contraste}%) ${invertido ? "invert(1)" : ""}`,
    transition: arrastre.current ? "none" : "transform 180ms ease, filter 180ms ease",
    clipPath: recorte
      ? `inset(${recorte.t}% ${recorte.r}% ${recorte.b}% ${recorte.l}%)`
      : undefined,
  };
  const esFoto = !!estudio.url && esImagen(estudio.archivoNombre);

  const herramienta = (activo: boolean) =>
    `flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
      activo
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
    }`;

  return (
    <div className="fixed inset-0 z-[60] bg-black/75 p-3 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className={`mx-auto flex h-full flex-col overflow-hidden border border-white/10 bg-card shadow-2xl ${pantallaCompleta ? "max-w-none rounded-none" : "max-w-6xl rounded-2xl"}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-gradient-to-r from-card via-card to-primary/[0.05] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{estudio.tipo}</p>
            <p className="text-[10px] text-muted-foreground">
              {[
                formatearFecha(estudio.fecha),
                estudio.pieza || estudio.zona,
                estudio.profesional || estudio.solicitante,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-full border border-border bg-card px-1 py-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => limitarZoom(z - 0.25))}
                aria-label="Alejar"
                className="grid size-6 place-items-center rounded-full hover:bg-primary/10 hover:text-primary"
              >
                <ZoomOut className="size-3.5" />
              </button>
              <span className="w-10 text-center text-[11px] font-semibold tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => limitarZoom(z + 0.25))}
                aria-label="Acercar"
                className="grid size-6 place-items-center rounded-full hover:bg-primary/10 hover:text-primary"
              >
                <ZoomIn className="size-3.5" />
              </button>
            </div>
            <button
              type="button"
              className={herramienta(false)}
              onClick={() => setRotacion((r) => (r + 90) % 360)}
            >
              <RotateCw className="size-3.5" /> Rotar
            </button>
            <button
              type="button"
              className={herramienta(espejo)}
              onClick={() => setEspejo((v) => !v)}
            >
              <GitCompare className="size-3.5" /> Espejar
            </button>
            <button
              type="button"
              className={herramienta(invertido)}
              onClick={() => setInvertido((v) => !v)}
            >
              <ScanLine className="size-3.5" /> Invertir
            </button>
            <button
              type="button"
              className={herramienta(modoRecorte || !!recorte)}
              onClick={() => {
                if (recorte) {
                  setRecorte(null);
                  return;
                }
                setModoRecorte((v) => !v);
                setSeleccion(null);
              }}
            >
              <Square className="size-3.5" />{" "}
              {recorte ? "Quitar recorte" : modoRecorte ? "Arrastrá sobre la imagen" : "Recortar"}
            </button>
            <button
              type="button"
              className={herramienta(pantallaCompleta)}
              onClick={() => setPantallaCompleta((v) => !v)}
            >
              <Maximize2 className="size-3.5" /> {pantallaCompleta ? "Salir" : "Pantalla completa"}
            </button>
            <button type="button" className={herramienta(false)} onClick={restablecer}>
              <RefreshCcw className="size-3.5" /> Restablecer
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar visor"
              className="grid size-7 place-items-center rounded-full border border-border bg-card hover:bg-muted"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border bg-card px-3 py-1.5 text-[11px]">
          <label className="flex items-center gap-2">
            <SunMedium className="size-3.5 text-primary" /> Brillo
            <input
              type="range"
              min={40}
              max={180}
              value={brillo}
              onChange={(e) => setBrillo(Number(e.target.value))}
              className="w-28 accent-[var(--color-primary)]"
            />
            <span className="w-9 tabular-nums text-muted-foreground">{brillo}%</span>
          </label>
          <label className="flex items-center gap-2">
            <Contrast className="size-3.5 text-primary" /> Contraste
            <input
              type="range"
              min={40}
              max={200}
              value={contraste}
              onChange={(e) => setContraste(Number(e.target.value))}
              className="w-28 accent-[var(--color-primary)]"
            />
            <span className="w-9 tabular-nums text-muted-foreground">{contraste}%</span>
          </label>
          <span className="ml-auto hidden text-muted-foreground md:inline">
            Rueda del mouse: zoom · Arrastrar: mover · Teclas + − R
          </span>
        </div>

        <div
          className={`relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(circle_at_center,#2a2140_0%,#0f0b19_100%)] ${modoRecorte ? "cursor-crosshair" : zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
          onWheel={(e) => setZoom((z) => limitarZoom(z + (e.deltaY < 0 ? 0.15 : -0.15)))}
          onMouseDown={(e) => {
            if (modoRecorte) {
              const p = porcentaje(e);
              setSeleccion({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
              return;
            }
            arrastre.current = {
              x: e.clientX,
              y: e.clientY,
              dx: desplazamiento.x,
              dy: desplazamiento.y,
            };
          }}
          onMouseMove={(e) => {
            if (modoRecorte && seleccion && e.buttons === 1) {
              const p = porcentaje(e);
              setSeleccion((s) => (s ? { ...s, x1: p.x, y1: p.y } : s));
              return;
            }
            const a = arrastre.current;
            if (a && e.buttons === 1)
              setDesplazamiento({ x: a.dx + e.clientX - a.x, y: a.dy + e.clientY - a.y });
          }}
          onMouseUp={() => {
            arrastre.current = null;
            if (modoRecorte && seleccion) {
              const l = Math.min(seleccion.x0, seleccion.x1);
              const r = Math.max(seleccion.x0, seleccion.x1);
              const t = Math.min(seleccion.y0, seleccion.y1);
              const b = Math.max(seleccion.y0, seleccion.y1);
              if (r - l > 3 && b - t > 3) setRecorte({ t, r: 100 - r, b: 100 - b, l });
              setSeleccion(null);
              setModoRecorte(false);
            }
          }}
          onMouseLeave={() => {
            arrastre.current = null;
          }}
        >
          <div className="absolute inset-0 grid place-items-center p-6">
            <div
              ref={marcoRef}
              className="relative aspect-[4/3] w-[min(92%,calc((100vh-260px)*4/3))] select-none"
              style={estiloImagen}
            >
              {esFoto ? (
                <img
                  src={estudio.url}
                  alt={estudio.tipo}
                  draggable={false}
                  className="size-full rounded-xl object-contain"
                />
              ) : (
                <IlustracionEstudio tipo={estudio.tipo} className="size-full rounded-xl" />
              )}
            </div>
            {seleccion && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-white bg-primary/20"
                style={{
                  left: `calc(${marcoRef.current?.offsetLeft ?? 0}px + ${Math.min(seleccion.x0, seleccion.x1)}% * ${(marcoRef.current?.offsetWidth ?? 0) / 100})`,
                  top: `calc(${marcoRef.current?.offsetTop ?? 0}px + ${Math.min(seleccion.y0, seleccion.y1)}% * ${(marcoRef.current?.offsetHeight ?? 0) / 100})`,
                  width: `${(Math.abs(seleccion.x1 - seleccion.x0) * (marcoRef.current?.offsetWidth ?? 0)) / 100}px`,
                  height: `${(Math.abs(seleccion.y1 - seleccion.y0) * (marcoRef.current?.offsetHeight ?? 0)) / 100}px`,
                }}
              />
            )}
          </div>
          {!esFoto && (
            <span className="absolute bottom-3 left-3 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-medium text-white">
              Imagen de ejemplo
            </span>
          )}
          {modoRecorte && (
            <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-white shadow">
              Arrastrá para marcar el área a recortar
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-border bg-gradient-to-r from-card via-card to-primary/[0.04] p-3 md:grid-cols-[1fr_auto]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tono={TONO_INFORME[estudio.estadoInforme]}>{estudio.estadoInforme}</Badge>
              {(estudio.pieza || estudio.zona) && (
                <Badge tono="primary">Pieza / zona {estudio.pieza || estudio.zona}</Badge>
              )}
            </div>
            <p className="whitespace-pre-line text-xs">{estudio.diagnostico}</p>
            {estudio.observaciones && (
              <p className="text-[11px] text-muted-foreground">{estudio.observaciones}</p>
            )}
          </div>
          {anotaciones.length > 0 && (
            <div className="rounded-lg border border-primary/15 bg-primary/[0.04] p-2 text-xs">
              <p className="font-semibold">Mediciones</p>
              {anotaciones.map((a) => (
                <div key={a.id} className="mt-1 flex justify-between gap-2">
                  <span>{a.tipoMedicion}</span>
                  <strong className="text-primary">{a.valor}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* Galería */
export function GaleriaTab({
  estudios: todos,
  onVer,
  onBorrar,
  onInformar,
  onCompartir,
}: {
  estudios: EstudioPaciente[];
  onVer: (id: number) => void;
  onBorrar: (s: EstudioPaciente) => void;
  onInformar: (s: EstudioPaciente) => void;
  onCompartir: (s: EstudioPaciente) => void;
}) {
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"" | EstadoInforme>("");
  const [busqueda, setBusqueda] = useState("");
  const tipos = Array.from(new Set(todos.map((s) => s.tipo)));
  const q = busqueda.trim().toLowerCase();
  const estudios = todos.filter(
    (s) =>
      (!filtroTipo || s.tipo === filtroTipo) &&
      (!filtroEstado || s.estadoInforme === filtroEstado) &&
      (!q ||
        `${s.tipo} ${s.zona} ${s.pieza ?? ""} ${s.diagnostico} ${s.solicitante}`
          .toLowerCase()
          .includes(q)),
  );

  if (todos.length === 0) {
    return (
      <EstadoVacio
        icon={Images}
        titulo="Sin estudios cargados"
        texto="Tipos de estudio disponibles:"
        chips={TIPOS_ESTUDIO}
      />
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Estudios del paciente</p>
          <p className="text-xs text-muted-foreground">
            Ordenados del más reciente al más antiguo.
          </p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
          {estudios.length} {estudios.length === 1 ? "estudio" : "estudios"}
        </span>
      </div>

      <div className="card-grad flex flex-wrap items-center gap-2 p-2.5">
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por pieza, zona o diagnóstico"
          className={`${INPUT} min-w-48 flex-1`}
        />
        <div className="w-52">
          <SelectField
            value={filtroTipo}
            onChange={setFiltroTipo}
            options={tipos}
            placeholder="Todos los tipos"
          />
        </div>
        <div className="flex gap-1">
          {(["", ...ESTADOS_INFORME] as const).map((e) => (
            <button
              key={e || "todos"}
              type="button"
              onClick={() => setFiltroEstado(e)}
              aria-pressed={filtroEstado === e}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                filtroEstado === e
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {e || "Todos"}
            </button>
          ))}
        </div>
      </div>

      {estudios.length === 0 && (
        <p className="rounded-xl border border-dashed border-primary/20 px-3 py-4 text-center text-xs text-muted-foreground">
          Ningún estudio coincide con los filtros.
        </p>
      )}

      <ul className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {estudios.map((s) => {
          const Icono = iconoEstudio(s.tipo);
          const tieneArchivo = Boolean(s.url && s.archivoNombre);

          return (
            <li key={s.id} className={`${ESTUDIO_ITEM} hover:-translate-y-0.5`}>
              <div className="flex min-h-[108px] gap-2.5 p-2">
                <button
                  type="button"
                  onClick={() => onVer(s.id)}
                  aria-label={`Ver ${s.tipo}`}
                  className="group relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted/30 transition-all duration-200 hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:h-[92px] sm:w-[118px]"
                >
                  {tieneArchivo && esImagen(s.archivoNombre) ? (
                    <img
                      src={s.url}
                      alt={s.tipo}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : tieneArchivo ? (
                    <div className="grid h-full place-items-center text-center">
                      <div>
                        <span className="mx-auto grid size-8 place-items-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/10">
                          <Icono className="size-3.5" />
                        </span>
                        <p className="mt-1 text-[9px] font-medium text-muted-foreground">
                          Archivo adjunto
                        </p>
                      </div>
                    </div>
                  ) : (
                    <IlustracionEstudio
                      tipo={s.tipo}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  )}
                  <span className="absolute bottom-1 right-1 rounded-full border border-border/70 bg-background/90 px-1.5 py-0.5 text-[9px] font-semibold text-foreground shadow-sm backdrop-blur transition-colors group-hover:border-primary/30 group-hover:text-primary">
                    Ver
                  </span>
                </button>

                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[13px] font-semibold leading-5 text-foreground">
                        {s.tipo}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                        <span className="whitespace-nowrap">{formatearFecha(s.fecha)}</span>
                        {s.zona ? ` · ${s.zona}` : ""}
                      </p>
                      {s.subidoPorPaciente && s.estadoInforme === "Sin informar" && (
                        <span className="mt-1 inline-flex rounded-full bg-sky-500/10 px-2 py-0.5 text-[9px] font-semibold text-sky-700 dark:text-sky-300">
                          Lo subió el paciente · para revisar
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 whitespace-nowrap">
                      <Badge tono={TONO_INFORME[s.estadoInforme]}>{s.estadoInforme}</Badge>
                    </span>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-muted-foreground">
                    {s.diagnostico || "Sin informe o diagnóstico registrado."}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/60 pt-1.5">
                    <div className="min-w-0 flex-1 basis-16 text-[9px] text-muted-foreground">
                      {s.solicitante ? (
                        <span className="block truncate">Solicita: {s.solicitante}</span>
                      ) : s.archivoNombre ? (
                        <span className="block truncate">{s.archivoNombre}</span>
                      ) : (
                        <span>Sin archivo adjunto</span>
                      )}
                    </div>
                    <div className="ml-auto flex flex-wrap items-center justify-end gap-0.5">
                      <BotonMini
                        compacto
                        icon={FileText}
                        label={s.estadoInforme === "Informado" ? "Editar informe" : "Informar"}
                        onClick={() => onInformar(s)}
                      />
                      <BotonMini
                        compacto
                        icon={Share2}
                        label="Compartir"
                        onClick={() => onCompartir(s)}
                      />
                      <BotonMini compacto icon={Eye} label="Abrir" onClick={() => onVer(s.id)} />
                      <BotonBorrar
                        compacto
                        etiqueta="Eliminar estudio"
                        onClick={() => onBorrar(s)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* Comparar estudios */
export function CompararTab({ estudios }: { estudios: EstudioPaciente[] }) {
  const [inicialId, setInicialId] = useState<number | null>(null);
  const [actualId, setActualId] = useState<number | null>(null);
  const ordenados = [...estudios].sort((a, b) =>
    `${a.fecha}${a.id}`.localeCompare(`${b.fecha}${b.id}`),
  );

  if (ordenados.length < 2) {
    return (
      <EstadoVacio
        icon={GitCompare}
        titulo="Comparación de evolución"
        texto="Necesitás al menos dos estudios cargados para compararlos."
      />
    );
  }

  // (arriba ya se cortó si hay menos de 2 estudios)
  const inicial = (ordenados.find((s) => s.id === inicialId) ?? ordenados[0])!;
  const actual = (ordenados.find((s) => s.id === actualId) ?? ordenados[ordenados.length - 1])!;
  const opciones = ordenados.map((s) => ({
    id: s.id,
    label: `${s.tipo} · ${formatearFecha(s.fecha)}`,
  }));
  const dias = Math.round(
    (new Date(actual.fecha).getTime() - new Date(inicial.fecha).getTime()) / 86400000,
  );

  const Panel = ({
    titulo,
    estudio,
    valor,
    onChange,
  }: {
    titulo: string;
    estudio: EstudioPaciente;
    valor: number;
    onChange: (v: number | null) => void;
  }) => (
    <div className={`${ITEM} space-y-2`}>
      <Field label={titulo}>
        <SelectId value={valor} onChange={onChange} opciones={opciones} />
      </Field>
      <VistaEstudio estudio={estudio} alto="h-40" />
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{estudio.tipo}</p>
          <Badge tono={TONO_INFORME[estudio.estadoInforme]}>{estudio.estadoInforme}</Badge>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {[formatearFecha(estudio.fecha), estudio.zona].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{estudio.diagnostico}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Comparación de evolución</p>
          <p className="text-xs text-muted-foreground">
            Elegí dos estudios para comparar la evolución del paciente.
          </p>
        </div>
        <Badge tono="primary">{Math.abs(dias)} días entre estudios</Badge>
      </div>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <Panel
          titulo="Estudio inicial"
          estudio={inicial}
          valor={inicial.id}
          onChange={setInicialId}
        />
        <Panel titulo="Estudio actual" estudio={actual} valor={actual.id} onChange={setActualId} />
      </div>
    </div>
  );
}

/* Anotaciones y mediciones */
export function AnotacionesTab({
  datos,
  cambiar,
  onToast,
  onVer,
}: {
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  onVer: (id: number) => void;
}) {
  const [estudioId, setEstudioId] = useState<number | null>(null);
  const [tipoMedicion, setTipoMedicion] = useState(TIPOS_MEDICION[0]!);
  const [valor, setValor] = useState("");
  const [observacion, setObservacion] = useState("");
  const [profesional, setProfesional] = useState("");

  if (datos.estudios.length === 0) {
    return (
      <EstadoVacio
        icon={Ruler}
        titulo="Anotaciones y mediciones"
        texto="Cargá un estudio para poder agregar mediciones y observaciones clínicas."
      />
    );
  }

  // (arriba ya se cortó si no hay estudios)
  const estudio = (datos.estudios.find((s) => s.id === estudioId) ?? datos.estudios[0])!;
  const lista = [...datos.anotaciones].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    // TODO backend: POST /pacientes/:id/estudios/:estudioId/anotaciones
    cambiar("anotaciones", (prev) => [
      ...prev,
      {
        id: Date.now(),
        estudioId: estudio.id,
        estudioNombre: estudio.tipo,
        tipoMedicion,
        valor: valor.trim(),
        observacion: observacion.trim(),
        fecha: hoyISO(),
        profesional: profesional.trim(),
      },
    ]);
    setValor("");
    setObservacion("");
    onToast("Anotación guardada");
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">Anotaciones y mediciones clínicas</p>
        <p className="text-xs text-muted-foreground">
          Registrá medidas, observaciones y hallazgos sobre cada estudio.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className={`${ITEM} space-y-2`}>
          <VistaEstudio estudio={estudio} alto="h-52" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              {[estudio.tipo, formatearFecha(estudio.fecha), estudio.zona]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <BotonMini icon={Eye} label="Abrir visor" onClick={() => onVer(estudio.id)} />
          </div>
        </div>

        <form onSubmit={guardar} className={`${ITEM} space-y-2.5`}>
          <Field label="Estudio">
            <SelectId
              value={estudio.id}
              onChange={setEstudioId}
              opciones={datos.estudios.map((s) => ({
                id: s.id,
                label: `${s.tipo} · ${formatearFecha(s.fecha)}`,
              }))}
            />
          </Field>
          <Field label="Tipo de medición">
            <SelectField value={tipoMedicion} onChange={setTipoMedicion} options={TIPOS_MEDICION} />
          </Field>
          <Field label="Medición *">
            <input
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className={INPUT}
              placeholder="Ej: 12.4 mm"
            />
          </Field>
          <Field label="Profesional">
            <input
              list="dl-profesionales"
              value={profesional}
              onChange={(e) => setProfesional(e.target.value)}
              className={INPUT}
              placeholder="Nombre del profesional"
            />
          </Field>
          <Field label="Observación clínica *">
            <textarea
              required
              rows={3}
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              className={TEXTAREA}
              placeholder="Hallazgos, seguimiento…"
            />
          </Field>
          <button type="submit" className={`${BTN_PRIMARIO} w-full`}>
            <Plus className="size-4" />
            Guardar anotación
          </button>
        </form>
      </div>

      {lista.length > 0 && (
        <ul className="space-y-2.5">
          {lista.map((a) => (
            <li key={a.id} className={`${ITEM} flex items-start gap-3`}>
              <span className={`${CIRCULO_ICONO} size-9`}>
                <Ruler className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{a.tipoMedicion}</p>
                  <Badge tono="primary">{a.valor}</Badge>
                  <span className="text-[11px] text-muted-foreground">{a.estudioNombre}</span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{a.observacion}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {[a.profesional, formatearFecha(a.fecha)].filter(Boolean).join(" · ")}
                </p>
              </div>
              <BotonBorrar
                etiqueta="Eliminar anotación"
                onClick={() => {
                  // TODO backend: DELETE /pacientes/:id/anotaciones/:anotacionId
                  cambiar("anotaciones", (prev) => prev.filter((x) => x.id !== a.id));
                  onToast("Anotación eliminada");
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Estudios vinculados al tratamiento */
export function VinculadosTab({
  datos,
  cambiar,
  onToast,
}: {
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
}) {
  const vincular = (s: EstudioPaciente, tratamientoId: number | null) => {
    // TODO backend: PATCH /pacientes/:id/estudios/:estudioId { tratamientoId }
    cambiar("estudios", (prev) => prev.map((x) => (x.id === s.id ? { ...x, tratamientoId } : x)));
    onToast(tratamientoId === null ? "Estudio desvinculado" : "Estudio vinculado al tratamiento");
  };

  const sinVincular = datos.estudios.filter(
    (s) => s.tratamientoId === null || !datos.tratamientos.some((t) => t.id === s.tratamientoId),
  );

  if (datos.tratamientos.length === 0) {
    return (
      <EstadoVacio
        icon={Link2}
        titulo="Estudios vinculados al tratamiento"
        texto="Primero agregá un tratamiento para poder vincularle estudios."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">Estudios vinculados al tratamiento</p>
        <p className="text-xs text-muted-foreground">
          Asociá cada estudio al tratamiento que lo requiere.
        </p>
      </div>

      <ul className="space-y-2.5">
        {datos.tratamientos.map((t) => {
          const vinculados = datos.estudios.filter((s) => s.tratamientoId === t.id);
          return (
            <li key={t.id} className={`${ITEM} space-y-2`}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{t.nombre}</p>
                {t.pieza && <Badge tono="primary">Pieza {t.pieza}</Badge>}
                <Badge tono={TONO_TRATAMIENTO[t.estado]}>{t.estado}</Badge>
                {t.profesional && (
                  <span className="text-[11px] text-muted-foreground">{t.profesional}</span>
                )}
              </div>
              {vinculados.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                  Sin estudios vinculados.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border bg-background/70 text-xs">
                  {vinculados.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 px-2.5 py-1.5"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-semibold">{s.tipo}</span>
                        <span className="text-muted-foreground"> · {formatearFecha(s.fecha)}</span>
                        {s.zona && <span className="text-muted-foreground"> · {s.zona}</span>}
                      </span>
                      <BotonMini icon={X} label="Desvincular" onClick={() => vincular(s, null)} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {sinVincular.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Estudios sin vincular
          </p>
          <ul className="space-y-2">
            {sinVincular.map((s) => (
              <li
                key={s.id}
                className={`${ITEM} grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]`}
              >
                <p className="min-w-0 truncate text-sm">
                  <span className="font-semibold">{s.tipo}</span>
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    · {formatearFecha(s.fecha)}
                  </span>
                </p>
                <SelectId
                  value={null}
                  onChange={(v) => {
                    if (v !== null) vincular(s, v);
                  }}
                  opciones={datos.tratamientos.map((t) => ({
                    id: t.id,
                    label: t.pieza ? `${t.nombre} · pieza ${t.pieza}` : t.nombre,
                  }))}
                  placeholder="Vincular a tratamiento…"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* Diagnóstico */
export function DiagnosticoForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (
    d: Pick<
      DiagnosticoPaciente,
      "titulo" | "descripcion" | "pieza" | "profesional" | "observacion"
    >,
  ) => void;
  onCancel: () => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [pieza, setPieza] = useState("");
  const [profesional, setProfesional] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [observacion, setObservacion] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      titulo: titulo.trim(),
      pieza: pieza.trim(),
      profesional: profesional.trim(),
      descripcion: descripcion.trim(),
      observacion: observacion.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Diagnóstico *">
        <input
          autoFocus
          required
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          className={INPUT}
          placeholder="Ej: Caries profunda, periodontitis"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Pieza dental">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 36"
          />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Nombre del profesional"
          />
        </Field>
      </div>
      <Field label="Descripción *">
        <textarea
          required
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          className={TEXTAREA}
          placeholder="Hallazgos y descripción del diagnóstico…"
        />
      </Field>
      <Field label="Observación">
        <textarea
          rows={2}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          className={TEXTAREA}
          placeholder="Indicaciones y seguimiento…"
        />
      </Field>
      <Acciones etiqueta="Guardar diagnóstico" onCancel={onCancel} />
    </form>
  );
}

export function DiagnosticoTab({
  datos,
  cambiar,
  onToast,
}: {
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState<"todos" | EstadoDiagnostico>("todos");
  const lista = [...datos.diagnosticos].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const activos = datos.diagnosticos.filter((d) => d.estado === "Activo").length;
  const resueltos = datos.diagnosticos.filter((d) => d.estado === "Resuelto").length;
  const visibles = filtro === "todos" ? lista : lista.filter((d) => d.estado === filtro);

  const FILTROS: { id: "todos" | EstadoDiagnostico; label: string; n: number }[] = [
    { id: "todos", label: "Todos", n: datos.diagnosticos.length },
    { id: "Activo", label: "Activos", n: activos },
    { id: "Resuelto", label: "Resueltos", n: resueltos },
  ];

  const cambiarEstado = (d: DiagnosticoPaciente, estado: EstadoDiagnostico) => {
    // TODO backend: PATCH /pacientes/:id/diagnosticos/:diagnosticoId { estado }
    cambiar("diagnosticos", (prev) => prev.map((x) => (x.id === d.id ? { ...x, estado } : x)));
    onToast(`${d.titulo}: ${estado.toLowerCase()}`);
  };

  return (
    <div className="space-y-3">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className={`${CIRCULO_ICONO} size-10`}>
            <Activity className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Diagnóstico registrado</p>
            <p className="text-xs text-muted-foreground">
              Diagnósticos del paciente con su estado y seguimiento.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setAbierto(true)} className={BTN_PRIMARIO}>
          <Plus className="size-4" />
          Nuevo diagnóstico
        </button>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
        <ResumenCuenta
          etiqueta="Total"
          valor={String(datos.diagnosticos.length)}
          icon={Stethoscope}
        />
        <ResumenCuenta
          etiqueta="Activos"
          valor={String(activos)}
          icon={Activity}
          tono="text-primary"
        />
        <ResumenCuenta
          etiqueta="Resueltos"
          valor={String(resueltos)}
          icon={Check}
          tono="text-emerald-600"
        />
      </div>

      {datos.diagnosticos.length === 0 ? (
        <EstadoVacio
          icon={Activity}
          titulo="Sin diagnósticos registrados"
          texto="Cada diagnóstico puede estar:"
          chips={ESTADOS_DIAGNOSTICO}
        />
      ) : (
        <>
          {/* Filtro (sin scroll) */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-primary/15 bg-primary/5 p-1.5">
            {FILTROS.map((f) => {
              const activo = filtro === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltro(f.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    activo
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                      : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  }`}
                >
                  {f.label}
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-semibold ${
                      activo ? "bg-white/20 text-primary-foreground" : "bg-primary/10 text-primary"
                    }`}
                  >
                    {f.n}
                  </span>
                </button>
              );
            })}
          </div>

          {visibles.length === 0 ? (
            <EstadoVacio
              icon={Activity}
              titulo={
                filtro === "Activo" ? "Sin diagnósticos activos" : "Sin diagnósticos resueltos"
              }
              texto="Cambiá el filtro para ver los demás diagnósticos."
            />
          ) : (
            <ul className="space-y-2.5">
              {visibles.map((d) => {
                const activo = d.estado === "Activo";
                return (
                  <li key={d.id} className={`${ITEM} flex items-start gap-3 pl-4`}>
                    <span
                      aria-hidden
                      className={`absolute inset-y-0 left-0 w-1 ${activo ? "bg-primary" : "bg-emerald-500"}`}
                    />
                    <span className={`${CIRCULO_ICONO} size-10`}>
                      {activo ? <Activity className="size-5" /> : <Check className="size-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold">{d.titulo}</p>
                          {d.pieza && <Badge tono="primary">Pieza {d.pieza}</Badge>}
                          <Badge tono={TONO_DIAGNOSTICO[d.estado]}>{d.estado}</Badge>
                        </div>
                        <BotonBorrar
                          etiqueta="Eliminar diagnóstico"
                          onClick={() => {
                            // TODO backend: DELETE /pacientes/:id/diagnosticos/:diagnosticoId
                            cambiar("diagnosticos", (prev) => prev.filter((x) => x.id !== d.id));
                            onToast("Diagnóstico eliminado");
                          }}
                        />
                      </div>

                      <p className="mt-1 text-sm">{d.descripcion}</p>

                      {d.observacion && (
                        <div className="mt-2 rounded-lg border border-dashed border-primary/25 bg-primary/5 px-2.5 py-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Observación
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{d.observacion}</p>
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <CalendarDays className="size-3" />
                          {[d.profesional, formatearFecha(d.fecha)].filter(Boolean).join(" · ")}
                        </p>
                        {activo ? (
                          <BotonMini
                            icon={Check}
                            label="Marcar como resuelto"
                            onClick={() => cambiarEstado(d, "Resuelto")}
                          />
                        ) : (
                          <BotonMini
                            icon={Activity}
                            label="Reactivar"
                            onClick={() => cambiarEstado(d, "Activo")}
                          />
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {abierto && (
        <Modal title="Nuevo diagnóstico" onClose={() => setAbierto(false)}>
          <DiagnosticoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/diagnosticos
              cambiar("diagnosticos", (prev) => [
                ...prev,
                { ...nuevo, id: Date.now(), estado: "Activo" as const, fecha: hoyISO() },
              ]);
              setAbierto(false);
              onToast("Diagnóstico guardado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

export function FotografiaForm({
  tratamientos,
  onSubmit,
  onCancel,
}: {
  tratamientos: TratamientoPaciente[];
  onSubmit: (foto: Omit<FotografiaClinica, "id">) => void;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [profesional, setProfesional] = useState("");
  const [tipo, setTipo] = useState(TIPOS_FOTOGRAFIA[0]!);
  const [observacion, setObservacion] = useState("");
  const [tratamientoId, setTratamientoId] = useState<number | null>(null);
  const [pieza, setPieza] = useState("");
  const slug = useClinicaReal()?.slug ?? null;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) return;
    onSubmit({
      fecha,
      profesional: profesional.trim(),
      tipo,
      observacion: observacion.trim(),
      tratamientoId,
      pieza: pieza.trim(),
      archivoNombre: archivo.name,
      // Clínica real → Cloudinary; demo → data URL. Nunca blob: (se rompe al recargar).
      url: await urlPersistenteImagen(archivo, slug),
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Tipo *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_FOTOGRAFIA} />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Profesional"
          />
        </Field>
        <Field label="Diente relacionado">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 21"
          />
        </Field>
        <Field label="Tratamiento relacionado">
          <SelectId
            value={tratamientoId}
            onChange={setTratamientoId}
            opciones={tratamientos.map((t) => ({
              id: t.id,
              label: t.pieza ? `${t.nombre} · ${t.pieza}` : t.nombre,
            }))}
            placeholder="Sin vincular"
          />
        </Field>
      </div>
      <Field label="Observación">
        <textarea
          rows={2}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          className={TEXTAREA}
          placeholder="Observación clínica de la fotografía…"
        />
      </Field>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-3 text-left text-sm hover:bg-primary/10"
      >
        <Camera className="size-4 text-primary" />
        <span className="min-w-0 flex-1 truncate">
          {archivo
            ? `${archivo.name} · ${formatearTamano(archivo.size)}`
            : "Cargar fotografía clínica"}
        </span>
        <Upload className="size-4 text-muted-foreground" />
      </button>
      {!archivo && (
        <p className="text-[11px] text-muted-foreground">
          La fotografía se guarda localmente en esta experiencia frontend hasta integrar
          almacenamiento.
        </p>
      )}
      <Acciones etiqueta="Guardar fotografía" onCancel={onCancel} />
    </form>
  );
}

export function CompararFotografias({ fotografias }: { fotografias: FotografiaClinica[] }) {
  const [antesId, setAntesId] = useState<number | null>(null);
  const [despuesId, setDespuesId] = useState<number | null>(null);
  const [modo, setModo] = useState<"lado" | "slider">("lado");
  const [posicion, setPosicion] = useState(50);
  const antes = (fotografias.find((f) => f.id === antesId) ?? fotografias[0])!;
  const despues = (fotografias.find((f) => f.id === despuesId) ??
    fotografias[fotografias.length - 1])!;
  if (fotografias.length < 2)
    return (
      <EstadoVacio
        icon={GitCompare}
        titulo="Comparación de fotografías"
        texto="Cargá al menos dos fotografías clínicas para comparar antes y después."
      />
    );
  const opciones = fotografias.map((f) => ({
    id: f.id,
    label: `${f.tipo} · ${formatearFecha(f.fecha)}`,
  }));
  const imagen = (f: FotografiaClinica, className = "") =>
    f?.url && esImagen(f.archivoNombre) ? (
      <img src={f.url} alt={f.tipo} className={`h-full w-full object-contain ${className}`} />
    ) : (
      <IlustracionEstudio tipo="Fotografía clínica" className="h-full w-full" />
    );
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <Field label="Antes">
          <SelectId value={antes.id} onChange={setAntesId} opciones={opciones} />
        </Field>
        <Field label="Después">
          <SelectId value={despues.id} onChange={setDespuesId} opciones={opciones} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <BotonMini label="Lado a lado" onClick={() => setModo("lado")} />
        <BotonMini label="Slider antes / después" onClick={() => setModo("slider")} />
      </div>
      {modo === "lado" ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className={ITEM}>
            <p className="mb-1 text-xs font-semibold">Antes · {antes.tipo}</p>
            <div className="h-64 overflow-hidden rounded-xl border border-border bg-muted/30">
              {imagen(antes)}
            </div>
          </div>
          <div className={ITEM}>
            <p className="mb-1 text-xs font-semibold">Después · {despues.tipo}</p>
            <div className="h-64 overflow-hidden rounded-xl border border-border bg-muted/30">
              {imagen(despues)}
            </div>
          </div>
        </div>
      ) : (
        <div className={`${ITEM} space-y-2`}>
          <div className="relative h-80 overflow-hidden rounded-xl border border-border bg-muted/30">
            {imagen(despues)}
            <div
              className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-white/80 bg-background/20"
              style={{ width: `${posicion}%` }}
            >
              {imagen(antes)}
            </div>
            <span className="absolute left-2 top-2 rounded-full bg-background/90 px-2 py-1 text-[10px] font-semibold shadow">
              Antes
            </span>
            <span className="absolute right-2 top-2 rounded-full bg-background/90 px-2 py-1 text-[10px] font-semibold shadow">
              Después
            </span>
          </div>
          <input
            aria-label="Posición de comparación"
            type="range"
            min={0}
            max={100}
            value={posicion}
            onChange={(e) => setPosicion(Number(e.target.value))}
            className="w-full"
          />
        </div>
      )}
    </div>
  );
}

export function SimulacionForm({
  fotografias,
  tratamientos,
  onSubmit,
  onCancel,
}: {
  fotografias: FotografiaClinica[];
  tratamientos: TratamientoPaciente[];
  onSubmit: (s: Omit<SimulacionEstetica, "id">) => void;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fotografiaId, setFotografiaId] = useState(fotografias[0]?.id ?? 0);
  const [tipo, setTipo] = useState(TIPOS_SIMULACION[0]!);
  const [profesional, setProfesional] = useState("");
  const [tratamientoId, setTratamientoId] = useState<number | null>(null);
  const [observacion, setObservacion] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const slug = useClinicaReal()?.slug ?? null;
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!fotografiaId) return;
    onSubmit({
      fecha: hoyISO(),
      profesional: profesional.trim(),
      tipo,
      fotografiaId,
      tratamientoId,
      imagenSimuladaNombre: archivo?.name ?? "",
      // Clínica real → Cloudinary; demo → data URL. Nunca blob: (se rompe al recargar).
      imagenSimuladaUrl: archivo ? await urlPersistenteImagen(archivo, slug) : "",
      estado: "Preparada",
      observacion: observacion.trim(),
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800">
        <div className="flex items-center gap-2 font-semibold">
          <CaraEsther className="size-4" /> Simulación orientativa
        </div>
        <p className="mt-1">
          La simulación es una representación visual de referencia y no constituye una garantía de
          resultado clínico. La generación automática por IA queda preparada para una futura
          integración.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Fotografía base *">
          <SelectId
            value={fotografiaId || null}
            onChange={(v) => setFotografiaId(v ?? 0)}
            opciones={fotografias.map((f) => ({
              id: f.id,
              label: `${f.tipo} · ${formatearFecha(f.fecha)}`,
            }))}
            placeholder="Seleccionar fotografía"
          />
        </Field>
        <Field label="Tipo de simulación">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_SIMULACION} />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Profesional"
          />
        </Field>
        <Field label="Tratamiento relacionado">
          <SelectId
            value={tratamientoId}
            onChange={setTratamientoId}
            opciones={tratamientos.map((t) => ({ id: t.id, label: t.nombre }))}
            placeholder="Sin vincular"
          />
        </Field>
      </div>
      <Field label="Observación">
        <textarea
          rows={2}
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          className={TEXTAREA}
          placeholder="Objetivo visual de la simulación…"
        />
      </Field>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-3 text-left text-sm hover:bg-primary/10"
      >
        <Upload className="size-4 text-primary" />
        <span className="min-w-0 flex-1 truncate">
          {archivo
            ? `${archivo.name} · ${formatearTamano(archivo.size)}`
            : "Adjuntar simulación visual (opcional)"}
        </span>
      </button>
      <p className="text-[11px] text-muted-foreground">
        Si no adjuntás una imagen, se guarda la preparación y queda lista para una futura API de
        generación.
      </p>
      <Acciones etiqueta="Guardar simulación" onCancel={onCancel} />
    </form>
  );
}

export function FotografiasSec({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [simulacionAbierta, setSimulacionAbierta] = useState(false);
  const [tab, setTab] = useState<"galeria" | "comparar" | "simulacion">("galeria");
  // La simulación estética usa IA: solo en Plus y Enterprise.
  const conIA = useConIA();
  const lista = [...datos.fotografias].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );
  return (
    <div className="space-y-3">
      <Encabezado
        icon={Camera}
        titulo="Fotografías clínicas"
        descripcion="Registros fotográficos organizados por tipo, fecha, pieza y tratamiento."
        etiquetaBoton="Cargar fotografía"
        onAgregar={() => setAbierto(true)}
      />
      <div className="rounded-xl border border-border/80 bg-card p-1 shadow-sm">
        <div className={`grid grid-cols-1 gap-1 ${conIA ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {(
            [
              ["galeria", "Galería"],
              ["comparar", "Antes / Después"],
              ["simulacion", "Simulación estética"],
            ] as const
          )
            .filter(([id]) => conIA || id !== "simulacion")
            .map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${tab === id ? "bg-gradient-to-r from-primary to-fuchsia-500 text-white shadow-[0_8px_18px_-10px_rgba(124,58,237,0.9)]" : "text-muted-foreground hover:bg-primary/[0.06]"}`}
              >
                {label}
              </button>
            ))}
        </div>
      </div>
      {tab === "galeria" &&
        (lista.length === 0 ? (
          <EstadoVacio
            icon={Camera}
            titulo="Sin fotografías clínicas"
            texto="Cargá registros de frente, sonrisa, perfiles e intraorales."
            chips={TIPOS_FOTOGRAFIA}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {lista.map((f) => (
              <div key={f.id} className={ITEM}>
                <div className="group/foto relative aspect-square overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_30%_20%,rgba(217,70,239,0.18),transparent_55%),linear-gradient(145deg,#1e1b4b,#3b0764)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
                  {f.url && esImagen(f.archivoNombre) ? (
                    <img
                      src={f.url}
                      alt={f.tipo}
                      className="h-full w-full object-cover transition duration-500 group-hover/foto:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-center text-white/80">
                      <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur">
                        <Camera className="size-6" />
                      </span>
                      <span className="mt-1.5 text-[10.5px] font-semibold">{f.tipo}</span>
                    </div>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold">{f.tipo}</p>
                  <Badge tono="primary">{f.pieza || "General"}</Badge>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {formatearFecha(f.fecha)} · {f.profesional || "Profesional"}
                </p>
                {f.observacion && (
                  <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">
                    {f.observacion}
                  </p>
                )}
                <div className="mt-1 flex justify-end">
                  <BotonBorrar
                    compacto
                    etiqueta="Eliminar fotografía"
                    onClick={() => {
                      if (!window.confirm("¿Eliminar esta fotografía clínica?")) return;
                      cambiar("fotografias", (prev) => prev.filter((x) => x.id !== f.id));
                      onToast("Fotografía eliminada");
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        ))}
      {tab === "comparar" && <CompararFotografias fotografias={lista} />}
      {conIA && tab === "simulacion" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">Simulación estética</p>
              <p className="text-xs text-muted-foreground">
                Imagen original → simulación → comparación. La generación automática aún no está
                conectada.
              </p>
            </div>
            {datos.fotografias.length > 0 && (
              <BotonMini
                icon={CaraEsther}
                label="Nueva simulación"
                onClick={() => setSimulacionAbierta(true)}
              />
            )}
          </div>
          {datos.fotografias.length === 0 ? (
            <EstadoVacio
              icon={Camera}
              titulo="Primero cargá una fotografía"
              texto="La simulación estética necesita una fotografía clínica como imagen original."
            />
          ) : datos.simulaciones.length === 0 ? (
            <EstadoVacio
              icon={CaraEsther}
              titulo="Sin simulaciones guardadas"
              texto="Prepará una simulación visual sobre una fotografía del paciente."
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {datos.simulaciones.map((s) => {
                const base = datos.fotografias.find((f) => f.id === s.fotografiaId);
                return (
                  <div key={s.id} className={ITEM}>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="overflow-hidden rounded-lg border border-border bg-muted/30">
                        <div className="p-1.5 text-[9px] font-semibold text-muted-foreground">
                          Original
                        </div>
                        <div className="h-40">
                          {base?.url ? (
                            <img
                              src={base.url}
                              alt="Original"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="grid h-full place-items-center text-xs text-muted-foreground">
                              Sin imagen
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-lg border border-border bg-muted/30">
                        <div className="p-1.5 text-[9px] font-semibold text-muted-foreground">
                          Simulación
                        </div>
                        <div className="h-40">
                          {s.imagenSimuladaUrl ? (
                            <img
                              src={s.imagenSimuladaUrl}
                              alt="Simulación"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="grid h-full place-items-center px-3 text-center text-xs text-muted-foreground">
                              Pendiente de generación visual
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{s.tipo}</p>
                      <Badge tono="ambar">{s.estado}</Badge>
                    </div>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {formatearFecha(s.fecha)} · {s.profesional || "Profesional"}
                    </p>
                    {s.observacion && (
                      <p className="mt-1 text-xs text-muted-foreground">{s.observacion}</p>
                    )}
                    <div className="mt-2 flex justify-end">
                      <BotonBorrar
                        compacto
                        etiqueta="Eliminar simulación"
                        onClick={() => {
                          if (!window.confirm("¿Eliminar esta simulación?")) return;
                          cambiar("simulaciones", (prev) => prev.filter((x) => x.id !== s.id));
                          onToast("Simulación eliminada");
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {abierto && (
        <Modal title="Nueva fotografía clínica" onClose={() => setAbierto(false)}>
          <FotografiaForm
            tratamientos={datos.tratamientos}
            onCancel={() => setAbierto(false)}
            onSubmit={(foto) => {
              cambiar("fotografias", (prev) => [...prev, { ...foto, id: Date.now() }]);
              cambiar("auditoria", (prev) => [
                ...prev,
                {
                  id: Date.now() + 1,
                  usuario: foto.profesional || "Profesional",
                  accion: "Agregó una fotografía clínica",
                  fecha: foto.fecha,
                  hora: new Date().toTimeString().slice(0, 5),
                },
              ]);
              setAbierto(false);
              onToast("Fotografía clínica guardada");
            }}
          />
        </Modal>
      )}
      {simulacionAbierta && (
        <Modal title="Nueva simulación estética" onClose={() => setSimulacionAbierta(false)}>
          <SimulacionForm
            fotografias={lista}
            tratamientos={datos.tratamientos}
            onCancel={() => setSimulacionAbierta(false)}
            onSubmit={(sim) => {
              cambiar("simulaciones", (prev) => [...prev, { ...sim, id: Date.now() }]);
              setSimulacionAbierta(false);
              onToast("Simulación guardada como representación orientativa");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* Sección principal de estudios */
export type TabEstudios =
  "galeria" | "fotografias" | "comparar" | "anotaciones" | "vinculados" | "diagnostico";

/* ───────────── Órdenes de estudio ─────────────
   El profesional pide el estudio con un toque: sale un PDF con el membrete de la clínica para
   mandarlo por WhatsApp al paciente (o al centro radiológico). Queda «Pendiente» en la ficha
   hasta que llega; si tarda más de DIAS_ORDEN_PENDIENTE días, avisa: recordatorio en
   Notificaciones (todos los planes) y, si la clínica lo activa, una automatización le escribe
   al paciente (planes con Automatizaciones). */

export const DIAS_ORDEN_PENDIENTE = 7;
export const TIPOS_ORDEN = TIPOS_ESTUDIO.filter((t) => !/^Fotograf/.test(t));

/** «3» → 31…38; «36, 4» → «36, 41»… (numeración FDI) */
export function sugerirPiezas(texto: string): string[] {
  const partes = texto
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  const ultima = partes.at(-1) ?? "";
  if (!/^\d{1,2}$/.test(ultima)) return [];
  const antes = partes
    .slice(0, -1)
    .map((x) => `${x}, `)
    .join("");
  return PIEZAS_FDI.filter((p) => p.startsWith(ultima) && p !== ultima)
    .slice(0, 8)
    .map((p) => `${antes}${p}`);
}

export const diasDesde = (iso: string) =>
  Math.max(0, Math.floor((Date.parse(hoyISO()) - Date.parse(iso)) / 86_400_000));

export function htmlOrden(o: OrdenEstudio, contexto?: ContextoPaciente, membrete = "") {
  const fuente = getComputedStyle(document.body).fontFamily;
  const fila = (et: string, v: string) =>
    v ? `<div class="f"><div class="et">${et}</div><div>${escapar(v)}</div></div>` : "";
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Orden ${escapar(o.numero)}</title>
<style>
  @page { size: A5; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: ${fuente}; color: #171717; font-size: 13px; margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #6d28d9; padding-bottom: 10px; }
  .top h1 { font-size: 18px; margin: 0; }
  .top small { color: #737373; text-transform: uppercase; letter-spacing: .05em; font-size: 10px; }
  .der { text-align: right; font-size: 11px; color: #737373; }
  .der b { display: block; font-size: 14px; color: #171717; }
  .caja { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #fafafa; border-radius: 8px; padding: 10px 12px; margin-top: 12px; font-size: 12px; }
  .et { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #737373; font-weight: 600; margin-bottom: 2px; }
  .pedido { margin-top: 18px; border: 1px solid #ddd6fe; border-radius: 10px; padding: 12px 14px; }
  .pedido h2 { margin: 0 0 8px; font-size: 16px; color: #6d28d9; }
  .f { margin-top: 8px; font-size: 13px; white-space: pre-line; }
  .urg { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; background: #fee2e2; color: #b91c1c; font-size: 10px; font-weight: 700; letter-spacing: .05em; vertical-align: middle; }
  .pie { display: flex; justify-content: flex-end; margin-top: 56px; }
  .firma { width: 210px; text-align: center; border-top: 1px solid #a3a3a3; padding-top: 4px; font-size: 11px; }
</style>
</head>
<body>
  ${membrete}
  <div class="top">
    <div>
      <h1>${escapar(contexto?.clinica || "Orden de estudio")}</h1>
      <small>Orden de estudio</small>
    </div>
    <div class="der">
      <b>${escapar(o.numero)}</b>
      Fecha: ${escapar(formatearFecha(o.fecha))}
    </div>
  </div>
  <div class="caja">
    <div><div class="et">Paciente</div><strong>${escapar(contexto?.paciente || "—")}</strong></div>
    <div><div class="et">Profesional</div><strong>${escapar(o.profesional || "—")}</strong>${o.matricula ? `<br/>Mat. ${escapar(o.matricula)}` : ""}</div>
  </div>
  <div class="pedido">
    <h2>${escapar(o.tipo)}${o.urgente ? '<span class="urg">URGENTE</span>' : ""}</h2>
    ${fila("Piezas", o.piezas)}
    ${fila("Zona", o.zona)}
    ${fila("Motivo / diagnóstico presuntivo", o.indicacion)}
    ${fila("Centro radiológico", o.centro)}
  </div>
  <div class="pie"><div class="firma"><strong>${escapar(o.profesional || "Profesional")}</strong>${o.matricula ? `<br/>Mat. ${escapar(o.matricula)}` : ""}</div></div>
</body>
</html>`;
}

export async function enviarOrdenWhatsApp(
  o: OrdenEstudio,
  contexto: ContextoPaciente | undefined,
  membrete: string,
  onToast: (m: string) => void,
) {
  const nombre = (contexto?.paciente ?? "").split(" ")[0] || "";
  const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 Te enviamos la orden para tu ${o.tipo.toLowerCase()}${o.piezas ? ` (piezas ${o.piezas})` : ""}${o.centro ? `. Podés hacerla en ${o.centro}` : ""}.\n\nCuando tengas el estudio, mandanos por acá una foto o el archivo y lo sumamos a tu ficha. ¡Gracias!\n\n${contexto?.clinica || "La clínica"}`;
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (
      typeof nav.share === "function" &&
      /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    ) {
      const blob = await pdfBlobDeHtml(htmlOrden(o, contexto, membrete), "a5");
      if (blob) {
        const archivo = new File([blob], `orden-${o.numero}.pdf`, { type: "application/pdf" });
        if (nav.canShare?.({ files: [archivo] })) {
          await nav.share({ files: [archivo], text: texto, title: `Orden ${o.numero}` });
          return;
        }
      }
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return;
  }
  const numero = numeroWhatsApp(contexto?.telefono);
  window.open(
    `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`,
    "_blank",
    "noopener,noreferrer",
  );
  if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
}

export function OrdenEstudioForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (o: Omit<OrdenEstudio, "id" | "numero" | "estado">) => void;
  onCancel: () => void;
}) {
  const profesionales = useProfesionales();
  const { miembros } = useEquipo();
  const paisOrden = usePaisClinica();
  const [tipo, setTipo] = useState(TIPOS_ORDEN[1] ?? TIPOS_ORDEN[0] ?? "");
  const [fecha, setFecha] = useState(hoyISO());
  const [piezas, setPiezas] = useState("");
  const [zona, setZona] = useState("");
  const [indicacion, setIndicacion] = useState("");
  const [centro, setCentro] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [profesional, setProfesional] = useState(profesionales[0] ?? "");
  const [matricula, setMatricula] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const perfil = miembros.find(
      (m) => `${m.firstName} ${m.lastName}`.trim() === profesional.trim(),
    );
    if (perfil?.licenseNumber) setMatricula(perfil.licenseNumber);
  }, [profesional]); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!profesional.trim()) return setError("Elegí el profesional que pide el estudio.");
    onSubmit({
      fecha,
      tipo,
      piezas: piezas.trim(),
      zona: zona.trim(),
      indicacion: indicacion.trim(),
      centro: centro.trim(),
      urgente,
      profesional: profesional.trim(),
      matricula: matricula.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Estudio que se pide *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_ORDEN} />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Piezas">
          <Autocompletar
            value={piezas}
            onChange={setPiezas}
            sugerir={sugerirPiezas}
            className={INPUT}
            placeholder="Ej: 36, 37"
            ariaLabel="Piezas"
          />
        </Field>
        <Field label="Zona">
          <input
            value={zona}
            onChange={(e) => setZona(e.target.value)}
            className={INPUT}
            placeholder="Ej: maxilar inferior izquierdo"
          />
        </Field>
        <Field label="Profesional *">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => {
              setProfesional(e.target.value);
              setError("");
            }}
            className={INPUT}
            placeholder="Quién pide el estudio"
          />
        </Field>
        <Field label="Matrícula">
          <input
            value={matricula}
            onChange={(e) => setMatricula(e.target.value)}
            className={INPUT}
            placeholder="Ej: MN 12345"
          />
        </Field>
      </div>
      <Field label="Motivo / diagnóstico presuntivo">
        <Autocompletar
          value={indicacion}
          onChange={setIndicacion}
          sugerir={(t) => sugerirDiagnostico(t, paisOrden)}
          className={INPUT}
          placeholder="Ej: Control de endodoncia pieza 36"
          ariaLabel="Motivo"
        />
      </Field>
      <Field label="Centro radiológico (opcional)">
        <input
          value={centro}
          onChange={(e) => setCentro(e.target.value)}
          className={INPUT}
          placeholder="Dónde conviene hacerlo"
        />
      </Field>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={urgente}
          onChange={(e) => setUrgente(e.target.checked)}
          className="size-4 accent-[var(--color-primary)]"
        />
        Es urgente
      </label>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      <Acciones etiqueta="Crear orden" onCancel={onCancel} />
    </form>
  );
}

/** Manda por WhatsApp el enlace para que el paciente suba su estudio (sin iniciar sesión). */
export async function pedirEstudioAlPaciente(
  contexto: ContextoPaciente | undefined,
  orden: OrdenEstudio | null,
  onToast: (m: string) => void,
) {
  if (!contexto?.pacienteId) return onToast("Abrí la ficha del paciente para mandarle el enlace.");
  // Se abre la ventana ya (si no, el celular la bloquea) y se completa cuando llega el enlace
  const ventana = window.open("", "_blank");
  if (ventana) ventana.opener = null;
  try {
    const url = await crearEnlaceEstudio({
      pacienteId: contexto.pacienteId,
      ordenId: orden?.id ?? null,
      nombre: contexto.paciente ?? "",
      tipo: orden?.tipo ?? "",
    });
    const nombre = (contexto.paciente ?? "").split(" ")[0] || "";
    const texto =
      `Hola${nombre ? ` ${nombre}` : ""} 👋 Para sumar ${orden ? `tu ${orden.tipo.toLowerCase()}` : "tu estudio"} a tu ficha, subilo desde acá (una foto clara o el PDF del centro radiológico):
${url}

El enlace vence en 14 días. ¡Gracias!
${contexto.clinica || ""}`.trim();
    const numero = numeroWhatsApp(contexto.telefono);
    const destino = `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`;
    if (ventana) ventana.location.href = destino;
    else window.open(destino, "_blank", "noopener,noreferrer");
    onToast(
      numero
        ? "Enlace listo: se abrió WhatsApp para mandárselo"
        : "Enlace listo: elegí el contacto en WhatsApp",
    );
  } catch (e) {
    ventana?.close();
    onToast(
      e instanceof Error && e.message ? e.message : "No se pudo crear el enlace. Probá de nuevo.",
    );
  }
}

export function OrdenesEstudioCard({
  ordenes,
  contexto,
  onPedir,
  onLlego,
  onCancelar,
  onToast,
}: {
  ordenes: OrdenEstudio[];
  contexto?: ContextoPaciente | undefined;
  onPedir: () => void;
  onLlego: (o: OrdenEstudio) => void;
  onCancelar: (o: OrdenEstudio) => void;
  onToast: (m: string) => void;
}) {
  const marca = useMarca();
  const membrete = membreteHTML(marca, contexto?.clinica || "Clínica");
  const pendientes = ordenes
    .filter((o) => o.estado === "Pendiente")
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const recibidas = ordenes.filter((o) => o.estado === "Recibido").length;
  return (
    <div className="rounded-2xl border border-primary/12 bg-card p-3 shadow-[0_10px_26px_-22px_rgba(76,29,149,0.6)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
          <ClipboardList className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Órdenes de estudio</p>
          <p className="text-[11px] text-muted-foreground">
            {pendientes.length
              ? `${pendientes.length} pendiente${pendientes.length === 1 ? "" : "s"} de recibir${recibidas ? ` · ${recibidas} recibida${recibidas === 1 ? "" : "s"}` : ""}`
              : recibidas
                ? `Todas recibidas (${recibidas})`
                : "Pedí una radiografía o tomografía y mandásela al paciente por WhatsApp."}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => void pedirEstudioAlPaciente(contexto, null, onToast)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 text-[12px] font-semibold text-primary transition-colors hover:bg-primary/[0.06]"
          >
            <Upload className="size-3.5" />
            Enlace para subir
          </button>
          <button type="button" onClick={onPedir} className={BTN_PRIMARIO}>
            <Plus className="size-4" />
            Pedir estudio
          </button>
        </div>
      </div>
      {pendientes.length > 0 && (
        <ul className="mt-3 space-y-2">
          {pendientes.map((o) => {
            const dias = diasDesde(o.fecha);
            const atrasada = dias >= DIAS_ORDEN_PENDIENTE;
            return (
              <li key={o.id} className="rounded-xl border border-border bg-background/60 p-2.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-sm font-semibold">{o.tipo}</p>
                  {o.urgente && (
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">
                      Urgente
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      atrasada
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {dias === 0 ? "Pedida hoy" : `Pedida hace ${dias} día${dias === 1 ? "" : "s"}`}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {[o.numero, o.piezas && `Piezas ${o.piezas}`, o.centro, o.profesional]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BotonMini icon={Check} label="Llegó el estudio" onClick={() => onLlego(o)} />
                  <BotonMini
                    icon={Upload}
                    label="Que lo suba el paciente"
                    onClick={() => void pedirEstudioAlPaciente(contexto, o, onToast)}
                  />
                  <BotonMini
                    icon={MessageCircle}
                    label="Enviar por WhatsApp"
                    onClick={() => void enviarOrdenWhatsApp(o, contexto, membrete, onToast)}
                  />
                  <BotonMini
                    icon={Download}
                    label="PDF"
                    onClick={() =>
                      void descargarPDF(htmlOrden(o, contexto, membrete), `orden-${o.numero}`, "a5")
                    }
                  />
                  <BotonMini icon={Ban} label="Cancelar" onClick={() => onCancelar(o)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ───────────── Carga rápida desde el celular ─────────────
   Sacás la foto con la cámara o elegís varios archivos juntos; el tipo y la pieza se sugieren
   solos (por el nombre del archivo y la forma de la imagen) y se guardan todos de una vez.
   Los archivos van a Cloudinary (nunca a la base). Si hay una orden pendiente del mismo tipo,
   se vincula sola y queda recibida. */

export type ArchivoRapido = {
  id: string;
  archivo: File;
  vista: string;
  tipo: string;
  pieza: string;
  ordenId: number | null;
};

/** Tipo de estudio sugerido: por el nombre del archivo y, si es imagen, por su forma. */
export async function sugerirTipoEstudio(f: File): Promise<string> {
  const n = f.name.toLowerCase();
  if (/pano|opg|orto ?pan/.test(n)) return "Radiografía panorámica";
  if (/peri/.test(n)) return "Radiografía periapical";
  if (/bite|aleta/.test(n)) return "Radiografía bitewing";
  if (/cefa|tele|lateral/.test(n)) return "Radiografía cefalométrica";
  if (/tomo|cbct|cone|\.dcm/.test(n)) return "Tomografía (CBCT)";
  if (/oclus/.test(n)) return "Radiografía oclusal";
  if (/lab|anali/.test(n)) return "Análisis de laboratorio";
  if (f.type === "application/pdf") return "Otro";
  try {
    const bmp = await createImageBitmap(f);
    const r = bmp.width / bmp.height;
    bmp.close();
    if (r >= 1.7) return "Radiografía panorámica"; // muy apaisada
    if (r <= 0.85 || (r >= 1.15 && r < 1.45)) return "Radiografía periapical";
  } catch {
    /* formato que el navegador no lee (ej. HEIC): queda para elegir */
  }
  return "Fotografía intraoral";
}

/** Pieza FDI sugerida por el nombre del archivo (ej. «perio_36.jpg» → 36). */
export function sugerirPiezaArchivo(nombre: string): string {
  const m = nombre.match(/(?:^|[^0-9])([1-4][1-8]|[5-8][1-5])(?:[^0-9]|$)/);
  return m?.[1] ?? "";
}

export function CargaRapidaEstudios({
  ordenes,
  onGuardar,
  onToast,
}: {
  ordenes: OrdenEstudio[];
  onGuardar: (estudios: Omit<EstudioPaciente, "id">[], ordenesRecibidas: number[]) => void;
  onToast: (m: string) => void;
}) {
  const camara = useRef<HTMLInputElement>(null);
  const varios = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ArchivoRapido[]>([]);
  const [guardando, setGuardando] = useState<{ hecho: number; total: number } | null>(null);
  const pendientes = ordenes.filter((o) => o.estado === "Pendiente");

  const agregar = async (lista: FileList | null) => {
    if (!lista?.length) return;
    const validos = Array.from(lista).filter(
      (f) => f.type.startsWith("image/") || f.type === "application/pdf",
    );
    if (validos.length < lista.length) onToast("Solo fotos o PDF");
    const nuevos = await Promise.all(
      validos.slice(0, 12).map(async (f, i) => {
        const tipo = await sugerirTipoEstudio(f);
        const orden = pendientes.find((o) => o.tipo === tipo) ?? null;
        return {
          id: `${Date.now()}-${i}`,
          archivo: f,
          vista: f.type.startsWith("image/") ? URL.createObjectURL(f) : "",
          tipo,
          pieza: sugerirPiezaArchivo(f.name) || orden?.piezas || "",
          ordenId: orden?.id ?? null,
        };
      }),
    );
    setItems((prev) => [...prev, ...nuevos].slice(0, 12));
  };

  const cerrar = () => {
    items.forEach((x) => x.vista && URL.revokeObjectURL(x.vista));
    setItems([]);
  };

  const guardar = async () => {
    setGuardando({ hecho: 0, total: items.length });
    const listos: Omit<EstudioPaciente, "id">[] = [];
    const recibidas = new Set<number>();
    let fallaron = 0;
    for (const [i, it] of items.entries()) {
      try {
        // Las fotos se achican un poco (se ven nítidas igual) y van a Cloudinary
        const archivo = it.archivo.type.startsWith("image/")
          ? await achicarFoto(it.archivo, 2400)
          : it.archivo;
        const url = await guardarArchivo(archivo, { nombre: it.archivo.name });
        const orden = it.ordenId ? pendientes.find((o) => o.id === it.ordenId) : undefined;
        listos.push({
          tipo: it.tipo,
          fecha: hoyISO(),
          zona: orden?.zona ?? "",
          solicitante: orden?.profesional ?? "",
          profesional: "",
          pieza: it.pieza.trim(),
          observaciones: "",
          diagnostico: "",
          archivoNombre: it.archivo.name,
          url,
          estadoInforme: "Sin informar",
          tratamientoId: null,
          ...(orden ? { ordenId: orden.id } : {}),
        });
        if (orden) recibidas.add(orden.id);
      } catch {
        fallaron++;
      }
      setGuardando({ hecho: i + 1, total: items.length });
    }
    setGuardando(null);
    if (listos.length) onGuardar(listos, [...recibidas]);
    if (fallaron)
      onToast(`${fallaron} archivo${fallaron === 1 ? "" : "s"} no se pudo subir. Probá de nuevo.`);
    else
      onToast(
        `${listos.length} estudio${listos.length === 1 ? "" : "s"} cargado${listos.length === 1 ? "" : "s"}`,
      );
    cerrar();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-2.5">
        <p className="min-w-0 flex-1 basis-40 text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground">Carga rápida:</span> sacá la foto o subí
          varios juntos. El tipo y la pieza se sugieren solos.
        </p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => camara.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 text-[12px] font-semibold text-primary hover:bg-primary/[0.06]"
          >
            <Camera className="size-3.5" />
            Sacar foto
          </button>
          <button
            type="button"
            onClick={() => varios.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/20 bg-card px-3 text-[12px] font-semibold text-primary hover:bg-primary/[0.06]"
          >
            <Images className="size-3.5" />
            Subir varios
          </button>
        </div>
        <input
          ref={camara}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void agregar(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={varios}
          type="file"
          accept="image/*,application/pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            void agregar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <Modal
          title={`Cargar ${items.length} estudio${items.length === 1 ? "" : "s"}`}
          onClose={() => !guardando && cerrar()}
        >
          <ul className="space-y-2.5">
            {items.map((it) => (
              <li key={it.id} className="flex gap-2.5 rounded-xl border border-border p-2">
                <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
                  {it.vista ? (
                    <img src={it.vista} alt="" className="size-full object-cover" />
                  ) : (
                    <FileText className="size-6 text-primary" />
                  )}
                </div>
                <div className="grid min-w-0 flex-1 grid-cols-[72px_minmax(0,1fr)] items-center gap-1.5">
                  <div className="col-span-2">
                    <SelectField
                      value={it.tipo}
                      onChange={(v) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === it.id ? { ...x, tipo: v } : x)),
                        )
                      }
                      options={TIPOS_ESTUDIO}
                    />
                  </div>
                  <input
                    value={it.pieza}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, pieza: e.target.value } : x)),
                      )
                    }
                    className={INPUT}
                    placeholder="Pieza"
                    inputMode="numeric"
                    aria-label="Pieza"
                  />
                  <p className="truncate text-[10px] text-muted-foreground">
                    {it.archivo.name}
                    {it.ordenId
                      ? ` · ${pendientes.find((o) => o.id === it.ordenId)?.numero ?? ""}`
                      : ""}
                  </p>
                </div>
                {!guardando && (
                  <button
                    type="button"
                    aria-label="Quitar"
                    onClick={() => {
                      if (it.vista) URL.revokeObjectURL(it.vista);
                      setItems((prev) => prev.filter((x) => x.id !== it.id));
                    }}
                    className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={!!guardando}
              onClick={() => varios.current?.click()}
              className="text-[12px] font-semibold text-primary hover:underline disabled:opacity-50"
            >
              + Agregar más
            </button>
            <button
              type="button"
              disabled={!!guardando}
              onClick={() => void guardar()}
              className={`${BTN_PRIMARIO} disabled:opacity-60`}
            >
              {guardando ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Subiendo {guardando.hecho}/{guardando.total}…
                </>
              ) : (
                <>
                  <Upload className="size-4" />
                  Guardar todos
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

/* ───────────── Informe rápido del estudio ─────────────
   Un toque en una plantilla y el informe queda escrito ({pieza} se completa solo). Se edita lo
   que haga falta y el estudio pasa a «Informado» con quién y cuándo. */
export function InformeEstudioForm({
  estudio,
  onSubmit,
  onCancel,
}: {
  estudio: EstudioPaciente;
  onSubmit: (
    cambios: Pick<
      EstudioPaciente,
      "diagnostico" | "observaciones" | "profesional" | "informadoEl" | "estadoInforme"
    >,
  ) => void;
  onCancel: () => void;
}) {
  const { base, propias, guardar, borrar, puedeGuardar } = usePlantillasInforme(estudio.tipo);
  const profesionales = useProfesionales();
  const [texto, setTexto] = useState(estudio.diagnostico ?? "");
  const [observaciones, setObservaciones] = useState(estudio.observaciones ?? "");
  const [profesional, setProfesional] = useState(estudio.profesional || profesionales[0] || "");
  const [nombrePlantilla, setNombrePlantilla] = useState("");
  const [guardandoPlantilla, setGuardandoPlantilla] = useState(false);
  const [error, setError] = useState("");
  const usar = (t: string) => {
    setTexto(completarPlantilla(t, estudio.pieza));
    setError("");
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return setError("Escribí el informe o elegí una plantilla.");
    onSubmit({
      diagnostico: texto.trim(),
      observaciones: observaciones.trim(),
      profesional: profesional.trim(),
      informadoEl: hoyISO(),
      estadoInforme: "Informado",
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-3">
      <p className="rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{estudio.tipo}</span>
        {estudio.pieza ? ` · Pieza ${estudio.pieza}` : ""} · {formatearFecha(estudio.fecha)}
      </p>
      <div>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-primary/80">
          Plantillas
        </p>
        <div className="flex flex-wrap gap-1.5">
          {base.map((p) => (
            <button
              key={p.nombre}
              type="button"
              onClick={() => usar(p.texto)}
              className="h-8 rounded-full border border-primary/15 bg-card px-3 text-xs font-semibold text-foreground/80 transition hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-primary-foreground"
            >
              {p.nombre}
            </button>
          ))}
          {propias.map((p) => (
            <span key={p.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => usar(p.texto)}
                className={`h-8 rounded-full border border-fuchsia-300 bg-fuchsia-50 px-3 text-xs font-semibold text-fuchsia-700 transition hover:border-primary hover:bg-primary hover:text-primary-foreground dark:bg-fuchsia-500/10 dark:text-fuchsia-300 ${puedeGuardar ? "rounded-r-none pr-2" : ""}`}
              >
                {p.nombre}
              </button>
              {puedeGuardar && (
                <button
                  type="button"
                  aria-label={`Quitar la plantilla ${p.nombre}`}
                  onClick={() => borrar(p.id)}
                  className="grid h-8 w-6 place-items-center rounded-r-full border border-l-0 border-fuchsia-300 bg-fuchsia-50 text-fuchsia-600 hover:bg-fuchsia-100 dark:bg-fuchsia-500/10"
                >
                  <X className="size-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>
      <Field label="Informe *">
        <textarea
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setError("");
          }}
          rows={5}
          className={`${INPUT} h-auto py-2 leading-relaxed`}
          placeholder="Hallazgos del estudio"
        />
      </Field>
      {texto.includes("___") && (
        <p className="-mt-1 text-[11px] text-amber-700 dark:text-amber-300">
          Completá los espacios marcados con ___.
        </p>
      )}
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Informa">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Profesional"
          />
        </Field>
        <Field label="Observaciones">
          <input
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className={INPUT}
            placeholder="Opcional"
          />
        </Field>
      </div>
      {puedeGuardar &&
        texto.trim() &&
        (guardandoPlantilla ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={nombrePlantilla}
              onChange={(e) => setNombrePlantilla(e.target.value)}
              className={`${INPUT} min-w-0 flex-1`}
              placeholder="Nombre de la plantilla"
              autoFocus
            />
            <button
              type="button"
              disabled={!nombrePlantilla.trim()}
              onClick={() => {
                guardar(nombrePlantilla, texto.trim());
                setGuardandoPlantilla(false);
                setNombrePlantilla("");
              }}
              className="h-9 rounded-full border border-primary/25 px-3 text-xs font-semibold text-primary hover:bg-primary/[0.06] disabled:opacity-50"
            >
              Guardar plantilla
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setGuardandoPlantilla(true)}
            className="text-[12px] font-semibold text-primary hover:underline"
          >
            + Guardar este texto como plantilla de la clínica
          </button>
        ))}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      <Acciones etiqueta="Guardar informe" onCancel={onCancel} />
    </form>
  );
}

/* ───────────── Compartir el estudio con el paciente ─────────────
   Con un toque: por WhatsApp (con la imagen y lo que se vio, en palabras simples) o visible en
   su Portal del paciente (respeta quién puede enviar al portal). */
export function CompartirEstudio({
  estudio,
  contexto,
  onListo,
  onToast,
}: {
  estudio: EstudioPaciente;
  contexto?: ContextoPaciente | undefined;
  onListo: (cambios: Partial<EstudioPaciente>) => void;
  onToast: (m: string) => void;
}) {
  const { config, publicados = {} } = storePortal.usar();
  const real = useClinicaReal();
  const rol = real?.rol ?? "admin";
  const puedePortal = puedePublicarPortal(config, rol, real?.sesion.usuario.email);
  const pacienteId = contexto?.pacienteId;
  const clave = pacienteId ? clavePublicacion(pacienteId, "estudio", estudio.id) : "";
  const automatico = (config.envio ?? "automatico") === "automatico";
  const enPortal = automatico || (!!clave && !!publicados[clave]);
  const nombre = (contexto?.paciente ?? "").split(" ")[0] || "";
  const urlPublica = estudio.url && /^https:\/\//.test(estudio.url) ? estudio.url : "";
  const [incluirInforme, setIncluirInforme] = useState(Boolean(estudio.diagnostico));

  const texto = [
    `Hola${nombre ? ` ${nombre}` : ""} 👋 Te compartimos tu ${estudio.tipo.toLowerCase()}${estudio.pieza ? ` (pieza ${estudio.pieza})` : ""} del ${formatearFecha(estudio.fecha)}.`,
    incluirInforme && estudio.diagnostico ? `\nLo que vimos: ${estudio.diagnostico}` : "",
    urlPublica ? `\nPodés verlo acá: ${urlPublica}` : "",
    `\nCualquier duda, escribinos. ${contexto?.clinica || ""}`.trimEnd(),
  ]
    .filter(Boolean)
    .join("\n");

  const porWhatsApp = async () => {
    try {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      // En el celular se comparte la imagen misma (si se puede)
      if (
        estudio.url &&
        esImagen(estudio.archivoNombre || estudio.url) &&
        typeof nav.share === "function" &&
        /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
      ) {
        const blob = await (await fetch(estudio.url)).blob();
        const archivo = new File([blob], estudio.archivoNombre || "estudio.jpg", {
          type: blob.type || "image/jpeg",
        });
        if (nav.canShare?.({ files: [archivo] })) {
          await nav.share({ files: [archivo], text: texto });
          onListo({ compartidoEl: hoyISO() });
          return;
        }
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    const numero = numeroWhatsApp(contexto?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`,
      "_blank",
      "noopener,noreferrer",
    );
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
    onListo({ compartidoEl: hoyISO() });
  };

  const alternarPortal = () => {
    if (!clave) return onToast("Abrí la ficha del paciente para enviarlo a su portal.");
    if (!puedePortal) return onToast("Tu usuario no tiene permiso para enviar al portal");
    if (publicados[clave]) {
      setPortal("publicados", (prev) => {
        const c = { ...(prev ?? {}) };
        delete c[clave];
        return c;
      });
      onToast("Quitado del portal del paciente");
    } else {
      setPortal("publicados", (prev) => ({
        ...(prev ?? {}),
        [clave]: { por: real?.sesion.usuario.nombre ?? "Equipo", fecha: new Date().toISOString() },
      }));
      onToast(`Ya lo ve ${nombre || "el paciente"} en su portal`);
    }
  };

  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{estudio.tipo}</span>
        {estudio.pieza ? ` · Pieza ${estudio.pieza}` : ""} · {formatearFecha(estudio.fecha)}
      </p>
      {estudio.diagnostico ? (
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={incluirInforme}
            onChange={(e) => setIncluirInforme(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--color-primary)]"
          />
          <span>Incluir el informe en el mensaje</span>
        </label>
      ) : (
        <p className="text-[12px] text-muted-foreground">
          Todavía no tiene informe: se manda solo el estudio.
        </p>
      )}
      <div className="rounded-xl border border-border bg-background/60 p-3 text-[12px] whitespace-pre-line text-foreground/80 [overflow-wrap:anywhere]">
        {texto}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void porWhatsApp()}
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(16,185,129,0.9)] transition hover:bg-emerald-600"
        >
          <MessageCircle className="size-4" />
          Mandar por WhatsApp
        </button>
        <button
          type="button"
          disabled={automatico}
          onClick={alternarPortal}
          className={`flex h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
            enPortal
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-primary/25 bg-card text-primary hover:bg-primary/[0.06]"
          } disabled:cursor-default`}
        >
          <MonitorSmartphone className="size-4" />
          {automatico
            ? "Ya lo ve en su portal"
            : enPortal
              ? "En su portal · quitar"
              : "Mostrar en su portal"}
        </button>
      </div>
      {!urlPublica && estudio.url && (
        <p className="text-[11px] text-muted-foreground">
          En la computadora se manda el mensaje; desde el celular se comparte también la imagen.
        </p>
      )}
    </div>
  );
}

export function EstudiosSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  // Start: estudios clínicos (cargar, ver y fotografías). Pro en adelante: comparación,
  // mediciones, vínculo con tratamientos y diagnóstico.
  const conDiagnostico = useNivel("estudios").desde("avanzado");
  const [abierto, setAbierto] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  const [informando, setInformando] = useState<EstudioPaciente | null>(null);
  const [compartiendo, setCompartiendo] = useState<EstudioPaciente | null>(null);
  // Llegó el estudio de una orden: se abre «Cargar estudio» con lo que se pidió
  const [llegoDe, setLlegoDe] = useState<OrdenEstudio | null>(null);
  const ordenes = datos.ordenesEstudio ?? [];
  const [tab, setTab] = useState<TabEstudios>("galeria");
  const [visorId, setVisorId] = useState<number | null>(null);

  const lista = [...datos.estudios].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );
  const estudioVisor = datos.estudios.find((s) => s.id === visorId) ?? null;
  const informados = datos.estudios.filter((s) => s.estadoInforme === "Informado").length;
  const activos = datos.diagnosticos.filter((d) => d.estado === "Activo").length;

  const TODAS: { id: TabEstudios; label: string; icon: LucideIcon; avanzado?: boolean }[] = [
    { id: "galeria", label: "Galería", icon: Images },
    { id: "fotografias", label: "Fotografías", icon: Camera },
    { id: "comparar", label: "Comparar", icon: GitCompare, avanzado: true },
    { id: "anotaciones", label: "Mediciones", icon: Ruler, avanzado: true },
    { id: "vinculados", label: "Tratamiento", icon: Link2, avanzado: true },
    { id: "diagnostico", label: "Diagnóstico", icon: Activity, avanzado: true },
  ];
  const TABS = TODAS.filter((t) => conDiagnostico || !t.avanzado);
  const tabVisible = TABS.some((t) => t.id === tab) ? tab : "galeria";

  return (
    <div className="space-y-3">
      <Encabezado
        icon={Images}
        titulo={conDiagnostico ? "Estudios y diagnóstico por imagen" : "Estudios clínicos"}
        descripcion={
          conDiagnostico
            ? "Radiografías, tomografías y fotografías clínicas con comparación, mediciones y diagnóstico."
            : "Radiografías, tomografías y fotografías clínicas del paciente, ordenadas por fecha."
        }
        etiquetaBoton="Cargar estudio"
        onAgregar={() => {
          setLlegoDe(null);
          setAbierto(true);
        }}
      />

      <CargaRapidaEstudios
        ordenes={ordenes}
        onToast={onToast}
        onGuardar={(nuevos, recibidas) => {
          const base = Date.now();
          const conId = nuevos.map((e, i) => ({ ...e, id: base + i }));
          cambiar("estudios", (prev) => [...prev, ...conId]);
          if (recibidas.length) {
            cambiar("ordenesEstudio", (prev) =>
              (prev ?? []).map((o) =>
                recibidas.includes(o.id)
                  ? {
                      ...o,
                      estado: "Recibido" as const,
                      recibidoEl: hoyISO(),
                      estudioId: conId.find((e) => e.ordenId === o.id)?.id ?? base,
                    }
                  : o,
              ),
            );
          }
          setTab("galeria");
        }}
      />

      <OrdenesEstudioCard
        ordenes={ordenes}
        contexto={contexto}
        onPedir={() => setPidiendo(true)}
        onLlego={(o) => {
          setLlegoDe(o);
          setAbierto(true);
        }}
        onCancelar={(o) => {
          cambiar("ordenesEstudio", (prev) =>
            (prev ?? []).map((x) => (x.id === o.id ? { ...x, estado: "Cancelada" as const } : x)),
          );
          onToast(`${o.numero}: orden cancelada`);
        }}
        onToast={onToast}
      />

      <div
        className={`grid grid-cols-2 gap-2.5 ${conDiagnostico ? "@2xl:grid-cols-3 @4xl:grid-cols-5" : "@2xl:grid-cols-3"}`}
      >
        <ResumenCuenta etiqueta="Estudios" valor={String(datos.estudios.length)} icon={Images} />
        <ResumenCuenta
          etiqueta="Informados"
          valor={String(informados)}
          icon={Check}
          tono="text-emerald-600"
        />
        <ResumenCuenta
          etiqueta="Sin informar"
          valor={String(datos.estudios.length - informados)}
          icon={Clock3}
          tono={datos.estudios.length - informados > 0 ? "text-amber-600" : ""}
        />
        {conDiagnostico && (
          <>
            <ResumenCuenta
              etiqueta="Mediciones"
              valor={String(datos.anotaciones.length)}
              icon={Ruler}
            />
            <ResumenCuenta
              etiqueta="Diagnósticos activos"
              valor={String(activos)}
              icon={Activity}
              tono="text-primary"
            />
          </>
        )}
      </div>

      <div className="rounded-2xl border border-primary/10 bg-card/90 p-1 shadow-[inset_0_1px_3px_rgba(76,29,149,0.08),0_10px_26px_-22px_rgba(76,29,149,0.6)]">
        <div className={`grid grid-cols-2 gap-1 ${conDiagnostico ? "md:grid-cols-6" : ""}`}>
          {TABS.map((t) => {
            const activa = tabVisible === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-2 py-1 text-[12px] font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                  activa
                    ? "bg-gradient-to-r from-primary via-violet-500 to-fuchsia-500 text-white shadow-[0_10px_22px_-12px_rgba(124,58,237,0.95)]"
                    : "text-muted-foreground hover:bg-primary/[0.06] hover:text-foreground"
                }`}
              >
                <t.icon className="size-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {tabVisible === "galeria" && (
        <GaleriaTab
          estudios={lista}
          onVer={setVisorId}
          onInformar={setInformando}
          onCompartir={setCompartiendo}
          onBorrar={(s) => {
            // TODO backend: DELETE /pacientes/:id/estudios/:estudioId
            if (s.url) URL.revokeObjectURL(s.url);
            cambiar("estudios", (prev) => prev.filter((x) => x.id !== s.id));
            cambiar("anotaciones", (prev) => prev.filter((a) => a.estudioId !== s.id));
            onToast("Estudio eliminado");
          }}
        />
      )}
      {tabVisible === "fotografias" && (
        <FotografiasSec datos={datos} cambiar={cambiar} onToast={onToast} contexto={contexto} />
      )}
      {tabVisible === "comparar" && <CompararTab estudios={datos.estudios} />}
      {tabVisible === "anotaciones" && (
        <AnotacionesTab datos={datos} cambiar={cambiar} onToast={onToast} onVer={setVisorId} />
      )}
      {tabVisible === "vinculados" && (
        <VinculadosTab datos={datos} cambiar={cambiar} onToast={onToast} />
      )}
      {tabVisible === "diagnostico" && (
        <DiagnosticoTab datos={datos} cambiar={cambiar} onToast={onToast} />
      )}

      {estudioVisor && (
        <VisorEstudio
          estudio={estudioVisor}
          anotaciones={datos.anotaciones.filter((a) => a.estudioId === estudioVisor.id)}
          onClose={() => setVisorId(null)}
        />
      )}

      {abierto && (
        <Modal
          title={llegoDe ? `Cargar el estudio de la orden ${llegoDe.numero}` : "Cargar estudio"}
          onClose={() => setAbierto(false)}
        >
          <EstudioForm
            key={llegoDe?.id ?? "nuevo"}
            inicial={llegoDe}
            tratamientos={datos.tratamientos}
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/estudios
              const id = Date.now();
              cambiar("estudios", (prev) => [...prev, { ...nuevo, id }]);
              if (llegoDe) {
                // La orden queda «Recibida» (deja de avisar)
                cambiar("ordenesEstudio", (prev) =>
                  (prev ?? []).map((x) =>
                    x.id === llegoDe.id
                      ? { ...x, estado: "Recibido" as const, recibidoEl: hoyISO(), estudioId: id }
                      : x,
                  ),
                );
              }
              setAbierto(false);
              setLlegoDe(null);
              setTab("galeria");
              onToast(
                llegoDe
                  ? `Estudio cargado: la orden ${llegoDe.numero} quedó recibida`
                  : "Estudio cargado",
              );
            }}
          />
        </Modal>
      )}

      {compartiendo && (
        <Modal title="Compartir con el paciente" onClose={() => setCompartiendo(null)}>
          <CompartirEstudio
            key={compartiendo.id}
            estudio={compartiendo}
            contexto={contexto}
            onToast={onToast}
            onListo={(cambios) =>
              cambiar("estudios", (prev) =>
                prev.map((x) => (x.id === compartiendo.id ? { ...x, ...cambios } : x)),
              )
            }
          />
        </Modal>
      )}

      {informando && (
        <Modal title="Informar estudio" onClose={() => setInformando(null)}>
          <InformeEstudioForm
            key={informando.id}
            estudio={informando}
            onCancel={() => setInformando(null)}
            onSubmit={(cambios) => {
              cambiar("estudios", (prev) =>
                prev.map((x) => (x.id === informando.id ? { ...x, ...cambios } : x)),
              );
              setInformando(null);
              onToast("Estudio informado");
            }}
          />
        </Modal>
      )}

      {pidiendo && (
        <Modal title="Pedir estudio" onClose={() => setPidiendo(false)}>
          <OrdenEstudioForm
            onCancel={() => setPidiendo(false)}
            onSubmit={(o) => {
              const siguiente =
                ordenes.reduce(
                  (max, x) => Math.max(max, Number(x.numero.replace(/\D/g, "")) || 0),
                  0,
                ) + 1;
              const numero = `OE-${String(siguiente).padStart(4, "0")}`;
              cambiar("ordenesEstudio", (prev) => [
                ...(prev ?? []),
                { ...o, id: Date.now(), numero, estado: "Pendiente" as const },
              ]);
              setPidiendo(false);
              onToast(`Orden ${numero} creada: mandala por WhatsApp o descargá el PDF`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
