import { CODIGO_PAIS, numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { crearEnlaceBaja } from "@/lib/clinica/enlace-estudio";
import { formatoDocumento, normalizarDocumento, reglaDocumento, useTerminologia, validarDocumento } from "@/lib/cloud-esther/terminologia";
import { usePaisClinica, usePaisConfirmado } from "@/lib/cloud-esther/coberturas";
import { claveTenant } from "@/lib/cloud-esther/tenant-store";
import { capitalizarNombre, normalizarBusqueda } from "@/lib/utils";
import { SUCURSALES, storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  Clock3,
  Bell,
  UserPlus,
  FolderOpen,
  Pencil,
  Trash2,
  X,
  ImagePlus,
  Users,
  History,
  Stethoscope,
  Activity,
  FileText,
  ReceiptText,
  CalendarDays,
  Wallet,
  HeartPulse,
  Mail,
  Hash,
  ShieldCheck,
  Phone,
  Pill,
  FlaskConical,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppShell } from "@/components/cloud-esther/AppShell";
import { CloudEstherProvider, useCloudEsther } from "@/lib/cloud-esther/data";
import { leerSesionActual } from "@/lib/cloud-esther/auth-store";
import { registrarEventoAuditoria } from "@/lib/cloud-esther/auditoria-store";
import {
  dentroDelLimite,
  topeDe,
  leerConfigPlanes,
  MENSAJE_LIMITE,
} from "@/lib/cloud-esther/planes-config";
import {
  SeccionPaciente,
  useRegistrosPacientes,
} from "@/components/cloud-esther/PacienteSecciones";
import type {
  Cambiar,
  Registros,
} from "@/components/cloud-esther/PacienteSecciones";
import { OdontogramaGate } from "@/components/cloud-esther/OdontogramaGate";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { fotoPaciente } from "@/lib/clinica/subir-imagen";
import { UsoDelPlan } from "@/components/clinica/pedir-capacidad";
import { useNombresCobertura } from "@/lib/cloud-esther/coberturas";
import { ImportarPacientes } from "@/components/cloud-esther/pacientes/ImportarPacientes";
import { VolverALlamar } from "@/components/cloud-esther/pacientes/VolverALlamar";
import { EtiquetasPaciente } from "@/components/cloud-esther/pacientes/EtiquetasPaciente";
import { UnirDuplicados } from "@/components/cloud-esther/pacientes/UnirDuplicados";
import { puedeVerSeccionPaciente } from "@/lib/clinica/permisos";
import { NavCarpeta, ResumenPaciente } from "@/components/cloud-esther/pacientes/ResumenPaciente";
import { contarPacientesActivos, useEtiquetas, usePacientes } from "@/lib/cloud-esther/pacientes";
import type {
  Paciente,
  EstadoPaciente,
} from "@/lib/cloud-esther/pacientes";
import { Seleccion } from "@/components/ui/seleccion";
import { CLAVE_ABRIR_PACIENTE, tomarPedidoAbrir } from "@/lib/clinica/chat";

// "demo_" (con guion bajo) hace que esta ruta NO quede anidada dentro de demo.tsx
export const Route = createFileRoute("/demo_/pacientes")({
  head: () => ({
    meta: [{ title: "Pacientes | Cloud Esther" }],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  component: PacientesPage,
});

/* ───────────── Tipos ───────────── */

type DatosPaciente = Omit<Paciente, "id">;

type ModalActivo =
  | { tipo: "form"; paciente?: Paciente }
  | { tipo: "eliminar"; paciente: Paciente }
  | null;

type Seccion =
  | "resumen"
  | "historia"
  | "tratamientos"
  | "odontograma"
  | "documentos"
  | "recetas"
  | "estudios"
  | "laboratorio"
  | "presupuestos"
  | "turnos"
  | "cuenta"
  | "profesionales";

const SECCIONES: {
  id: Seccion;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "resumen", label: "Resumen", icon: Users },
  { id: "historia", label: "Historia clínica", icon: History },
  { id: "tratamientos", label: "Tratamientos", icon: Stethoscope },
  { id: "odontograma", label: "Odontograma", icon: Activity },
  { id: "documentos", label: "Documentos", icon: FolderOpen },
  { id: "recetas", label: "Receta digital", icon: Pill },
  { id: "estudios", label: "Estudios", icon: FileText },
  { id: "laboratorio", label: "Laboratorio", icon: FlaskConical },
  { id: "presupuestos", label: "Presupuestos", icon: ReceiptText },
  { id: "turnos", label: "Turnos", icon: CalendarDays },
  { id: "cuenta", label: "Cuenta corriente", icon: Wallet },
  { id: "profesionales", label: "Profesionales", icon: HeartPulse },
];

/* ───────────── Datos ───────────── */

// TODO backend: las sucursales y obras sociales las completa la API.
const OBRAS_SOCIALES = [
  "No aplica / particular",
  "OSDE",
  "Swiss Medical",
  "Galeno",
  "Medicus",
  "OMINT",
  "Sancor Salud",
  "PAMI",
  "IOMA",
];

const GENEROS = [
  "Femenino",
  "Masculino",
  "No binario",
  "Prefiere no decir",
];

const ESTADOS: EstadoPaciente[] = ["Activo", "Inactivo", "Archivado"];

/* ───────────── Utilidades ───────────── */

/* El documento se muestra según el país de la clínica (DNI, CI, RUT, CURP…) */
let paisDocs = "";
function formatearDocumento(doc: string) {
  return formatoDocumento(doc, paisDocs);
}

function etiquetaObraSocial(o: string) {
  return o.startsWith("No aplica") ? "Particular" : o;
}

function normalizarNombre(valor: string) {
  // Misma regla en toda la app: primera letra de cada palabra en mayúscula.
  return capitalizarNombre(valor);
}

function nombreCompleto(
  p: Pick<Paciente, "nombre" | "apellido">,
) {
  return `${normalizarNombre(p.nombre)} ${normalizarNombre(
    p.apellido,
  )}`.trim();
}

function iniciales(
  p: Pick<Paciente, "nombre" | "apellido">,
) {
  const nombre = normalizarNombre(p.nombre);
  const apellido = normalizarNombre(p.apellido);

  return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
}

function csvCelda(v: string) {
  return `"${v.replace(/"/g, '""')}"`;
}

function hoyISO() {
  const d = new Date();

  return `${d.getFullYear()}-${String(
    d.getMonth() + 1,
  ).padStart(2, "0")}-${String(d.getDate()).padStart(
    2,
    "0",
  )}`;
}

function fechaCorta(iso: string) {
  return iso ? iso.split("-").reverse().join("/") : "";
}

function edadDesde(iso: string) {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  const hoy = new Date();

  let edad = hoy.getFullYear() - a;

  if (
    hoy.getMonth() + 1 < m ||
    (hoy.getMonth() + 1 === m && hoy.getDate() < d)
  ) {
    edad--;
  }

  return edad;
}

function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const show = (msg: string) => {
    setMessage(msg);

    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = window.setTimeout(
      () => setMessage(null),
      2400,
    );
  };

  return { message, show };
}

/* ───────────── Estilos ───────────── */

const CARD =
  "rounded-[24px] border border-primary/10 bg-white/90 shadow-[0_10px_30px_-24px_rgba(124,58,237,0.45)] backdrop-blur-sm";

/* Cards clínicas: mismo ADN violeta, pero con más profundidad y jerarquía visual. */
const DATO_CARD =
  "relative overflow-hidden rounded-2xl border border-primary/15 bg-gradient-to-br from-white via-white to-primary/[0.045] p-4 shadow-[0_10px_28px_-22px_rgba(124,58,237,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_16px_32px_-22px_rgba(124,58,237,0.5)]";

/* Datos compactos del listado. */
const MINI_DATO_CARD =
  "rounded-xl border border-primary/12 bg-gradient-to-br from-white to-primary/[0.035] px-3 py-2.5 shadow-[0_6px_18px_-16px_rgba(124,58,237,0.4)] transition-all duration-200 hover:border-primary/25 hover:bg-primary/[0.045]";

const INPUT =
  "h-10 w-full rounded-xl border border-primary/10 bg-white/80 px-3.5 text-sm outline-none shadow-[0_4px_16px_-14px_rgba(124,58,237,0.35)] transition-all placeholder:text-muted-foreground focus:border-primary/45 focus:bg-white dark:focus:bg-card focus:ring-4 focus:ring-primary/10";

const TEXTAREA =
  "min-h-20 w-full resize-y rounded-xl border border-primary/10 bg-white/80 px-3.5 py-2.5 text-sm outline-none shadow-[0_4px_16px_-14px_rgba(124,58,237,0.35)] transition-all placeholder:text-muted-foreground focus:border-primary/45 focus:bg-white dark:focus:bg-card focus:ring-4 focus:ring-primary/10";

const BTN_PRIMARIO =
  "btn-ce focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

const BTN_SECUNDARIO =
  "btn-ce-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

const BTN_ICONO =
  "grid size-9 place-items-center rounded-xl border border-primary/12 bg-white/90 text-muted-foreground shadow-[0_5px_16px_-14px_rgba(124,58,237,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/10 hover:text-primary hover:shadow-[0_9px_20px_-14px_rgba(124,58,237,0.55)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";

const BTN_ICONO_PELIGRO =
  "grid size-9 place-items-center rounded-xl border border-primary/12 bg-white/90 text-muted-foreground shadow-[0_5px_16px_-14px_rgba(124,58,237,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-destructive/15";

/* ───────────── Fondo de pacientes ───────────── */

function FondoPacientes() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_5%,rgba(124,58,237,0.17),transparent_28%),radial-gradient(circle_at_92%_12%,rgba(167,139,250,0.15),transparent_27%),radial-gradient(circle_at_78%_88%,rgba(196,181,253,0.14),transparent_30%),radial-gradient(circle_at_28%_58%,rgba(221,214,254,0.10),transparent_32%),linear-gradient(135deg,#f8f6ff_0%,#f3effd_48%,#faf8ff_100%)]" />

      <div className="absolute left-[-180px] top-[-180px] size-[520px] rounded-full bg-violet-500/[0.055] blur-3xl" />
      <div className="absolute right-[-170px] top-[120px] size-[460px] rounded-full bg-purple-400/[0.065] blur-3xl" />
      <div className="absolute bottom-[-220px] left-[32%] size-[560px] rounded-full bg-fuchsia-300/[0.045] blur-3xl" />

      <div
        className="absolute inset-0 opacity-[0.28]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(124,58,237,0.16) 0.7px, transparent 0.7px)",
          backgroundSize: "24px 24px",
          maskImage:
            "linear-gradient(to bottom, black, transparent 78%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, black, transparent 78%)",
        }}
      />

      <div className="absolute left-[8%] top-[15%] size-20 rounded-[26px] border border-primary/[0.07] bg-white/[0.22] rotate-12 blur-[0.2px]" />
      <div className="absolute right-[9%] top-[48%] size-28 rounded-full border border-primary/[0.06] bg-white/[0.18]" />
    </div>
  );
}

/* ───────────── Modal y campos ───────────── */

function Modal({
  title,
  size = "lg",
  onClose,
  children,
}: {
  title: string;
  size?: "sm" | "lg";
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl ${
          size === "sm" ? "max-w-sm" : "max-w-xl"
        }`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              Cloud Esther
            </p>

            <h2 className="mt-1 text-lg font-semibold tracking-tight">
              {title}
            </h2>
          </div>

          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold">
        {label}
      </span>

      {children}

      {error ? (
        <span className="mt-1 block text-xs text-destructive">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function SelectField({
  value,
  onChange,
  options,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className="relative">
      <Seleccion
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} appearance-none pr-9 ${
          value === "" && className === "muted"
            ? "text-muted-foreground"
            : ""
        }`}
      >
        {placeholder && (
          <option value="">{placeholder}</option>
        )}

        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Seleccion>

      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

/* ───────────── Formulario de paciente ───────────── */

function PacienteForm({
  inicial,
  documentosExistentes,
  onSubmit,
  onCancel,
}: {
  inicial?: Paciente | undefined;
  documentosExistentes: string[];
  onSubmit: (d: DatosPaciente) => void;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const paisForm = usePaisClinica();
  const paisConfirmado = usePaisConfirmado();
  const terminosForm = useTerminologia();
  const reglaDoc = reglaDocumento(paisForm);

  const [foto, setFoto] = useState<string | null>(
    inicial?.foto ?? null,
  );

  const [nombre, setNombre] = useState(
    inicial?.nombre ?? "",
  );

  const [apellido, setApellido] = useState(
    inicial?.apellido ?? "",
  );

  const [documento, setDocumento] = useState(
    inicial
      ? formatearDocumento(inicial.documento)
      : "",
  );

  const [errorDocumento, setErrorDocumento] =
    useState("");

  const [fechaNacimiento, setFechaNacimiento] =
    useState(inicial?.fechaNacimiento ?? "");

  const [tutor, setTutor] = useState(
    inicial?.tutor ?? "",
  );

  const [tutorTelefono, setTutorTelefono] =
    useState(inicial?.tutorTelefono ?? "");
  const [canalPreferido, setCanalPreferido] = useState<Paciente["canalPreferido"]>(inicial?.canalPreferido);
  const [aceptaRecordatorios, setAceptaRecordatorios] = useState(inicial?.aceptaRecordatorios !== false);
  const [aceptaPromociones, setAceptaPromociones] = useState(inicial?.aceptaPromociones !== false);

  // Edad calculada de la fecha de nacimiento: si es menor de 18, mostramos el responsable/tutor.
  const edadAnios = (() => {
    if (!fechaNacimiento) return null;
    const n = new Date(fechaNacimiento);
    if (Number.isNaN(n.getTime())) return null;
    const hoy = new Date();
    let e = hoy.getFullYear() - n.getFullYear();
    const m = hoy.getMonth() - n.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) e--;
    return e;
  })();
  const esMenor = edadAnios !== null && edadAnios < 18;

  const [genero, setGenero] = useState(
    inicial?.genero ?? "",
  );

  const [email, setEmail] = useState(
    inicial?.email ?? "",
  );

  const [telefono, setTelefono] = useState(
    inicial?.telefono ?? "",
  );

  const [sucursal, setSucursal] = useState(
    inicial?.sucursal ?? "",
  );

  const [estado, setEstado] =
    useState<EstadoPaciente>(
      inicial?.estado ?? "Activo",
    );

  const [obraSocial, setObraSocial] =
    useState(
      (inicial?.obraSocial ??
        OBRAS_SOCIALES[0])!,
    );

  const [afiliado, setAfiliado] = useState(
    inicial?.afiliado ?? "",
  );

  const [direccion, setDireccion] = useState(
    inicial?.direccion ?? "",
  );

  const [nota, setNota] = useState(
    inicial?.nota ?? "",
  );

  // Las coberturas del catálogo de la clínica (Facturación → Coberturas y nomenclador)
  const catalogoObras = useNombresCobertura(OBRAS_SOCIALES);
  const opcionesObraSocial =
    inicial &&
    !catalogoObras.includes(
      inicial.obraSocial,
    )
      ? [
          ...catalogoObras,
          inicial.obraSocial,
        ]
      : catalogoObras;

  // La foto se achica y, en la clínica real, se sube a Cloudinary (en el listado queda solo la dirección)
  const realFoto = useClinicaReal();
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const elegirFoto = async (
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setSubiendoFoto(true);
    try {
      const url = await fotoPaciente(archivo, realFoto?.slug ?? null);
      if (url) setFoto(url);
      else alert("No se pudo subir la foto. Probá de nuevo en un momento.");
    } finally {
      setSubiendoFoto(false);
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();

    // Según el país de la clínica: DNI, CI, RUT con K, cédula, CURP, DNI/NIE con letra…
    const soloDigitos = normalizarDocumento(documento);
    const errorDoc = validarDocumento(documento, paisForm, paisConfirmado);
    if (errorDoc) {
      setErrorDocumento(errorDoc);
      return;
    }

    if (
      documentosExistentes.includes(
        soloDigitos,
      )
    ) {
      setErrorDocumento(
        "Ya existe un paciente con ese documento.",
      );

      return;
    }

    const nombreNormalizado =
      normalizarNombre(nombre);

    const apellidoNormalizado =
      normalizarNombre(apellido);

    onSubmit({
      nombre: nombreNormalizado,
      apellido: apellidoNormalizado,
      documento: soloDigitos,
      fechaNacimiento,
      tutor: tutor.trim(),
      tutorTelefono: tutorTelefono.trim(),
      genero,
      email: email.trim(),
      telefono: telefono.trim(),
      sucursal,
      obraSocial,
      afiliado: afiliado.trim(),
      direccion: direccion.trim(),
      nota: nota.trim(),
      estado,
      foto,
      ...(canalPreferido ? { canalPreferido } : {}),
      aceptaRecordatorios,
      aceptaPromociones,
    });
  };

  return (
    <form
      onSubmit={enviar}
      className="space-y-4"
    >
      {/* Foto */}

      <div className="rounded-2xl border border-primary/15 bg-primary/[0.045] p-3.5">
        <div className="flex items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary/20 bg-primary/10">
            {foto ? (
              <img
                src={foto}
                alt="Foto del paciente"
                className="size-full object-cover"
              />
            ) : (
              <ImagePlus className="size-6 text-primary" />
            )}
          </div>

          <div>
            <p className="text-sm font-semibold leading-tight">
              Foto del paciente
            </p>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Podés agregarla ahora o más adelante.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void elegirFoto(e)}
              className="hidden"
            />

            <button
              type="button"
              onClick={() =>
                fileRef.current?.click()
              }
              className="mt-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold shadow-sm transition-colors hover:bg-muted"
            >
              {subiendoFoto
                ? "Subiendo foto…"
                : foto
                  ? "Cambiar foto"
                  : "Seleccionar foto"}
            </button>
          </div>
        </div>
      </div>

      <h3 className="pt-1 text-sm font-semibold">
        Datos personales
      </h3>

      <div className="grid grid-cols-1 items-start gap-x-3 gap-y-3 sm:grid-cols-2">
        <Field label="Nombre *">
          <input
            autoFocus
            required
            value={nombre}
            onChange={(e) =>
              setNombre(e.target.value)
            }
            onBlur={() =>
              setNombre(
                normalizarNombre(nombre),
              )
            }
            className={INPUT}
            placeholder="Mauro"
          />
        </Field>

        <Field label="Apellido *">
          <input
            required
            value={apellido}
            onChange={(e) =>
              setApellido(e.target.value)
            }
            onBlur={() =>
              setApellido(
                normalizarNombre(apellido),
              )
            }
            className={INPUT}
            placeholder="Pinto"
          />
        </Field>

        <Field
          label={`${terminosForm.doc === "Documento" ? "Documento" : terminosForm.doc} *`}
          hint={`${reglaDoc.texto}. Debe ser único para el paciente.`}
          error={errorDocumento}
        >
          <input
            required
            inputMode={reglaDoc.numerico ? "numeric" : "text"}
            autoCapitalize="characters"
            value={documento}
            onChange={(e) => {
              setDocumento(e.target.value);
              setErrorDocumento("");
            }}
            className={INPUT}
            placeholder={reglaDoc.ejemplo}
          />
        </Field>

        <Field label="Fecha de nacimiento">
          <input
            type="date"
            value={fechaNacimiento}
            onChange={(e) =>
              setFechaNacimiento(
                e.target.value,
              )
            }
            className={INPUT}
          />
        </Field>

        {/* Responsable / tutor: aparece solo cuando el paciente es menor (o ya tiene datos). */}
        {(esMenor || tutor || tutorTelefono) && (
          <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-3 sm:col-span-2">
            <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-primary">
              <ShieldCheck className="size-3.5" />
              Responsable / tutor
              {esMenor && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold">
                  Paciente menor
                  {edadAnios !== null ? ` · ${edadAnios} año${edadAnios === 1 ? "" : "s"}` : ""}
                </span>
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Datos del adulto a cargo (madre, padre o tutor). Aparece automáticamente cuando el
              paciente es menor de edad.
            </p>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Nombre del responsable">
                <input
                  value={tutor}
                  onChange={(e) => setTutor(e.target.value)}
                  className={INPUT}
                  placeholder="Nombre y apellido"
                />
              </Field>
              <Field label="Teléfono del responsable">
                <input
                  type="tel"
                  value={tutorTelefono}
                  onChange={(e) => setTutorTelefono(e.target.value)}
                  className={INPUT}
                  placeholder={`+${CODIGO_PAIS[paisForm] ?? "54"} …`}
                />
              </Field>
            </div>
          </div>
        )}

        <Field label="Sexo / género">
          <SelectField
            className="muted"
            value={genero}
            onChange={setGenero}
            options={GENEROS}
            placeholder="Seleccionar"
          />
        </Field>

        <Field label="Correo electrónico *">
          <input
            required
            type="email"
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
            className={INPUT}
            placeholder="mauro.pinto@email.com"
          />
        </Field>

        <Field label="Teléfono">
          <input
            type="tel"
            value={telefono}
            onChange={(e) =>
              setTelefono(e.target.value)
            }
            className={INPUT}
            placeholder={`+${CODIGO_PAIS[paisForm] ?? "54"} …`}
          />
        </Field>

        <Field label="Sucursal">
          <SelectField
            value={sucursal}
            onChange={setSucursal}
            options={SUCURSALES}
            placeholder="Seleccionar"
          />
        </Field>

        {inicial && (
          <Field label="Estado del paciente">
            <SelectField
              value={estado}
              onChange={(v) =>
                setEstado(
                  v as EstadoPaciente,
                )
              }
              options={ESTADOS}
            />
          </Field>
        )}
      </div>

      <h3 className="pt-1 text-sm font-semibold">
        Obra social / cobertura
      </h3>

      <div className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2">
        <Field label="Obra social">
          <SelectField
            value={obraSocial}
            onChange={setObraSocial}
            options={opcionesObraSocial}
          />
        </Field>

        <Field label="Número de afiliado">
          <input
            value={afiliado}
            onChange={(e) =>
              setAfiliado(e.target.value)
            }
            className={INPUT}
            placeholder="OS-45892177"
          />
        </Field>
      </div>

      <h3 className="pt-1 text-sm font-semibold">
        Información de contacto
      </h3>

      <div className="space-y-3">
        <Field label="Dirección">
          <input
            value={direccion}
            onChange={(e) =>
              setDireccion(e.target.value)
            }
            className={INPUT}
            placeholder="Av. Corrientes 1234, Buenos Aires"
          />
        </Field>

        <div className="rounded-2xl border border-primary/10 bg-primary/[0.03] p-3">
          <p className="text-[12.5px] font-semibold text-foreground/80">Mensajes que acepta recibir</p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Canal preferido">
            {(["WhatsApp", "SMS", "Correo"] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={canalPreferido === c}
                onClick={() => setCanalPreferido(canalPreferido === c ? undefined : c)}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${canalPreferido === c ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground ring-1 ring-primary/10"}`}
              >
                Prefiere {c}
              </button>
            ))}
          </div>
          <label className="mt-2.5 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={aceptaRecordatorios} onChange={(e) => setAceptaRecordatorios(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
            Recordatorios de turnos, estudios y encuestas
          </label>
          <label className="mt-1.5 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={aceptaPromociones} onChange={(e) => setAceptaPromociones(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
            Promociones, campañas y novedades
          </label>
          {inicial && (
            <button
              type="button"
              onClick={() => {
                const numero = numeroWhatsApp(inicial.telefono);
                const ventana = window.open("", "_blank");
                void crearEnlaceBaja(inicial.id).then((enlace) => {
                  const texto = enlace
                    ? `Hola ${inicial.nombre} 👋 Desde este enlace podés elegir qué mensajes querés recibir de nosotros (recordatorios y promociones):\n${enlace}`
                    : `Hola ${inicial.nombre} 👋 Contanos si querés seguir recibiendo nuestros recordatorios y promociones.`;
                  const url = `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`;
                  if (ventana && !ventana.closed) {
                    ventana.opener = null;
                    ventana.location.href = url;
                  } else window.open(url, "_blank", "noopener,noreferrer");
                });
              }}
              className="mt-2 text-xs font-semibold text-primary underline-offset-2 hover:underline"
            >
              Mandarle el enlace para que elija él
            </button>
          )}
          {inicial?.preferenciasEl && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              El paciente las eligió con su enlace el {inicial.preferenciasEl.slice(0, 10).split("-").reverse().join("/")}.
            </p>
          )}
        </div>

        <Field label="Nota de interés">
          <textarea
            rows={2}
            value={nota}
            onChange={(e) =>
              setNota(e.target.value)
            }
            className={TEXTAREA}
            placeholder="Información importante sobre el paciente…"
          />
        </Field>
      </div>

      <div className="flex justify-end gap-3 border-t border-border/70 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className={BTN_SECUNDARIO}
        >
          Cancelar
        </button>

        <button
          type="submit"
          className={BTN_PRIMARIO}
        >
          {inicial
            ? "Guardar cambios"
            : "Crear paciente"}
        </button>
      </div>
    </form>
  );
}

/* ───────────── Piezas de la página ───────────── */

function Avatar({
  paciente,
  className,
}: {
  paciente: Paciente;
  className: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary/10 font-bold text-primary ring-1 ring-primary/15 ${className}`}
    >
      {paciente.foto ? (
        <img
          src={paciente.foto}
          alt={nombreCompleto(paciente)}
          className="size-full object-cover"
        />
      ) : (
        iniciales(paciente)
      )}
    </span>
  );
}

/* Alerta médica en la lista: alergias, enfermedades y medicación, sin entrar a la ficha */
function AlertaMedica({ a }: { a?: { alergias?: string[]; enfermedades?: string[]; medicacion?: string } }) {
  const alergias = (a?.alergias ?? []).filter(Boolean);
  const enfermedades = (a?.enfermedades ?? []).filter(Boolean);
  const medicacion = (a?.medicacion ?? "").trim();
  const items = [
    ...alergias.map((x) => `Alergia a ${x}`),
    ...enfermedades,
    ...(medicacion ? [`Medicación: ${medicacion}`] : []),
  ];
  const [ver, setVer] = useState(false);
  if (!items.length) return null;
  const principal = items[0]!;
  // Tocándola se ven todas (en el celular no hay "pasar el mouse")
  return (
    <button
      type="button"
      onClick={() => setVer((v) => !v)}
      title={items.join(" · ")}
      aria-label={`Alerta médica: ${items.join(", ")}`}
      aria-expanded={ver}
      className={`inline-flex items-center gap-1 rounded-2xl border border-rose-300 bg-rose-50 px-2 py-0.5 text-left text-[11px] font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 ${ver ? "max-w-full" : "max-w-[14rem]"}`}
    >
      <AlertTriangle className="size-3 shrink-0" />
      <span className={ver ? "" : "truncate"}>{ver ? items.join(" · ") : principal}</span>
      {!ver && items.length > 1 && <span className="shrink-0 opacity-80">+{items.length - 1}</span>}
    </button>
  );
}

function BadgeEstado({
  estado,
  largo = false,
}: {
  estado: EstadoPaciente;
  largo?: boolean;
}) {
  const activo = estado === "Activo";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        activo
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15"
          : "bg-muted text-muted-foreground"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${
          activo
            ? "bg-emerald-500"
            : "bg-muted-foreground/50"
        }`}
      />

      {largo
        ? `Paciente ${estado.toLowerCase()}`
        : estado}
    </span>
  );
}

function BadgeOutline({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <span className="inline-flex rounded-full border border-primary/20 bg-primary/[0.04] px-2.5 py-1 text-[11px] font-semibold text-foreground/75">
      {children}
    </span>
  );
}

function IconoCirculo({
  icon: Icon,
}: {
  icon: LucideIcon;
}) {
  return (
    <div className="pointer-events-none absolute right-3 top-3 grid size-8 place-items-center rounded-xl border border-primary/10 bg-primary/[0.075] text-primary shadow-sm">
      <Icon className="size-4" />
    </div>
  );
}

function Dato({
  label,
  value,
  icon,
  cortar = false,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  cortar?: boolean;
}) {
  return (
    <div className={DATO_CARD}>
      <IconoCirculo icon={icon} />

      <p className="relative pr-10 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>

      <p
        className={`relative mt-1.5 text-sm font-semibold text-foreground/85 ${
          cortar ? "truncate" : ""
        }`}
        title={cortar ? value : undefined}
      >
        {value || "—"}
      </p>
    </div>
  );
}

/* Chip compacto para la fila del listado (Teléfono / Obra social / Sucursal) */
function DatoMini({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className={MINI_DATO_CARD}>
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-primary/60">
        {label}
      </p>

      <p className="mt-0.5 truncate text-sm font-medium text-foreground/85">
        {value || "—"}
      </p>
    </div>
  );
}

/* KPI cards principales: ADN Cloud Esther + referencia visual solicitada. */
type StatTone = "primary" | "emerald" | "violet" | "danger";

const STAT_TONES: Record<
  StatTone,
  {
    label: string;
    value: string;
    icon: string;
    circle: string;
    trend: string;
    grad: string;
  }
> = {
  primary: {
    label: "text-primary/75",
    value: "text-primary",
    icon: "text-primary",
    circle: "bg-primary/[0.075]",
    trend: "text-primary",
    grad: "from-primary to-fuchsia-500",
  },
  emerald: {
    label: "text-emerald-600/85",
    value: "text-emerald-600",
    icon: "text-emerald-600",
    circle: "bg-emerald-400/[0.075]",
    trend: "text-emerald-600",
    grad: "from-emerald-400 to-teal-600",
  },
  violet: {
    label: "text-violet-600/80",
    value: "text-foreground",
    icon: "text-violet-600",
    circle: "bg-violet-400/[0.075]",
    trend: "text-emerald-600",
    grad: "from-violet-400 to-indigo-600",
  },
  danger: {
    label: "text-violet-600/80",
    value: "text-red-500",
    icon: "text-slate-500",
    circle: "bg-violet-400/[0.075]",
    trend: "text-red-500",
    grad: "from-rose-400 to-pink-600",
  },
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  trend,
  detail,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone: StatTone;
  trend: string;
  detail: string;
}) {
  const t = STAT_TONES[tone];

  return (
    <div className="group relative min-h-[118px] overflow-hidden rounded-[22px] border border-primary/25 bg-gradient-to-br from-white via-white to-primary/[0.065] p-4 shadow-[0_12px_28px_-20px_rgba(124,58,237,0.48)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_18px_34px_-20px_rgba(124,58,237,0.58)]">
      <div className="pointer-events-none absolute -right-7 -top-9 size-[100px] rounded-full bg-primary/[0.035] ring-[13px] ring-primary/[0.035] transition-transform duration-300 group-hover:scale-110" />

      <div className="relative flex h-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`max-w-[150px] text-[10px] font-semibold uppercase leading-[1.25] tracking-[0.09em] ${t.label}`}
          >
            {label}
          </p>

          <p
            className={`mt-2 text-[26px] font-semibold leading-none tracking-[-0.02em] ${t.value}`}
          >
            {value}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-4">
            <span className={`font-semibold ${t.trend}`}>{trend}</span>
            <span className="text-muted-foreground">{detail}</span>
          </div>
        </div>

        <div
          className={`relative grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-[0_8px_16px_-8px_rgba(0,0,0,0.35)] ${t.grad}`}
        >
          <Icon className="size-4" strokeWidth={1.8} />
        </div>
      </div>
    </div>
  );
}

/* ───────────── Carpeta del paciente ───────────── */

function CarpetaPaciente({
  paciente,
  datos,
  cambiar,
  onToast,
  onEditar,
}: {
  paciente: Paciente;
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  onEditar: () => void;
}) {
  const [seccion, setSeccion] =
    useState<Seccion>("resumen");
  // Clínica real: la Secretaría no ve las secciones de salud (el servidor tampoco se las da)
  const real = useClinicaReal();
  const secciones = real ? SECCIONES.filter((x) => puedeVerSeccionPaciente(real.rol, x.id, real.sesion.usuario.modulos)) : SECCIONES;

  const tratamientosEnCurso =
    datos.tratamientos.filter(
      (t) => t.estado === "En tratamiento",
    );

  const tratamientoActual =
    tratamientosEnCurso[0] ?? null;

  const hoy = hoyISO();

  // Próximo turno: los de la ficha más los de la Agenda de la empresa para este paciente.
  const { turnos: turnosAgenda } = storeAgenda.usar();
  const turnosDeAgenda = turnosAgenda
    .filter((t) => t.paciente === nombreCompleto(paciente) && (t.estado === "Pendiente" || t.estado === "Confirmada"))
    .map((t) => ({ fecha: t.fecha, hora: t.hora, motivo: t.tratamiento, profesional: t.odontologo, estado: t.estado }));
  const proximoTurno =
    [...datos.turnos, ...turnosDeAgenda]
      .filter(
        (t) =>
          (t.estado === "Pendiente" ||
            t.estado === "Confirmado" ||
            t.estado === "Confirmada") &&
          t.fecha >= hoy,
      )
      .sort((a, b) =>
        `${a.fecha} ${a.hora}`.localeCompare(
          `${b.fecha} ${b.hora}`,
        ),
      )[0] ?? null;

  const nacimiento = paciente.fechaNacimiento
    ? `${fechaCorta(
        paciente.fechaNacimiento,
      )} · ${edadDesde(
        paciente.fechaNacimiento,
      )} años`
    : "";

  return (
    <div className="mt-3 overflow-clip rounded-2xl border border-primary/20 bg-card">
      <div className="grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)]">
        {/* Navegación: queda fija al bajar, así la columna nunca se ve vacía */}

        <NavCarpeta items={secciones} activa={seccion} datos={datos} onElegir={setSeccion} />

        {/* Contenido */}

        <div className={`min-w-0 sm:p-4 ${seccion === "resumen" ? "p-4" : "p-2"}`}>
          {seccion === "resumen" ? (
            <ResumenPaciente
              paciente={paciente}
              datos={datos}
              proximoTurno={proximoTurno}
              obraSocial={etiquetaObraSocial(paciente.obraSocial)}
              documento={formatearDocumento(paciente.documento)}
              onEditar={onEditar}
              onIr={setSeccion}
            />
          ) : seccion === "odontograma" ? (
            <OdontogramaGate
              key={paciente.id}
              pacienteId={String(paciente.id)}
              pacienteNombre={nombreCompleto(paciente)}
              onToast={onToast}
            />
          ) : (
            <SeccionPaciente
              seccion={seccion}
              datos={datos}
              cambiar={cambiar}
              onToast={onToast}
              contexto={{
                paciente: nombreCompleto(paciente),
                telefono: paciente.telefono,
                nacimiento: paciente.fechaNacimiento,
                cobertura: paciente.obraSocial,
                pacienteId: paciente.id,
                email: paciente.email,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────── Página ───────────── */

/** Auditoría de la clínica: solo la referencia del paciente, nunca sus datos clínicos. */
function auditarPaciente(tipo: "Alta" | "Baja" | "Modificación", accion: string, registro?: string) {
  const sesion = leerSesionActual();
  if (!sesion) return;
  registrarEventoAuditoria(sesion.clinica.id, {
    usuario: sesion.usuario.nombre,
    email: sesion.usuario.email,
    rol: "Propietario",
    tipo,
    accion,
    modulo: "Pacientes",
    ...(registro ? { registro } : {}),
  });
}

function PacientesInner() {
  const { plan } = useCloudEsther();
  // Multipaís: DNI, CI, RUT, Cédula, CURP… según el país de la clínica
  const terminos = useTerminologia();
  paisDocs = usePaisClinica();
  // Turnos de la agenda de la empresa (mismo store que "Agenda y turnos" y el Dashboard).
  const { turnos: turnosAgenda } = storeAgenda.usar();
  const hoyAgenda = hoyISO();
  const en7Dias = (() => {
    const d = new Date(`${hoyAgenda}T12:00:00`);
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  })();
  const turnosHoyAgenda = turnosAgenda.filter((t) => t.fecha === hoyAgenda && t.estado !== "Cancelada");
  const turnosSemanaAgenda = turnosAgenda.filter(
    (t) => t.fecha >= hoyAgenda && t.fecha <= en7Dias && t.estado !== "Cancelada",
  );
  const { message, show } = useToast();
  const real = useClinicaReal();
  const [importando, setImportando] = useState(false);
  // Unir duplicados: lo hace el administrador o recepción (en el demo, siempre)
  const puedeUnir = !real || ["admin", "secretaria"].includes(real.rol);

  const registros =
    useRegistrosPacientes();

  const {
    pacientes,
    setPacientes,
  } = usePacientes();

  const [abiertoId, setAbiertoId] =
    useState<number | null>(null);

  const [modal, setModal] =
    useState<ModalActivo>(null);

  const [busqueda, setBusqueda] =
    useState("");

  const [filtroEstado, setFiltroEstado] =
    useState("");

  const [filtroSucursal, setFiltroSucursal] =
    useState("");

  // Orden y obra social (se recuerdan mientras dura la sesión)
  const [orden, setOrdenState] = useState<string>(() => {
    try {
      return (typeof window !== "undefined" && sessionStorage.getItem(claveTenant("cloud-esther:pacientes-orden"))) || "A a Z";
    } catch {
      return "A a Z";
    }
  });
  const setOrden = (v: string) => {
    setOrdenState(v);
    try {
      sessionStorage.setItem(claveTenant("cloud-esther:pacientes-orden"), v);
    } catch {
      /* nada */
    }
  };
  const [filtroObra, setFiltroObra] = useState("");
  const [filtroEtiqueta, setFiltroEtiqueta] = useState("");

  // Viene de Comunicación interna (tocó el paciente de un mensaje): se busca y se abre su carpeta
  useEffect(() => {
    let pedido: string | null = null;
    try {
      pedido = sessionStorage.getItem(CLAVE_ABRIR_PACIENTE);
    } catch {
      return;
    }
    if (!pedido || pacientes.length === 0) return;
    const p = pacientes.find((x) => String(x.id) === pedido);
    tomarPedidoAbrir("paciente");
    if (!p) {
      show("No encontramos a ese paciente (puede que lo hayan dado de baja).");
      return;
    }
    setFiltroEstado("");
    setFiltroSucursal("");
    setFiltroObra("");
    setFiltroEtiqueta("");
    setBusqueda(`${p.nombre} ${p.apellido}`.trim());
    setAbiertoId(p.id);
    window.setTimeout(() => document.querySelector(`[data-paciente-id="${p.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacientes.length]);
  const { catalogo: etiquetasClinica } = useEtiquetas();

  const cerrarModal = () =>
    setModal(null);

  /* Filtros */

  // Búsqueda sin distinguir mayúsculas ni acentos ("gomez" encuentra "Gómez").
  const q = normalizarBusqueda(busqueda);

  const qDigitos = q.replace(
    /\D/g,
    "",
  );

  const qDoc = normalizarDocumento(busqueda);
  const coincide = (p: Paciente) =>
    !q ||
    (qDoc.length >= 3 && /[A-Z]/.test(qDoc) && normalizarDocumento(p.documento).includes(qDoc)) ||
    normalizarBusqueda(`${p.nombre} ${p.apellido} ${p.email}`).includes(q) ||
    (qDigitos.length > 0 &&
      (p.documento.includes(
        qDigitos,
      ) ||
        p.telefono
          .replace(/\D/g, "")
          .includes(qDigitos)));

  const etiquetaCobertura = (p: Paciente) =>
    !p.obraSocial || p.obraSocial.startsWith("No aplica") ? "Particular" : p.obraSocial;
  const OBRAS = Array.from(new Set(pacientes.map(etiquetaCobertura))).sort((a, b) =>
    a === "Particular" ? -1 : b === "Particular" ? 1 : a.localeCompare(b),
  );

  // Última visita atendida y próximo turno de cada paciente (para ordenar)
  const visitas = new Map<string, { ultima: string; proximo: string }>();
  for (const t of turnosAgenda) {
    if (t.estado === "Cancelada") continue;
    const k = normalizarBusqueda(t.paciente);
    const v = visitas.get(k) ?? { ultima: "", proximo: "" };
    if (t.estado === "Atendida" && t.fecha <= hoyAgenda && t.fecha > v.ultima) v.ultima = t.fecha;
    const cuando = `${t.fecha} ${t.hora}`;
    if (t.fecha >= hoyAgenda && t.estado !== "Atendida" && t.estado !== "Ausente" && (!v.proximo || cuando < v.proximo))
      v.proximo = cuando;
    visitas.set(k, v);
  }
  const visitaDe = (p: Paciente) => visitas.get(normalizarBusqueda(`${p.nombre} ${p.apellido}`));
  const porNombre = (a: Paciente, b: Paciente) =>
    `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es", { sensitivity: "base" });

  const filtrados = pacientes
    .filter(
      (p) =>
        coincide(p) &&
        (!filtroEstado || p.estado === filtroEstado) &&
        (!filtroSucursal || p.sucursal === filtroSucursal) &&
        (!filtroObra || etiquetaCobertura(p) === filtroObra) &&
        (!filtroEtiqueta || (p.etiquetas ?? []).includes(filtroEtiqueta)),
    )
    .sort((a, b) => {
      switch (orden) {
        case "Z a A":
          return porNombre(b, a);
        case "Últimos cargados":
          return b.id - a.id;
        case "Hace más que no vienen": {
          // Primero los que hace más que no vienen; los que nunca vinieron, al final
          const ua = visitaDe(a)?.ultima || "9999";
          const ub = visitaDe(b)?.ultima || "9999";
          return ua.localeCompare(ub) || porNombre(a, b);
        }
        case "Próximo turno": {
          const pa = visitaDe(a)?.proximo || "9999";
          const pb = visitaDe(b)?.proximo || "9999";
          return pa.localeCompare(pb) || porNombre(a, b);
        }
        default:
          return porNombre(a, b);
      }
    });

  const hayFiltros = Boolean(
    q ||
      filtroEstado ||
      filtroSucursal ||
      filtroObra ||
      filtroEtiqueta,
  );

  const cantidadActivos = pacientes.filter(
    (p) => p.estado === "Activo",
  ).length;

  const cantidadInactivos = pacientes.filter(
    (p) => p.estado === "Inactivo",
  ).length;

  /* Acciones */

  const guardarPaciente = (
    d: DatosPaciente,
  ) => {
    const editando =
      modal?.tipo === "form"
        ? modal.paciente
        : undefined;

    const datosNormalizados = {
      ...d,
      nombre: normalizarNombre(
        d.nombre,
      ),
      apellido: normalizarNombre(
        d.apellido,
      ),
    };

    // Límite de pacientes activos del plan: no se borra nada, solo no se suma uno más.
    const activaUnoMas =
      datosNormalizados.estado === "Activo" && (!editando || editando.estado !== "Activo");
    if (activaUnoMas && !dentroDelLimite(plan, "pacientes", contarPacientesActivos(pacientes))) {
      show(MENSAJE_LIMITE.pacientes);
      return;
    }

    if (editando) {
      setPacientes((prev) =>
        prev.map((p) =>
          p.id === editando.id
            ? {
                ...p,
                ...datosNormalizados,
              }
            : p,
        ),
      );

      show("Paciente actualizado");
      auditarPaciente("Modificación", "Editó los datos de un paciente", `Paciente #${editando.id}`);
    } else {
      setPacientes((prev) => [
        ...prev,
        {
          ...datosNormalizados,
          id: Date.now(),
        },
      ]);

      show("Paciente creado");
      auditarPaciente("Alta", `Registró un paciente nuevo`);
    }

    cerrarModal();
  };

  const eliminarPaciente = (
    p: Paciente,
  ) => {
    setPacientes((prev) =>
      prev.filter(
        (x) => x.id !== p.id,
      ),
    );

    registros.quitar(p.id);
    auditarPaciente("Baja", "Eliminó un paciente", `Paciente #${p.id}`);

    if (abiertoId === p.id) {
      setAbiertoId(null);
    }

    cerrarModal();

    show(
      `${nombreCompleto(p)} eliminado`,
    );
  };

  const exportar = () => {
    if (filtrados.length === 0) {
      show(
        "No hay pacientes para exportar",
      );

      return;
    }

    const filas = [
      [
        "Nombre",
        "Apellido",
        "Documento",
        "Teléfono",
        "Correo",
        "Obra social",
        "Afiliado",
        "Sucursal",
        "Estado",
      ],

      ...filtrados.map((p) => [
        normalizarNombre(p.nombre),
        normalizarNombre(p.apellido),
        formatearDocumento(
          p.documento,
        ),
        p.telefono,
        p.email,
        etiquetaObraSocial(
          p.obraSocial,
        ),
        p.afiliado,
        p.sucursal,
        p.estado,
      ]),
    ];

    const csv =
      "\uFEFF" +
      filas
        .map((f) =>
          f.map(csvCelda).join(";"),
        )
        .join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url =
      URL.createObjectURL(blob);

    const a =
      document.createElement("a");

    a.href = url;
    a.download = "pacientes.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);

    show(
      "Descargando pacientes.csv",
    );
  };

  const modalForm =
    modal?.tipo === "form"
      ? modal
      : null;

  const modalEliminar =
    modal?.tipo === "eliminar"
      ? modal
      : null;

  const idEditando =
    modalForm?.paciente?.id;

  const documentosExistentes =
    pacientes
      .filter(
        (p) => p.id !== idEditando,
      )
      .map((p) => p.documento);

  return (
    <AppShell>
      <div className="relative min-h-full overflow-clip bg-[#faf9ff]">
        <FondoPacientes />

        <div
          className="relative mx-auto w-full max-w-[1420px] px-4 py-6 md:px-6 lg:px-8"
          style={{
            fontFamily:
              '"Inter", ui-sans-serif, system-ui, sans-serif',
          }}
        >
          {/* Límite de pacientes del plan: desde el 80 % se ve el uso y el botón «Pedir más capacidad» */}
          <div className="mb-4">
            <UsoDelPlan
              tipo="pacientes"
              usados={contarPacientesActivos(pacientes)}
              limite={real ? topeDe(plan, "pacientes") : null}
            />
          </div>

          {/* ───────────── Encabezado ───────────── */}

          <section className="relative overflow-hidden rounded-[30px] border border-primary/15 bg-gradient-to-br from-white via-white/96 to-primary/[0.045] shadow-[0_20px_55px_-38px_rgba(76,29,149,0.55)] backdrop-blur-md">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary/55 via-primary to-violet-400/55" />
            <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-primary/[0.055] blur-2xl" />
            <div className="pointer-events-none absolute right-24 top-[-80px] size-36 rounded-full border-[18px] border-primary/[0.035]" />

            <div className="relative p-5 md:p-7 lg:p-8">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-primary/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary shadow-sm">
                      <Users className="size-3.5" />
                      Gestión clínica
                    </span>

                    <span className="rounded-full border border-amber-200/70 bg-amber-50/80 px-3 py-1.5 text-[11px] font-bold text-amber-700 shadow-sm">
                      {pacientes.length}{" "}
                      {pacientes.length === 1
                        ? "paciente"
                        : "pacientes"}
                    </span>
                  </div>

                  <h1 className="ce-aparecer mt-4 bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-transparent md:text-[38px]">
                    Pacientes
                  </h1>

                  <p className="mt-2.5 max-w-2xl text-[13px] leading-6 text-muted-foreground md:text-sm">
                    Toda la información de tus pacientes
                    en un solo lugar: carpeta clínica,
                    tratamientos, estudios, turnos,
                    documentos y cuenta corriente.
                  </p>
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
          <button
            onClick={exportar}
            className={BTN_SECUNDARIO}
          >
            <Download className="size-4" />
            Exportar
          </button>
          {/* Importar desde Excel / CSV: solo el Administrador */}
          {(!real || real.rol === "admin") && (
            <button onClick={() => setImportando(true)} className={BTN_SECUNDARIO}>
              <Upload className="size-4" />
              Importar
            </button>
          )}

          <button
            onClick={() =>
              setModal({
                tipo: "form",
              })
            }
            className={BTN_PRIMARIO}
          >
            <UserPlus className="size-4" />
            Nuevo paciente
          </button>
        </div>
              </div>

              {/* Mini resumen */}

              <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Pacientes registrados"
                  value={String(pacientes.length)}
                  icon={Users}
                  tone="primary"
                  trend={`${pacientes.filter((p) => p.estado === "Activo").length} activos`}
                  detail={`de ${leerConfigPlanes()[plan].pacientesActivos.toLocaleString("es-AR")} incluidos`}
                />

                <StatCard
                  label="Turnos de hoy"
                  value={String(turnosHoyAgenda.length)}
                  icon={Clock3}
                  tone="emerald"
                  trend={`${turnosHoyAgenda.filter((t) => t.estado === "Confirmada" || t.estado === "Atendida").length} confirmados`}
                  detail={`${turnosHoyAgenda.filter((t) => t.estado === "Pendiente").length} pendientes`}
                />

                <StatCard
                  label="Próximos 7 días"
                  value={String(turnosSemanaAgenda.length)}
                  icon={Bell}
                  tone="primary"
                  trend={`${new Set(turnosSemanaAgenda.map((t) => t.paciente)).size} pacientes`}
                  detail="con turno agendado"
                />

                <StatCard
                  label="Obras sociales"
                  value={String(new Set(pacientes.map((p) => p.obraSocial).filter((o) => o && !o.startsWith("No aplica"))).size)}
                  icon={ShieldCheck}
                  tone="violet"
                  trend={(() => {
                    const n = pacientes.filter((p) => !p.obraSocial || p.obraSocial.startsWith("No aplica")).length;
                    return `${n} ${n === 1 ? "particular" : "particulares"}`;
                  })()}
                  detail="sin cobertura"
                />
              </div>

              {/* Pacientes que no vienen hace tiempo y no tienen turno */}
              <VolverALlamar onToast={show} />

              {/* Fichas que parecen la misma persona: se unen sin perder nada */}
              {puedeUnir && (
                <UnirDuplicados onToast={show} onAuditar={(t) => auditarPaciente("Modificación", t)} />
              )}

              {/* Filtros */}

              <div className="mt-4 rounded-2xl border border-primary/10 bg-primary/[0.025] p-2.5 shadow-inner shadow-primary/[0.025]">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                  <div className="relative sm:col-span-2 lg:col-span-3 2xl:col-span-5">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-primary/60" />

                    <input
                      value={busqueda}
                      onChange={(e) =>
                        setBusqueda(
                          e.target.value,
                        )
                      }
                      placeholder="Buscar por nombre, documento o teléfono"
                      className={`${INPUT} border-primary/8 bg-white pl-10 shadow-none focus:border-primary/35`}
                    />
                  </div>

                  <SelectField
                    value={filtroEstado}
                    onChange={
                      setFiltroEstado
                    }
                    options={ESTADOS}
                    placeholder="Todos los estados"
                  />

                  <SelectField
                    value={filtroSucursal}
                    onChange={
                      setFiltroSucursal
                    }
                    options={SUCURSALES}
                    placeholder="Todas las sucursales"
                  />

                  <SelectField
                    value={filtroObra}
                    onChange={setFiltroObra}
                    options={OBRAS}
                    placeholder="Todas las coberturas"
                  />

                  <SelectField
                    value={filtroEtiqueta}
                    onChange={setFiltroEtiqueta}
                    options={etiquetasClinica.map((e) => e.nombre)}
                    placeholder="Todas las etiquetas"
                  />

                  <SelectField
                    value={orden}
                    onChange={setOrden}
                    options={["A a Z", "Z a A", "Últimos cargados", "Hace más que no vienen", "Próximo turno"]}
                  />
                </div>

                {hayFiltros && (
                  <button
                    onClick={() => {
                      setBusqueda("");
                      setFiltroEstado("");
                      setFiltroSucursal("");
                      setFiltroObra("");
                      setFiltroEtiqueta("");
                    }}
                    className="px-1 pt-2 text-xs font-semibold text-primary hover:underline"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ───────────── Separador ───────────── */}

          <div className="mt-7 flex items-center gap-3 px-1">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/15 to-transparent" />

            <span className="rounded-full border border-primary/12 bg-white/80 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground shadow-[0_5px_16px_-12px_rgba(124,58,237,0.45)] backdrop-blur-sm">
              {hayFiltros
                ? `${filtrados.length} resultados`
                : "Listado de pacientes"}
            </span>

            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-primary/15 to-transparent" />
          </div>

          {/* ───────────── Listado ───────────── */}

          <div className="mt-4">
            {filtrados.length === 0 ? (
              <div className="rounded-[26px] border border-dashed border-primary/20 bg-white/80 px-6 py-14 text-center shadow-[0_12px_32px_-26px_rgba(124,58,237,0.5)] backdrop-blur-sm">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Users className="size-6" />
                </div>

                <p className="mt-4 text-sm font-semibold">
                  {hayFiltros
                    ? "No encontramos pacientes"
                    : "Todavía no hay pacientes"}
                </p>

                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  {hayFiltros
                    ? "Probá modificando los filtros de búsqueda."
                    : "Creá el primer paciente para comenzar a trabajar con su carpeta clínica."}
                </p>

                {!hayFiltros && (
                  <button
                    onClick={() =>
                      setModal({
                        tipo: "form",
                      })
                    }
                    className={`${BTN_PRIMARIO} mt-5`}
                  >
                    <UserPlus className="size-4" />
                    Crear primer paciente
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-clip rounded-[26px] border border-primary/12 bg-white/90 shadow-[0_14px_36px_-28px_rgba(76,29,149,0.45)] backdrop-blur-sm">
                {/* Encabezado de columnas (escritorio) */}
                <div className="hidden grid-cols-[minmax(220px,1.6fr)_1.1fr_0.9fr_0.9fr_1fr_auto] items-center gap-4 border-b border-primary/10 bg-primary/[0.03] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground lg:grid">
                  <span>Paciente</span>
                  <span>Contacto</span>
                  <span>Cobertura</span>
                  <span>Sucursal</span>
                  <span>Próximo turno</span>
                  <span className="w-[214px] text-right">Acciones</span>
                </div>
                <ul className="divide-y divide-primary/[0.08]">
                  {filtrados.map((p) => {
                    const abierto = abiertoId === p.id;
                    const nombre = nombreCompleto(p);
                    const proximo = turnosAgenda
                      .filter(
                        (t) =>
                          t.paciente === nombre &&
                          t.fecha >= hoyAgenda &&
                          (t.estado === "Pendiente" || t.estado === "Confirmada"),
                      )
                      .sort((x, y) => (x.fecha + x.hora).localeCompare(y.fecha + y.hora))[0];

                    return (
                      <li
                        key={p.id}
                        data-paciente-id={p.id}
                        className={`transition-colors ${abierto ? "bg-primary/[0.03]" : "hover:bg-primary/[0.02]"}`}
                      >
                        <div className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 md:px-5 lg:grid-cols-[minmax(220px,1.6fr)_1.1fr_0.9fr_0.9fr_1fr_auto] lg:gap-4">
                          {/* Paciente */}
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar paciente={p} className="size-11 text-sm ring-4 ring-primary/[0.035]" />
                            <div className="min-w-0">
                              <p className="truncate text-[15px] font-semibold leading-tight tracking-[-0.01em]">{nombre}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-muted-foreground">
                                  {terminos.doc} {formatearDocumento(p.documento)}
                                </span>
                                <BadgeEstado estado={p.estado} />
                                <AlertaMedica a={registros.de(p.id).antecedentes} />
                                <EtiquetasPaciente paciente={p} />
                              </div>
                            </div>
                          </div>

                          {/* Contacto */}
                          <div className="min-w-0 text-xs">
                            <p className="flex items-center gap-1.5 font-medium text-foreground/85">
                              <Phone className="size-3.5 shrink-0 text-primary/70" />
                              <span className="truncate">{p.telefono || "—"}</span>
                            </p>
                            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                              <Mail className="size-3.5 shrink-0 text-primary/50" />
                              <span className="truncate">{p.email || "Sin correo"}</span>
                            </p>
                          </div>

                          {/* Cobertura */}
                          <div className="min-w-0">
                            <BadgeOutline>{etiquetaObraSocial(p.obraSocial)}</BadgeOutline>
                          </div>

                          {/* Sucursal */}
                          <p className="truncate text-xs font-medium text-foreground/80">
                            {p.sucursal || "—"}
                          </p>

                          {/* Próximo turno */}
                          <div className="min-w-0 text-xs">
                            {proximo ? (
                              <>
                                <p className="flex items-center gap-1.5 font-semibold text-foreground/85">
                                  <CalendarDays className="size-3.5 shrink-0 text-primary/70" />
                                  {proximo.fecha === hoyAgenda
                                    ? "Hoy"
                                    : proximo.fecha.slice(5).split("-").reverse().join("/")}{" "}
                                  · {proximo.hora}
                                </p>
                                <p className="mt-1 truncate text-muted-foreground">
                                  {proximo.tratamiento}
                                </p>
                              </>
                            ) : (
                              <p className="text-muted-foreground">Sin turno agendado</p>
                            )}
                          </div>

                          {/* Acciones */}
                          <div className="flex items-center gap-2 lg:justify-end">
                            <button
                              onClick={() => setAbiertoId(abierto ? null : p.id)}
                              aria-expanded={abierto}
                              className={`${BTN_PRIMARIO} whitespace-nowrap`}
                            >
                              <FolderOpen className="size-4" />
                              {abierto ? "Cerrar carpeta" : "Abrir carpeta"}
                              {abierto ? (
                                <ChevronUp className="size-4" />
                              ) : (
                                <ChevronDown className="size-4" />
                              )}
                            </button>
                            <button
                              onClick={() => setModal({ tipo: "form", paciente: p })}
                              aria-label={`Editar a ${nombre}`}
                              className={BTN_ICONO}
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              onClick={() => setModal({ tipo: "eliminar", paciente: p })}
                              aria-label={`Eliminar a ${nombre}`}
                              className={BTN_ICONO_PELIGRO}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>

                        {abierto && (
                          <div className="border-t border-primary/10 bg-gradient-to-b from-primary/[0.018] to-white/70 px-3.5 pb-3.5 md:px-4 md:pb-4">
                            <CarpetaPaciente
                              key={p.id}
                              paciente={p}
                              datos={registros.de(p.id)}
                              cambiar={(clave, fn) => registros.cambiar(p.id, clave, fn)}
                              onToast={show}
                              onEditar={() => setModal({ tipo: "form", paciente: p })}
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal nuevo / editar */}

      {modalForm && (
        <Modal
          title={
            modalForm.paciente
              ? "Editar paciente"
              : "Nuevo paciente"
          }
          onClose={cerrarModal}
        >
          <PacienteForm
            inicial={modalForm.paciente}
            documentosExistentes={
              documentosExistentes
            }
            onSubmit={guardarPaciente}
            onCancel={cerrarModal}
          />
        </Modal>
      )}

      {/* Modal eliminar */}

      {modalEliminar && (
        <Modal
          title="Eliminar paciente"
          size="sm"
          onClose={cerrarModal}
        >
          <p className="text-sm leading-6 text-muted-foreground">
            ¿Seguro que querés eliminar a{" "}
            <span className="font-semibold text-foreground">
              {nombreCompleto(
                modalEliminar.paciente,
              )}
            </span>
            ? Esta acción no se puede deshacer.
          </p>

          <div className="mt-5 flex justify-end gap-3">
            <button
              onClick={cerrarModal}
              className={BTN_SECUNDARIO}
            >
              Cancelar
            </button>

            <button
              onClick={() =>
                eliminarPaciente(
                  modalEliminar.paciente,
                )
              }
              className="rounded-lg bg-destructive px-3.5 py-1.5 text-[13px] font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}

      {/* Toast */}

      {importando && <ImportarPacientes onCerrar={() => setImportando(false)} onToast={show} />}
      {message && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-xl">
          {message}
        </div>
      )}
    </AppShell>
  );
}

function PacientesPage() {
  return (
    <CloudEstherProvider>
      <PacientesInner />
    </CloudEstherProvider>
  );
}