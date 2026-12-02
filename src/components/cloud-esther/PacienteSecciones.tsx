import { numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { demoMandaCorreos, mandarPruebaDemo } from "@/lib/cloud-esther/demo-servidor";
import { ElegirPlantilla, fechaDesdeTexto } from "@/components/cloud-esther/pacientes/PlantillasEvolucion";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CaraEsther } from "@/components/cloud-esther/esther-ai/CaraEsther";
import { useConIA, useNivel } from "@/lib/cloud-esther/niveles";
import { crearStorePorEmpresa } from "@/lib/cloud-esther/tenant-store";
import {
  SUCURSALES as SUCURSALES_AGENDA,
  TRATAMIENTOS as TRATAMIENTOS_AGENDA,
  setTurnosStore,
  storeAgenda,
  type EstadoTurno as EstadoTurnoAgenda,
  type Turno as TurnoAgenda,
} from "@/lib/cloud-esther/agenda-store";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useProfesionalesClinica } from "@/lib/cloud-esther/profesionales";
import { useTerminologia } from "@/lib/cloud-esther/terminologia";
import { normalizarBusqueda } from "@/lib/utils";
import type { FormEvent, ReactNode } from "react";
import {
  Plus,
  X,
  Trash2,
  ChevronDown,
  History,
  Stethoscope,
  FolderOpen,
  FileSignature,
  FileText,
  ReceiptText,
  CalendarDays,
  Wallet,
  HeartPulse,
  Check,
  Paperclip,
  ExternalLink,
  Upload,
  Loader2,
  Share2,
  MonitorSmartphone,
  ImagePlus,
  Pill,
  Copy,
  BookmarkPlus,
  BookmarkCheck,
  Printer,
  Images,
  GitCompare,
  Ruler,
  Link2,
  Activity,
  Download,
  Mail,
  ZoomIn,
  ZoomOut,
  Eye,
  FlaskConical,
  Truck,
  PackageCheck,
  Mic,
  Square,
  Clock3,
  Camera,
  RotateCw,
  SunMedium,
  Contrast,
  ScanLine,
  Maximize2,
  RefreshCcw,
  Bell,
  ClipboardList,
  CircleDollarSign,
  UserRound,
  ShieldAlert,
  TriangleAlert,
  RefreshCw,
  PencilLine,
  MessageCircle,
  Lock,
  Ban,
  RotateCcw,
  ClipboardCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { audioATexto } from "@/lib/cloud-esther/esther-llm";
import { blobABase64, descargarBlob, descargarPDF, documentoPDF, pdfBlobDeHtml } from "@/lib/descargas";
import { ErrorClinica, pedirAClinica } from "@/lib/clinica/api";
import { membreteHTML, useMarca } from "@/lib/cloud-esther/marca";
import { precioDeLista, storeLaboratorios } from "@/lib/cloud-esther/laboratorios-store";
import {
  PeriodontogramaSec,
  type EvaluacionPerio,
} from "@/components/cloud-esther/pacientes/Periodontograma";
import {
  FirmarConsentimiento,
  VerConsentimiento,
  type FirmaConsentimiento,
} from "@/components/cloud-esther/pacientes/ConsentimientoDigital";
import {
  FichasEspecialidadSec,
  type FichaEspecialidad,
} from "@/components/cloud-esther/pacientes/FichasEspecialidad";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { usePaisClinica } from "@/lib/cloud-esther/coberturas";
import { Autocompletar } from "@/components/ui/autocompletar";
import { PAISES_BASE } from "@/lib/paises";
import { storePresupuestos } from "@/lib/cloud-esther/presupuestos-store";
import { plantillasIndicaciones, setComunicacion, storeComunicacion } from "@/lib/cloud-esther/comunicacion-store";
import { crearEnlaceEstudio } from "@/lib/clinica/enlace-estudio";
import { clavePublicacion, puedePublicarPortal, setPortal, storePortal } from "@/lib/cloud-esther/portal-store";
import { completarPlantilla, usePlantillasInforme } from "@/components/cloud-esther/pacientes/PlantillasInforme";
import {
  actualizarEstadoVerificacion,
  codigoLegible,
  qrSvg,
  registrarVerificacion,
  urlVerificacion,
} from "@/lib/cloud-esther/verificacion-receta";
import {
  antecedentesRelevantes,
  avisosDiagnostico,
  avisosMedicamento,
  edadDesde,
  type AvisoInteraccion,
} from "@/lib/cloud-esther/interacciones";
import {
  buscarEnVademecum,
  filtrarSugerencias,
  PIEZAS_FDI,
  sugerirDiagnostico,
  vademecumDe,
} from "@/lib/cloud-esther/vademecum";
import {
  ElegirMedicamentoFrecuente,
  masRecetados,
  useMedicamentosFrecuentes,
  type MedicamentoUso,
} from "@/components/cloud-esther/pacientes/MedicamentosFrecuentes";
import { achicarFoto, archivosEnLaNube, guardarArchivo, urlPersistenteImagen } from "@/lib/clinica/subir-imagen";
import { Seleccion } from "@/components/ui/seleccion";

/* ───────────── Catálogos ─────────────
   Sugerencias para practicar. Los profesionales salen del equipo de la empresa
   (ver Datalists). TODO backend: estos catálogos los completa la API (por clínica). */

const SUCURSALES = SUCURSALES_AGENDA;
const PRACTICAS = TRATAMIENTOS_AGENDA;
/* ───────────── Opciones fijas del producto ───────────── */

const TIPOS_DOCUMENTO = [
  "Consentimiento informado",
  "Documento de identidad",
  "Carnet de obra social",
  "Receta",
  "Certificado",
  "Informe",
  "Otro",
];

const TIPOS_ESTUDIO = [
  "Radiografía panorámica",
  "Radiografía periapical",
  "Radiografía bitewing",
  "Radiografía cefalométrica",
  "Radiografía oclusal",
  "Tomografía (CBCT)",
  "Fotografía clínica",
  "Fotografía intraoral",
  "Análisis de laboratorio",
  "Modelo de estudio",
  "Otro",
];

const TIPOS_FOTOGRAFIA = [
  "Frente",
  "Sonrisa",
  "Perfil derecho",
  "Perfil izquierdo",
  "Intraoral frontal",
  "Lateral derecha",
  "Lateral izquierda",
  "Arcada superior",
  "Arcada inferior",
  "Otras",
];

const TIPOS_SIMULACION = [
  "Diseño de sonrisa",
  "Carillas",
  "Blanqueamiento",
  "Coronas",
  "Restauraciones estéticas",
  "Alineación estética",
];

const VIAS_ADMINISTRACION = ["Oral", "Tópica", "Inyectable", "Enjuague bucal", "Otra"];

const ESTADOS_INFORME = ["Sin informar", "Informado"] as const;

const TIPOS_MEDICION = ["Medición lineal", "Medición angular", "Área", "Densidad ósea", "Otro"];

const ESTADOS_DIAGNOSTICO = ["Activo", "Resuelto"] as const;

const ESTADOS_TRATAMIENTO = [
  "Pendiente",
  "Planificado",
  "En tratamiento",
  "Completado",
  "Finalizado",
  "Cancelado",
] as const;
export const ESTADOS_PRESUPUESTO = ["Borrador", "Enviado", "Aprobado", "Rechazado"] as const;
const ESTADOS_TURNO = ["Pendiente", "Confirmado", "Atendido", "Cancelado"] as const;
const ESTADOS_RECETA = ["Borrador", "Emitida", "Dispensada", "Anulada"] as const;
const TIPOS_MOVIMIENTO = ["Cargo", "Pago", "Nota de crédito"] as const;
const MEDIOS_PAGO = [
  "Efectivo",
  "Transferencia",
  "Tarjeta de débito",
  "Tarjeta de crédito",
  "Obra social",
];
const ROLES_PROFESIONAL = ["Principal", "Interconsulta", "Derivación"] as const;

export const TIPOS_TRABAJO_LAB = [
  "Corona",
  "Puente",
  "Prótesis removible",
  "Prótesis completa",
  "Placa de descarga",
  "Férula de blanqueamiento",
  "Carilla",
  "Guarda oclusal",
  "Modelo de estudio",
  "Otro",
];

const MATERIALES_LAB = [
  "Zirconio",
  "Disilicato de litio (e.max)",
  "Metal-porcelana",
  "Acrílico",
  "Resina",
  "Flexible",
  "Otro",
];

const ESTADOS_LABORATORIO = ["Enviado", "En proceso", "Listo para retirar", "Entregado"] as const;
const COLORES_VITA = [
  "A1",
  "A2",
  "A3",
  "A3.5",
  "A4",
  "B1",
  "B2",
  "B3",
  "B4",
  "C1",
  "C2",
  "C3",
  "C4",
  "D2",
  "D3",
  "D4",
  "BL1",
  "BL2",
];

/* ───────────── Tipos ───────────── */

type EstadoTratamiento = (typeof ESTADOS_TRATAMIENTO)[number];
export type EstadoPresupuesto = (typeof ESTADOS_PRESUPUESTO)[number];
type EstadoTurnoPaciente = (typeof ESTADOS_TURNO)[number];
type EstadoReceta = (typeof ESTADOS_RECETA)[number];
type EstadoInforme = (typeof ESTADOS_INFORME)[number];
type EstadoDiagnostico = (typeof ESTADOS_DIAGNOSTICO)[number];
type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];
type RolProfesional = (typeof ROLES_PROFESIONAL)[number];
type EstadoLaboratorio = (typeof ESTADOS_LABORATORIO)[number];
type EstadoSimulacion = "Preparada" | "En revisión" | "Guardada";

type Evolucion = {
  id: number;
  fecha: string;
  profesional: string;
  motivo: string;
  pieza: string;
  detalle: string;
} & ProteccionLegal;

/* PROTECCIÓN LEGAL de la historia clínica: pasadas 24 h de cargada, una evolución o nota
   clínica ya no se edita ni se borra. Se agrega una CORRECCIÓN (queda con fecha y autor) o se
   ANULA con un motivo (queda visible, tachada). Así la historia es un documento confiable. */
type Correccion = { fecha: string; autor: string; texto: string };
type ProteccionLegal = {
  /** Cuándo se cargó (ISO). Los registros viejos sin esta fecha ya están protegidos. */
  creada?: string;
  autor?: string;
  correcciones?: Correccion[];
  anulada?: { fecha: string; autor: string; motivo: string };
};
const HORAS_EDICION = 24;
function protegido(r: ProteccionLegal) {
  if (!r.creada) return true;
  return Date.now() - new Date(r.creada).getTime() > HORAS_EDICION * 3_600_000;
}
function horasRestantes(r: ProteccionLegal) {
  if (!r.creada) return 0;
  return Math.max(0, Math.ceil(HORAS_EDICION - (Date.now() - new Date(r.creada).getTime()) / 3_600_000));
}

export type TratamientoPaciente = {
  id: number;
  nombre: string;
  pieza: string;
  estado: EstadoTratamiento;
  profesional: string;
  inicio: string;
  notas: string;
  diagnostico?: string;
  evolucion?: string;
  presupuestoId?: number | null;
  estudioIds?: number[];
  fotografiaIds?: number[];
  prioridad?: PrioridadTratamiento;
  sesionesPlan?: number;
  sesiones?: SesionTratamiento[];
  costo?: number;
  fin?: string;
  historial?: { estado: EstadoTratamiento; fecha: string }[];
  /** Arancel de la clínica del que salió el valor */
  arancelId?: string;
  /** Día en que se invitó al paciente a retomar el tratamiento (si quedó por la mitad). */
  invitadoRetomar?: string;
  /** Etapa del plan de tratamiento (urgencia, saneamiento, rehabilitación…). */
  etapa?: string;
  /** Alternativa del plan: «A» o «B» (vacío = va en cualquier caso). */
  opcion?: "" | "A" | "B";
  /** Día en que el paciente aceptó el plan que incluye este tratamiento. */
  aceptado?: string;
  /** Día en que se le mandaron las indicaciones / cuidados después del tratamiento. */
  indicacionesEl?: string;
  /** Texto de las indicaciones que se le mandaron (el paciente las vuelve a leer en su portal). */
  indicacionesTexto?: string;
};

export const ETAPAS_PLAN = ["Urgencia", "Saneamiento", "Rehabilitación", "Estética", "Mantenimiento"];

/** Días sin venir (ni turno agendado) para considerar un tratamiento «sin terminar». */
export const DIAS_TRATAMIENTO_INCONCLUSO = 30;
/** Última actividad del tratamiento: inicio, sesiones o la última visita atendida del paciente. */
export function ultimaActividadTratamiento(t: TratamientoPaciente, ultimaVisita = "") {
  return [t.inicio, ...(t.sesiones ?? []).map((s) => s.fecha), ultimaVisita].filter(Boolean).sort().pop() ?? "";
}
/** Días entre una fecha ISO y hoy. */
export const diasDesdeFecha = (f: string) =>
  f ? Math.floor((new Date(`${hoyISO()}T12:00:00`).getTime() - new Date(`${f}T12:00:00`).getTime()) / 86_400_000) : 0;

type PrioridadTratamiento = "Alta" | "Media" | "Baja";
type SesionTratamiento = { id: number; fecha: string; profesional: string; detalle: string };

type DocumentoPaciente = {
  id: number;
  tipo: string;
  categoria: string;
  estado: string;
  titulo: string;
  fecha: string;
  archivoNombre: string;
  archivoTamano: number;
  url: string;
  notas: string;
  /** Consentimiento firmado en pantalla: copia legal inmutable (texto, firma, huella) */
  firma?: FirmaConsentimiento;
};

type EstudioPaciente = {
  id: number;
  tipo: string;
  fecha: string;
  zona: string;
  solicitante: string;
  profesional?: string;
  diagnostico: string;
  observaciones?: string;
  pieza?: string;
  archivoNombre: string;
  url: string;
  estadoInforme: EstadoInforme;
  tratamientoId: number | null;
  /** Orden de estudio de la que vino (si se pidió desde la ficha) */
  ordenId?: number;
  /** Lo subió el paciente con el enlace (para revisar) */
  subidoPorPaciente?: boolean;
  /** Fecha en que se informó */
  informadoEl?: string;
  /** Última vez que se le compartió al paciente */
  compartidoEl?: string;
};

/** ORDEN DE ESTUDIO: el profesional pide una radiografía/tomografía; queda «Pendiente» hasta
    que llega el estudio (o se cancela). Si tarda, avisa (recordatorio básico o automatización). */
export type OrdenEstudio = {
  id: number;
  numero: string;
  fecha: string;
  tipo: string;
  piezas: string;
  zona: string;
  /** Motivo o diagnóstico presuntivo */
  indicacion: string;
  /** Centro radiológico (opcional) */
  centro: string;
  urgente: boolean;
  profesional: string;
  matricula: string;
  estado: "Pendiente" | "Recibido" | "Cancelada";
  recibidoEl?: string;
  estudioId?: number;
  /** Última vez que se le recordó al paciente */
  recordadoEl?: string;
};

type NotaClinica = {
  id: number;
  fecha: string;
  hora: string;
  profesional: string;
  motivoConsulta: string;
  anamnesis: string;
  diagnostico: string;
  procedimiento: string;
  evolucion: string;
  indicaciones: string;
  proximoControl: string;
  observaciones: string;
  piezas: string;
  tratamientoId: number | null;
  fotografiaIds: number[];
  estudioIds: number[];
  recetaId: number | null;
  odontogramaRef: string;
  odontograma3DRef: string;
} & ProteccionLegal;

type NotaVoz = {
  id: number;
  fecha: string;
  hora: string;
  profesional: string;
  duracionSegundos: number;
  audioUrl: string;
  transcripcion: string;
  estadoTranscripcion: "Pendiente de integración" | "Transcrita" | "Sin transcripción";
  /** Pieza dental (FDI) cuando se grabó desde el Odontograma 3D. */
  piezas?: string;
};

type NotaRapida = {
  id: number;
  fecha: string;
  hora: string;
  profesional: string;
  tipo: "Observación" | "Indicación" | "Seguimiento" | "Recordatorio interno";
  texto: string;
};

type FotografiaClinica = {
  id: number;
  fecha: string;
  profesional: string;
  tipo: string;
  observacion: string;
  tratamientoId: number | null;
  pieza: string;
  archivoNombre: string;
  url: string;
};

type SimulacionEstetica = {
  id: number;
  fecha: string;
  profesional: string;
  tipo: string;
  fotografiaId: number;
  tratamientoId: number | null;
  imagenSimuladaNombre: string;
  imagenSimuladaUrl: string;
  estado: EstadoSimulacion;
  observacion: string;
};

type AuditoriaPaciente = {
  id: number;
  usuario: string;
  accion: string;
  fecha: string;
  hora: string;
};

type Anotacion = {
  id: number;
  estudioId: number | null;
  estudioNombre: string;
  tipoMedicion: string;
  valor: string;
  observacion: string;
  fecha: string;
  profesional: string;
};

type DiagnosticoPaciente = {
  id: number;
  titulo: string;
  descripcion: string;
  pieza: string;
  profesional: string;
  observacion: string;
  estado: EstadoDiagnostico;
  fecha: string;
};

type MedicamentoReceta = {
  nombre: string;
  presentacion: string;
  via: string;
  cantidad: number;
  posologia: string;
};

type RecetaPaciente = {
  id: number;
  numero: string;
  fecha: string;
  estado: EstadoReceta;
  profesional: string;
  matricula: string;
  diagnostico: string;
  medicamentos: MedicamentoReceta[];
  indicaciones: string;
  vencimiento: string;
  /** Firma del profesional (imagen) y sello/matrícula (imagen), para la impresa y el email. */
  firmaUrl?: string;
  selloUrl?: string;
  /** Código al azar del QR de verificación (se puede cambiar; el anterior deja de servir) */
  verificacion?: string;
};

export type LineaPresupuesto = {
  descripcion: string;
  pieza: string;
  cantidad: number;
  precio: number;
  arancelId?: string;
};

export type SeguimientoPresupuesto = { fecha: string; texto: string; autor: string };
export type PresupuestoPaciente = {
  id: number;
  numero: string;
  fecha: string;
  estado: EstadoPresupuesto;
  lineas: LineaPresupuesto[];
  notas: string;
  diagnosticoId?: number | null;
  tratamientoId?: number | null;
  profesional?: string;
  descuentoPct?: number;
  planId?: string;
  validez?: string;
  enviado?: string;
  respondido?: string;
  motivoRechazo?: string;
  seguimientos?: SeguimientoPresupuesto[];
  /** Opciones A / B: presupuestos del mismo grupo que el paciente compara y elige uno */
  grupoOpciones?: string;
  opcion?: string;
  opcionNombre?: string;
  /** Último día en que se le recordó al paciente (para no insistir todos los días) */
  ultimoRecordatorio?: string;
  /** Día en que se agendaron los turnos del tratamiento aprobado */
  turnosAgendados?: string;
  /** Firma del paciente al aprobar con el enlace (imagen PNG chica) */
  firmaPaciente?: { nombre: string; imagen: string; fecha: string };
  /** Respuesta del paciente con el enlace: la clínica recibe el aviso una vez */
  respuestaPaciente?: { tipo: string; fecha: string; via?: string; avisada?: boolean; motivo?: string };
};

type TurnoPaciente = {
  id: number;
  fecha: string;
  hora: string;
  motivo: string;
  profesional: string;
  sucursal: string;
  estado: EstadoTurnoPaciente;
};

export type Movimiento = {
  id: number;
  fecha: string;
  tipo: TipoMovimiento;
  concepto: string;
  medio: string;
  monto: number;
  notas: string;
  /** Pago o cargo de un presupuesto (para ver cuánto falta cobrar de cada uno) */
  presupuestoId?: number;
  /** Cargo o cobro de un turno de la agenda (cobro rápido del día) */
  turnoId?: number;
};

type ProfesionalPaciente = {
  id: number;
  nombre: string;
  especialidad: string;
  rol: RolProfesional;
  desde: string;
};

export type TrabajoLaboratorio = {
  id: number;
  tipo: string;
  pieza: string;
  material: string;
  proveedor: string;
  fechaEnvio: string;
  fechaEntregaEstimada: string;
  estado: EstadoLaboratorio;
  costo: number;
  notas: string;
  /** Color del diente (escala VITA). */
  color?: string;
  profesional?: string;
  /** Fecha de cada cambio de estado (para el seguimiento). */
  historial?: { estado: EstadoLaboratorio; fecha: string }[];
  /** Día en que se le avisó al paciente que el trabajo llegó (para coordinar la colocación). */
  avisadoPaciente?: string;
  /** Último día en que se le reclamó al laboratorio por el atraso. */
  reclamadoEl?: string;
  /** Pruebas en boca intermedias (metal, bizcocho, enfilado…). */
  pruebas?: PruebaLaboratorio[];
  /** Veces que el trabajo volvió al laboratorio para rehacerlo o corregirlo. */
  repeticiones?: RepeticionLaboratorio[];
  /** Fotos del color, escaneos (STL), impresiones… Guardados en Cloudinary (acá solo la dirección). */
  archivos?: ArchivoLaboratorio[];
  /** Turno agendado para colocar el trabajo (fecha y hora). */
  colocacion?: { fecha: string; hora: string; profesional: string };
  /** Nota que dejó el laboratorio desde su enlace. */
  notaLaboratorio?: string;
  /** Último cambio que hizo el laboratorio desde su enlace (la clínica recibe el aviso). */
  novedadLab?: { fecha: string; texto: string; avisada?: boolean };
};

export type ArchivoLaboratorio = {
  id: number;
  nombre: string;
  url: string;
  categoria: string;
  fecha: string;
  /** Tamaño en bytes. */
  peso: number;
};
export const CATEGORIAS_ARCHIVO_LAB = ["Foto del color", "Escaneo intraoral", "Impresión / modelo", "Radiografía", "Otro"];
/** ¿Es una imagen que se puede mostrar en miniatura? */
export const esImagenLab = (a: ArchivoLaboratorio) =>
  /^data:image\//.test(a.url) || /\.(jpe?g|png|webp|heic|gif)$/i.test(a.url.split("?")[0] ?? "") || /\.(jpe?g|png|webp|heic|gif)$/i.test(a.nombre);

export type PruebaLaboratorio = {
  id: number;
  etapa: string;
  fecha: string;
  resultado: "Aprobada" | "Ajustar";
  nota: string;
};
export type RepeticionLaboratorio = {
  id: number;
  fecha: string;
  motivo: string;
  detalle: string;
  /** Va por garantía del laboratorio (sin costo para la clínica). */
  garantia: boolean;
  costoExtra: number;
  nuevaEntrega: string;
};
export const ETAPAS_PRUEBA_LAB = [
  "Prueba de metal / estructura",
  "Prueba de bizcocho",
  "Prueba de rodetes",
  "Prueba de dientes (enfilado)",
  "Prueba de cera",
  "Terminado",
];
export const MOTIVOS_REPETICION_LAB = [
  "Color",
  "Adaptación / ajuste",
  "Oclusión",
  "Fractura",
  "Forma o estética",
  "Impresión o medidas",
  "Otro",
];

/** El trabajo ya volvió del laboratorio (listo o entregado en la clínica). */
export const laboratorioLlego = (t: TrabajoLaboratorio) => t.estado === "Listo para retirar" || t.estado === "Entregado";

/** Mensaje para avisarle al paciente que su trabajo llegó y coordinar el turno de colocación. */
export function textoAvisoLaboratorio(t: TrabajoLaboratorio, paciente: string, clinica?: string) {
  const nombre = paciente.trim().split(" ")[0] || "";
  const turno = t.colocacion
    ? `Te esperamos el ${t.colocacion.fecha.split("-").reverse().join("/")} a las ${t.colocacion.hora} para colocarlo.`
    : "Respondé este mensaje y coordinamos el turno para colocarlo.";
  return `Hola${nombre ? ` ${nombre}` : ""} 👋 Ya tenemos tu ${t.tipo.toLowerCase()}${t.pieza ? ` (pieza ${t.pieza})` : ""} del laboratorio. ${turno}${clinica ? `\n\n${clinica}` : ""}`;
}

/** Mensaje para reclamarle al laboratorio un trabajo atrasado. */
export function textoReclamoLaboratorio(t: TrabajoLaboratorio, paciente: string, contacto?: string) {
  const entrega = t.fechaEntregaEstimada ? t.fechaEntregaEstimada.split("-").reverse().join("/") : "";
  return `Hola${contacto ? ` ${contacto}` : ""}, te escribimos por el trabajo de ${t.tipo}${t.pieza ? ` (pieza ${t.pieza})` : ""} del paciente ${paciente}${entrega ? `, que tenía entrega el ${entrega}` : ""}. Todavía no lo recibimos: ¿nos confirmás para cuándo lo tenés? ¡Gracias!`;
}

/* Antecedentes y alertas médicas del paciente (alergias, enfermedades, medicación…). */
export type Antecedentes = {
  alergias: string[];
  enfermedades: string[];
  medicacion: string;
  habitos: string[];
  grupoSanguineo: string;
  observaciones: string;
  actualizado: string;
};

const ANTECEDENTES_VACIOS: Antecedentes = {
  alergias: [],
  enfermedades: [],
  medicacion: "",
  habitos: [],
  grupoSanguineo: "",
  observaciones: "",
  actualizado: "",
};

const ENFERMEDADES_COMUNES = [
  "Hipertensión",
  "Diabetes",
  "Cardiopatía",
  "Trastornos de coagulación",
  "Asma",
  "Hepatitis",
  "HIV",
  "Epilepsia",
  "Tiroides",
  "Embarazo",
  "Osteoporosis / bifosfonatos",
];
const HABITOS_COMUNES = [
  "Fumador/a",
  "Bruxismo",
  "Onicofagia (se come las uñas)",
  "Respiración bucal",
  "Consumo de alcohol",
];
const ALERGIAS_SUGERIDAS = [
  "Penicilina",
  "AINES (ibuprofeno, diclofenac)",
  "Látex",
  "Anestesia local",
  "Yodo",
  "Sulfas",
];
const GRUPOS_SANGUINEOS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "0+", "0-"];

export type Registros = {
  antecedentes: Antecedentes;
  historia: Evolucion[];
  notasClinicas: NotaClinica[];
  notasVoz: NotaVoz[];
  notasRapidas: NotaRapida[];
  tratamientos: TratamientoPaciente[];
  documentos: DocumentoPaciente[];
  recetas: RecetaPaciente[];
  estudios: EstudioPaciente[];
  fotografias: FotografiaClinica[];
  simulaciones: SimulacionEstetica[];
  anotaciones: Anotacion[];
  diagnosticos: DiagnosticoPaciente[];
  presupuestos: PresupuestoPaciente[];
  turnos: TurnoPaciente[];
  cuenta: Movimiento[];
  profesionales: ProfesionalPaciente[];
  laboratorio: TrabajoLaboratorio[];
  auditoria: AuditoriaPaciente[];
  /** Periodontograma: evaluaciones con sondaje por sitio (opcional: fichas viejas no lo traen) */
  periodontograma?: EvaluacionPerio[];
  /** Fichas clínicas por especialidad (Ortodoncia, Periodoncia, Endodoncia…) */
  fichasEspecialidad?: FichaEspecialidad[];
  /** Órdenes de estudio pedidas (radiografías, tomografías…) */
  ordenesEstudio?: OrdenEstudio[];
};

export type Cambiar = <K extends keyof Registros>(
  clave: K,
  fn: (prev: Registros[K]) => Registros[K],
) => void;

export type SeccionRegistros =
  | "historia"
  | "tratamientos"
  | "documentos"
  | "recetas"
  | "estudios"
  | "presupuestos"
  | "turnos"
  | "cuenta"
  | "profesionales"
  | "laboratorio"
  | "periodontograma"
  | "especialidades";

/* Datos opcionales del contexto (paciente / clínica) para la receta digital y el resumen de estudios.
   TODO backend: completarlos desde la ficha del paciente y la configuración de la clínica. */
export type ContextoPaciente = {
  paciente?: string;
  email?: string;
  clinica?: string;
  telefono?: string;
  /** Fecha de nacimiento (AAAA-MM-DD): para los avisos por edad al recetar */
  nacimiento?: string;
  /** Id del paciente (para el enlace con el que sube sus estudios) */
  pacienteId?: number;
  /** Cobertura del paciente (obra social, prepaga…) */
  cobertura?: string | undefined;
};

const VACIO: Registros = {
  antecedentes: ANTECEDENTES_VACIOS,
  historia: [],
  notasClinicas: [],
  notasVoz: [],
  notasRapidas: [],
  tratamientos: [],
  documentos: [],
  recetas: [],
  estudios: [],
  fotografias: [],
  simulaciones: [],
  anotaciones: [],
  diagnosticos: [],
  presupuestos: [],
  turnos: [],
  cuenta: [],
  profesionales: [],
  laboratorio: [],
  auditoria: [],
};

/* ───────────── Estado por paciente ─────────────
   TODO backend: reemplazar este hook por las consultas a la API
   (GET /pacientes/:id/historia, /tratamientos, /documentos, /recetas, etc.). */

/** Fecha relativa a hoy (para que los ejemplos siempre queden al día). */
function haceDias(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Presupuestos de ejemplo de otros pacientes (para practicar el módulo de Presupuestos). */
function presupuestosDeEjemplo(): Record<number, Registros> {
  const l = (
    descripcion: string,
    precio: number,
    pieza = "",
    cantidad = 1,
    arancelId?: string,
  ): LineaPresupuesto => ({
    descripcion,
    pieza,
    cantidad,
    precio,
    ...(arancelId ? { arancelId } : {}),
  });
  const pr = (
    id: number,
    numero: string,
    dias: number,
    estado: EstadoPresupuesto,
    lineas: LineaPresupuesto[],
    extra: Partial<PresupuestoPaciente> = {},
  ): PresupuestoPaciente => ({
    id,
    numero,
    fecha: haceDias(dias),
    estado,
    lineas,
    notas: "",
    validez: haceDias(dias - 30),
    ...(estado !== "Borrador" ? { enviado: haceDias(Math.max(0, dias - 1)) } : {}),
    ...extra,
  });
  // Cargos de cuenta corriente todavía sin facturar (los toma Facturación → Por facturar).
  const cargo = (id: number, dias: number, concepto: string, monto: number): Movimiento => ({
    id,
    fecha: haceDias(dias),
    tipo: "Cargo",
    concepto,
    medio: "",
    monto,
    notas: "",
  });
  const con = (presupuestos: PresupuestoPaciente[], cuenta: Movimiento[] = []): Registros => ({
    ...VACIO,
    presupuestos,
    cuenta,
  });
  return {
    2: con([
      pr(
        1,
        "PR-0003",
        12,
        "Aprobado",
        [
          l("Implante de titanio", 650000, "46", 1, "a14"),
          l("Pilar protésico", 180000, "46", 1, "a15"),
          l("Corona de disilicato", 280000, "46", 1, "a16"),
        ],
        { profesional: "Andrés Becerra", planId: "f3", respondido: haceDias(8) },
      ),
    ]),
    3: con(
      [
        pr(
          1,
          "PR-0004",
          6,
          "Enviado",
          [
            l("Ortodoncia con brackets (tratamiento)", 480000, "", 1, "a19"),
            l("Control de ortodoncia", 35000, "", 12, "a21"),
          ],
          { profesional: "Mireya Becerra", planId: "f4" },
        ),
      ],
      [cargo(1, 6, "Consulta de ortodoncia y estudio de modelos", 35000)],
    ),
    4: con(
      [
        pr(
          1,
          "PR-0005",
          2,
          "Enviado",
          [
            l("Blanqueamiento en consultorio", 90000, "", 1, "a22"),
            l("Carilla de resina", 95000, "11", 1, "a23"),
            l("Carilla de resina", 95000, "21", 1, "a23"),
          ],
          { profesional: "Andrés Becerra", planId: "f2", descuentoPct: 5 },
        ),
      ],
      [cargo(1, 3, "Consulta y diagnóstico", 25000)],
    ),
    5: con([
      pr(
        1,
        "PR-0006",
        20,
        "Rechazado",
        [l("Alineadores invisibles (tratamiento)", 1200000, "", 1, "a20")],
        { profesional: "Mireya Becerra", motivoRechazo: "Precio", respondido: haceDias(14) },
      ),
    ]),
    6: con([
      pr(
        1,
        "PR-0007",
        1,
        "Borrador",
        [
          l("Limpieza y profilaxis", 45000, "", 1, "a4"),
          l("Restauración de resina compuesta", 72000, "36", 1, "a8"),
        ],
        { profesional: "Andrés Becerra" },
      ),
    ]),
    7: con(
      [
        pr(
          1,
          "PR-0008",
          38,
          "Enviado",
          [
            l("Extracción de tercer molar", 140000, "38", 1, "a13"),
            l("Extracción de tercer molar", 140000, "48", 1, "a13"),
          ],
          { profesional: "Andrés Becerra", planId: "f1" },
        ),
      ],
      [cargo(1, 2, "Radiografía panorámica", 18000), cargo(2, 2, "Consulta de urgencia", 30000)],
    ),
    8: con([
      pr(
        1,
        "PR-0009",
        25,
        "Aprobado",
        [
          l("Endodoncia multirradicular", 180000, "26", 1, "a10"),
          l("Corona metal-porcelana", 210000, "26", 1, "a17"),
        ],
        { profesional: "Andrés Becerra", planId: "f2", respondido: haceDias(22) },
      ),
    ]),
    9: con([
      pr(
        1,
        "PR-0010",
        45,
        "Aprobado",
        [l("Raspaje y alisado por cuadrante", 60000, "", 4, "a11")],
        { profesional: "Andrés Becerra", planId: "f2", respondido: haceDias(40) },
      ),
    ]),
  };
}

/* Periodontograma de ejemplo (solo demo): el paciente 1 llega con una evaluación cargada para que
   la boca 3D del periodontograma se vea con hallazgos. Las clínicas reales arrancan vacías. */
const sitioPerio = (ps: number | null, mg = 0, sangrado = false, placa = false) => ({ ps, mg, sangrado, placa });
const piezaPerio = (
  v: [ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>],
  p: [ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>],
  extra: { movilidad?: number; furca?: number; ausente?: boolean; implante?: boolean } = {},
) => ({ ausente: false, implante: false, movilidad: 0, furca: 0, v, p, ...extra });

const PERIODONTOGRAMA_EJEMPLO: EvaluacionPerio[] = [
  {
    id: 1726660000000,
    fecha: "2026-09-18",
    profesional: "Dra. Mireya Becerra",
    notas: "Periodontitis localizada leve-moderada (bolsa en 36). Refuerzo de higiene y control en 3 meses.",
    piezas: {
      "16": piezaPerio([sitioPerio(4, 0, false, true), sitioPerio(3), sitioPerio(3)], [sitioPerio(3), sitioPerio(3), sitioPerio(4, 0, true)]),
      "11": piezaPerio([sitioPerio(3, -1), sitioPerio(2, -1), sitioPerio(2)], [sitioPerio(2), sitioPerio(2), sitioPerio(2)]),
      "21": piezaPerio([sitioPerio(3, -1, false, true), sitioPerio(3), sitioPerio(2)], [sitioPerio(2), sitioPerio(2), sitioPerio(3)]),
      "26": piezaPerio([sitioPerio(3), sitioPerio(2), sitioPerio(3)], [sitioPerio(3), sitioPerio(3), sitioPerio(3)]),
      "36": piezaPerio([sitioPerio(6, -1, true, true), sitioPerio(4, 0, true), sitioPerio(3)], [sitioPerio(5, 0, true), sitioPerio(4), sitioPerio(3)], { movilidad: 1, furca: 1 }),
      "46": piezaPerio([sitioPerio(3), sitioPerio(3), sitioPerio(4, 0, true)], [sitioPerio(3), sitioPerio(3), sitioPerio(3)]),
      "41": piezaPerio([sitioPerio(3, -1), sitioPerio(2), sitioPerio(2)], [sitioPerio(2), sitioPerio(2), sitioPerio(2, 0, true)]),
    },
  },
];

const REGISTROS_INICIALES: Record<number, Registros> = {
  1: {
    periodontograma: PERIODONTOGRAMA_EJEMPLO,
    antecedentes: {
      alergias: ["Penicilina"],
      enfermedades: ["Hipertensión"],
      medicacion: "Losartán 50 mg por la mañana",
      habitos: ["Bruxismo"],
      grupoSanguineo: "0+",
      observaciones: "Usa placa de descanso nocturna.",
      actualizado: "2026-08-21",
    },
    historia: [
      {
        id: 1,
        fecha: "2026-08-20",
        profesional: "Dr. Andrés Becerra",
        motivo: "Restauración estética",
        pieza: "21",
        detalle:
          "Evaluación y preparación para restauración estética de pieza 21. Paciente en tratamiento.",
      },
    ],
    notasClinicas: [
      {
        id: 1,
        fecha: "2026-08-21",
        hora: "15:35",
        profesional: "Dr. Andrés Becerra",
        motivoConsulta: "Control de restauración estética",
        anamnesis: "Sin dolor espontáneo. Refiere sensibilidad leve al frío.",
        diagnostico: "Evolución favorable de pieza 21.",
        procedimiento: "Control clínico, ajuste oclusal y registro fotográfico.",
        evolucion: "Buena adaptación. Continuar indicaciones.",
        indicaciones: "Higiene habitual y evitar alimentos muy duros durante 48 h.",
        proximoControl: "2026-09-04",
        observaciones: "Revisar sensibilidad en próximo control.",
        piezas: "21",
        tratamientoId: 1,
        fotografiaIds: [1],
        estudioIds: [2],
        recetaId: 1,
        odontogramaRef: "Pieza 21",
        odontograma3DRef: "Pieza 21",
      },
      {
        id: 2,
        fecha: "2026-09-12",
        hora: "10:15",
        profesional: "Dr. Andrés Becerra",
        motivoConsulta: "Sensibilidad al masticar en sector posterior derecho",
        anamnesis: "Molestia al frío y al masticar desde hace dos semanas.",
        diagnostico: "Caries oclusal en pieza 16.",
        procedimiento: "Examen clínico, prueba de vitalidad positiva y radiografía periapical.",
        evolucion: "Pieza vital. Se planifica restauración.",
        indicaciones: "Evitar alimentos muy fríos hasta la restauración.",
        proximoControl: "2026-10-06",
        observaciones: "",
        piezas: "16",
        tratamientoId: 4,
        fotografiaIds: [],
        estudioIds: [3],
        recetaId: null,
        odontogramaRef: "Pieza 16",
        odontograma3DRef: "Pieza 16",
      },
    ],
    notasVoz: [],
    notasRapidas: [
      {
        id: 1,
        fecha: "2026-08-22",
        hora: "09:20",
        profesional: "Dra. Mireya Becerra",
        tipo: "Seguimiento",
        texto: "Confirmar control de pieza 21 antes del próximo turno.",
      },
    ],
    tratamientos: [
      {
        id: 1,
        nombre: "Restauración estética",
        pieza: "21",
        estado: "En tratamiento",
        profesional: "Dr. Andrés Becerra",
        inicio: "2026-08-20",
        notas: "Continuar tratamiento y realizar control.",
        diagnostico: "Restauración estética de pieza 21.",
        evolucion: "Adaptación favorable; pendiente control.",
        presupuestoId: 1,
        estudioIds: [2],
        fotografiaIds: [1],
        prioridad: "Alta",
        sesionesPlan: 2,
        costo: 60000,
        sesiones: [
          {
            id: 1,
            fecha: "2026-08-20",
            profesional: "Dr. Andrés Becerra",
            detalle: "Remoción de caries y restauración con resina A2.",
          },
        ],
        historial: [
          { estado: "Planificado", fecha: "2026-08-18" },
          { estado: "En tratamiento", fecha: "2026-08-20" },
        ],
      },
      {
        id: 2,
        nombre: "Endodoncia",
        pieza: "36",
        estado: "Planificado",
        profesional: "Dr. Andrés Becerra",
        inicio: "2026-10-06",
        notas: "Paciente con bruxismo: evaluar corona posterior.",
        diagnostico: "Pulpitis irreversible en pieza 36.",
        prioridad: "Media",
        sesionesPlan: 3,
        costo: 120000,
        sesiones: [],
        historial: [{ estado: "Planificado", fecha: "2026-09-25" }],
      },
      {
        id: 3,
        nombre: "Limpieza dental",
        pieza: "",
        estado: "Completado",
        profesional: "Dra. Mireya Becerra",
        inicio: "2026-07-10",
        fin: "2026-07-10",
        notas: "",
        prioridad: "Baja",
        sesionesPlan: 1,
        costo: 25000,
        sesiones: [
          {
            id: 1,
            fecha: "2026-07-10",
            profesional: "Dra. Mireya Becerra",
            detalle: "Tartrectomía y pulido. Indicaciones de higiene.",
          },
        ],
        historial: [
          { estado: "Planificado", fecha: "2026-07-01" },
          { estado: "En tratamiento", fecha: "2026-07-10" },
          { estado: "Completado", fecha: "2026-07-10" },
        ],
      },
      {
        id: 4,
        nombre: "Restauración",
        pieza: "16",
        estado: "Planificado",
        profesional: "Dr. Andrés Becerra",
        inicio: "2026-10-06",
        notas: "Resina compuesta oclusal, color A2.",
        diagnostico: "Caries oclusal en pieza 16.",
        estudioIds: [3],
        prioridad: "Media",
        sesionesPlan: 1,
        sesiones: [],
        historial: [{ estado: "Planificado", fecha: "2026-09-12" }],
      },
    ],
    documentos: [
      {
        id: 1,
        tipo: "Documento de identidad",
        categoria: "Identificación",
        estado: "Verificado",
        titulo: "DNI / Documento de identidad",
        fecha: "2026-08-02",
        archivoNombre: "",
        archivoTamano: 0,
        url: "",
        notas: "",
      },
      {
        id: 2,
        tipo: "Consentimiento informado",
        categoria: "Consentimiento",
        estado: "Firmado",
        titulo: "Consentimiento informado",
        fecha: "2026-08-02",
        archivoNombre: "",
        archivoTamano: 0,
        url: "",
        notas: "",
      },
      {
        id: 3,
        tipo: "Informe",
        categoria: "Estudio diagnóstico",
        estado: "Disponible",
        titulo: "Radiografía panorámica",
        fecha: "2026-08-15",
        archivoNombre: "",
        archivoTamano: 0,
        url: "",
        notas: "",
      },
      {
        id: 4,
        tipo: "Otro",
        categoria: "Presupuesto",
        estado: "Vigente",
        titulo: "Presupuesto tratamiento integral",
        fecha: "2026-08-12",
        archivoNombre: "",
        archivoTamano: 0,
        url: "",
        notas: "",
      },
    ],
    recetas: [
      {
        id: 1,
        numero: "RC-0001",
        fecha: "2026-08-20",
        estado: "Emitida",
        profesional: "Dr. Andrés Becerra",
        matricula: "",
        diagnostico: "Restauración estética pieza 21.",
        medicamentos: [
          {
            nombre: "Ibuprofeno",
            presentacion: "400 mg comprimidos",
            via: "Oral",
            cantidad: 1,
            posologia: "1 comprimido cada 8 horas por 3 días",
          },
        ],
        indicaciones: "Indicaciones a completar por el profesional.",
        vencimiento: "",
      },
    ],
    estudios: [
      {
        id: 1,
        tipo: "Radiografía periapical",
        fecha: "2026-08-15",
        zona: "",
        solicitante: "Dr. Andrés Becerra",
        profesional: "Dr. Andrés Becerra",
        diagnostico: "Evaluación de pieza 36.",
        observaciones: "Solicitada como control diagnóstico.",
        pieza: "36",
        archivoNombre: "",
        url: "",
        estadoInforme: "Sin informar",
        tratamientoId: null,
      },
      {
        id: 2,
        tipo: "Radiografía panorámica",
        fecha: "2026-08-15",
        zona: "",
        solicitante: "Dr. Andrés Becerra",
        profesional: "Dr. Andrés Becerra",
        diagnostico: "Sin hallazgos críticos. Se recomienda seguimiento de piezas posteriores.",
        observaciones: "Control panorámico de evolución.",
        pieza: "21, 36",
        archivoNombre: "",
        url: "",
        estadoInforme: "Informado",
        tratamientoId: null,
      },
      {
        id: 3,
        tipo: "Radiografía periapical",
        fecha: "2026-09-12",
        zona: "Sector posterior superior derecho",
        solicitante: "Dr. Andrés Becerra",
        profesional: "Dr. Andrés Becerra",
        diagnostico:
          "Radiolucidez oclusal compatible con caries en pieza 16. Sin lesión periapical.",
        observaciones: "Control previo a la restauración.",
        pieza: "16",
        archivoNombre: "",
        url: "",
        estadoInforme: "Informado",
        tratamientoId: 4,
      },
    ],
    fotografias: [
      {
        id: 1,
        fecha: "2026-08-21",
        profesional: "Dr. Andrés Becerra",
        tipo: "Sonrisa",
        observacion: "Registro previo al control estético.",
        tratamientoId: 1,
        pieza: "21",
        archivoNombre: "foto-sonrisa-demo.jpg",
        url: "",
      },
    ],
    simulaciones: [],
    anotaciones: [
      {
        id: 1,
        estudioId: 2,
        estudioNombre: "Radiografía panorámica",
        tipoMedicion: "Medición lineal",
        valor: "12.4 mm",
        observacion:
          "Se observa zona compatible con el diagnóstico registrado. Requiere seguimiento.",
        fecha: "2026-08-21",
        profesional: "Dra. Mireya Becerra",
      },
    ],
    diagnosticos: [
      {
        id: 1,
        titulo: "Diagnóstico odontológico",
        descripcion: "Lesión cariosa profunda en pieza 36 con indicación de tratamiento.",
        pieza: "36",
        profesional: "Dra. Mireya Becerra",
        observacion: "Se recomienda tratamiento y control radiográfico posterior.",
        estado: "Activo",
        fecha: "2026-08-21",
      },
      {
        id: 2,
        titulo: "Caries oclusal",
        descripcion: "Lesión cariosa en superficie oclusal de pieza 16, sin compromiso pulpar.",
        pieza: "16",
        profesional: "Dr. Andrés Becerra",
        observacion: "Sensibilidad leve al frío. Indicada restauración con resina.",
        estado: "Activo",
        fecha: "2026-09-12",
      },
    ],
    presupuestos: [
      {
        id: 1,
        numero: "PR-0001",
        fecha: "2026-08-20",
        estado: "Aprobado",
        lineas: [
          { descripcion: "Restauración estética", pieza: "21", cantidad: 1, precio: 60000 },
          { descripcion: "Control", pieza: "21", cantidad: 1, precio: 0 },
        ],
        notas: "Presupuesto asociado al tratamiento actual.",
        diagnosticoId: 1,
        tratamientoId: 1,
        profesional: "Dr. Andrés Becerra",
      },
      {
        id: 2,
        numero: "PR-0002",
        fecha: "2026-09-25",
        estado: "Enviado",
        lineas: [
          { descripcion: "Endodoncia", pieza: "36", cantidad: 1, precio: 120000 },
          { descripcion: "Corona de disilicato", pieza: "36", cantidad: 1, precio: 280000 },
        ],
        notas: "Se puede abonar en 3 cuotas sin interés.",
        tratamientoId: 2,
        profesional: "Dr. Andrés Becerra",
      },
    ],
    turnos: [], // Los turnos de Mauro Pinto están en la Agenda (agenda-store).
    cuenta: [
      {
        id: 1,
        fecha: "2026-08-20",
        tipo: "Cargo",
        concepto: "Restauración estética",
        medio: "",
        monto: 60000,
        notas: "",
      },
      {
        id: 2,
        fecha: "2026-08-20",
        tipo: "Pago",
        concepto: "Seña restauración estética",
        medio: "Transferencia",
        monto: 25000,
        notas: "",
      },
    ],
    profesionales: [
      {
        id: 1,
        nombre: "Dr. Andrés Becerra",
        especialidad: "Odontología general",
        rol: "Principal",
        desde: "2026-08-20",
      },
    ],
    laboratorio: [
      {
        id: 1,
        tipo: "Corona",
        pieza: "21",
        material: "Disilicato de litio (e.max)",
        proveedor: "ProDent Lab",
        fechaEnvio: "2026-08-21",
        fechaEntregaEstimada: "2026-08-29",
        estado: "En proceso",
        costo: 85000,
        notas: "Toma de color registrada. Pendiente de recibir del laboratorio.",
        color: "A2",
        profesional: "Mireya Becerra",
        historial: [
          { estado: "Enviado", fecha: "2026-08-21" },
          { estado: "En proceso", fecha: "2026-08-23" },
        ],
      },
      {
        id: 2,
        tipo: "Placa de descarga",
        pieza: "Arcada superior",
        material: "Acrílico",
        proveedor: "OrthoLab Argentina",
        fechaEnvio: "2026-07-10",
        fechaEntregaEstimada: "2026-07-20",
        estado: "Entregado",
        costo: 60000,
        notas: "Por bruxismo. Paciente conforme.",
        color: "",
        profesional: "Mireya Becerra",
        historial: [
          { estado: "Enviado", fecha: "2026-07-10" },
          { estado: "En proceso", fecha: "2026-07-12" },
          { estado: "Listo para retirar", fecha: "2026-07-19" },
          { estado: "Entregado", fecha: "2026-07-21" },
        ],
      },
    ],
    auditoria: [
      {
        id: 1,
        usuario: "Dr. Andrés Becerra",
        accion: "Creó una nota clínica",
        fecha: "2026-08-21",
        hora: "15:35",
      },
      {
        id: 2,
        usuario: "Dr. Andrés Becerra",
        accion: "Agregó una fotografía clínica",
        fecha: "2026-08-21",
        hora: "15:36",
      },
      {
        id: 3,
        usuario: "Dr. Andrés Becerra",
        accion: "Cargó una radiografía panorámica",
        fecha: "2026-08-15",
        hora: "11:10",
      },
      {
        id: 4,
        usuario: "Dr. Andrés Becerra",
        accion: "Creó el presupuesto PR-0001",
        fecha: "2026-08-20",
        hora: "16:10",
      },
    ],
  },
  ...presupuestosDeEjemplo(),
};

/* Los registros se comparten entre la página de Pacientes y las páginas de acceso directo del
   sidebar (Historia, Recetas, Estudios…), separados por empresa: cada clínica tiene su propia
   copia y nunca ve los datos de otra. Al conectar el backend se reemplaza por la API. */
export const storeRegistros = crearStorePorEmpresa<Record<number, Registros>>(() => REGISTROS_INICIALES, {
  persistir: "registros",
});

/** Lectura y escritura sin hooks (la usan Esther Infinity y las automatizaciones). */
/** Une los registros de dos pacientes (al juntar duplicados): todo pasa a «queda». */
export function unirRegistros(queda: number, sale: number) {
  const todos = storeRegistros.leer();
  const a = (todos[queda] ?? VACIO) as Registros;
  const b = todos[sale];
  if (!b) return;
  const unido = { ...a } as Record<string, unknown>;
  for (const [k, vb] of Object.entries(b)) {
    const va = (a as Record<string, unknown>)[k];
    if (Array.isArray(vb)) unido[k] = [...(Array.isArray(va) ? va : []), ...vb];
    else if (k === "antecedentes" && vb && typeof vb === "object") {
      const x = (va ?? {}) as Antecedentes;
      const y = vb as Antecedentes;
      const juntar = (p: string[] = [], q: string[] = []) => Array.from(new Set([...p, ...q].filter(Boolean)));
      const texto = (p = "", q = "") => (p && q && p !== q ? `${p} · ${q}` : p || q);
      unido[k] = {
        ...y,
        ...x,
        alergias: juntar(x.alergias, y.alergias),
        enfermedades: juntar(x.enfermedades, y.enfermedades),
        habitos: juntar(x.habitos, y.habitos),
        medicacion: texto(x.medicacion, y.medicacion),
        observaciones: texto(x.observaciones, y.observaciones),
        grupoSanguineo: x.grupoSanguineo || y.grupoSanguineo,
      };
    } else if (va === undefined || va === null || (typeof va === "object" && !Array.isArray(va) && !Object.keys(va as object).length))
      unido[k] = vb;
  }
  const { [sale]: _fuera, ...resto } = todos;
  storeRegistros.poner({ ...resto, [queda]: unido as Registros });
}

export function leerRegistros(): Record<number, Registros> {
  return storeRegistros.leer();
}
export function cambiarRegistro<K extends keyof Registros>(
  id: number,
  clave: K,
  fn: (prev: Registros[K]) => Registros[K],
) {
  const todos = storeRegistros.leer();
  const actual = { ...VACIO, ...todos[id] } as Registros;
  storeRegistros.poner({ ...todos, [id]: { ...actual, [clave]: fn(actual[clave]) } as Registros });
}

/** Registros de todos los pacientes de la empresa activa (lo usan las alertas de Notificaciones). */
export function useTodosLosRegistros(): Record<number, Registros> {
  return storeRegistros.usar();
}

export function useRegistrosPacientes() {
  const porPaciente = storeRegistros.usar();

  // Completo siempre (una ficha que llega a medias, ej. un estudio subido por el paciente, no rompe)
  const de = (id: number): Registros => (porPaciente[id] ? ({ ...VACIO, ...porPaciente[id] } as Registros) : VACIO);

  function cambiar<K extends keyof Registros>(
    id: number,
    clave: K,
    fn: (prev: Registros[K]) => Registros[K],
  ) {
    const todos = storeRegistros.leer();
    const actual = { ...VACIO, ...todos[id] } as Registros;
    const siguiente = { ...actual, [clave]: fn(actual[clave]) } as Registros;
    storeRegistros.poner({ ...todos, [id]: siguiente });
  }

  const quitar = (id: number) => {
    const { [id]: _borrado, ...resto } = storeRegistros.leer();
    storeRegistros.poner(resto);
  };

  return { de, cambiar, quitar };
}

/* ───────────── Utilidades ───────────── */

function hoyISO() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function formatearFecha(iso: string) {
  return iso ? iso.split("-").reverse().join("/") : "";
}

function formatearMonto(n: number) {
  return `$\u00a0${n.toLocaleString("es-AR")}`;
}

function formatearTamano(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

function esImagen(nombre: string) {
  return /\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(nombre);
}

function escapar(t: string) {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ───────────── Estilos ───────────── */

// Tarjetas de la ficha: borde con degradé, sombra violeta suave y elevación al pasar el mouse
const ITEM =
  "relative overflow-hidden rounded-[20px] border border-transparent p-3.5 shadow-[0_14px_32px_-24px_rgba(76,29,149,0.55)] transition-all duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-24px_rgba(76,29,149,0.6)]";

const ESTUDIO_ITEM =
  "relative overflow-hidden rounded-[22px] border border-transparent shadow-[0_16px_36px_-26px_rgba(76,29,149,0.6)] transition-all duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-1 hover:shadow-[0_26px_50px_-26px_rgba(76,29,149,0.65)]";

// Campos de los formularios: más altos, redondeados y con foco violeta suave
const INPUT =
  "h-11 w-full rounded-xl border border-primary/15 bg-card px-3.5 text-sm shadow-[inset_0_1px_2px_rgba(76,29,149,0.05)] outline-none transition placeholder:text-muted-foreground/70 hover:border-primary/30 focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

const TEXTAREA =
  "min-h-20 w-full resize-y rounded-xl border border-primary/15 bg-card px-3.5 py-2.5 text-sm shadow-[inset_0_1px_2px_rgba(76,29,149,0.05)] outline-none transition placeholder:text-muted-foreground/70 hover:border-primary/30 focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

const BTN_PRIMARIO =
  "btn-ce focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2";

const BTN_SECUNDARIO =
  "btn-ce-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2";

const CIRCULO_ICONO =
  "grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary/20 via-fuchsia-500/12 to-primary/[0.04] text-primary ring-1 ring-primary/20 shadow-[0_8px_18px_-10px_rgba(124,58,237,0.55),inset_0_1px_0_rgba(255,255,255,0.6)]";

type Tono = "primary" | "verde" | "ambar" | "rojo" | "gris";

const TONOS: Record<Tono, string> = {
  primary: "bg-primary/10 text-primary",
  verde: "bg-emerald-100 text-emerald-700",
  ambar: "bg-amber-100 text-amber-700",
  rojo: "bg-destructive/10 text-destructive",
  gris: "bg-muted text-muted-foreground",
};

const TONO_TRATAMIENTO: Record<EstadoTratamiento, Tono> = {
  Pendiente: "ambar",
  Planificado: "gris",
  "En tratamiento": "primary",
  Completado: "verde",
  Finalizado: "verde",
  Cancelado: "rojo",
};
const TONO_PRESUPUESTO: Record<EstadoPresupuesto, Tono> = {
  Borrador: "gris",
  Enviado: "ambar",
  Aprobado: "verde",
  Rechazado: "rojo",
};
const TONO_TURNO: Record<EstadoTurnoPaciente, Tono> = {
  Pendiente: "ambar",
  Confirmado: "primary",
  Atendido: "verde",
  Cancelado: "rojo",
};
const TONO_RECETA: Record<EstadoReceta, Tono> = {
  Borrador: "gris",
  Emitida: "primary",
  Dispensada: "verde",
  Anulada: "rojo",
};
const TONO_MOVIMIENTO: Record<TipoMovimiento, Tono> = {
  Cargo: "ambar",
  Pago: "verde",
  "Nota de crédito": "primary",
};
const TONO_INFORME: Record<EstadoInforme, Tono> = {
  "Sin informar": "ambar",
  Informado: "verde",
};
const TONO_DIAGNOSTICO: Record<EstadoDiagnostico, Tono> = {
  Activo: "primary",
  Resuelto: "verde",
};
const TONO_LABORATORIO: Record<EstadoLaboratorio, Tono> = {
  Enviado: "ambar",
  "En proceso": "primary",
  "Listo para retirar": "verde",
  Entregado: "gris",
};

/* ───────────── Piezas comunes ───────────── */

function Badge({ tono = "gris", children }: { tono?: Tono; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-black/[0.04] ${TONOS[tono]}`}>
      {children}
    </span>
  );
}

function Encabezado({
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
      <span aria-hidden className="pointer-events-none absolute -left-10 -top-14 size-40 rounded-full bg-primary/10 blur-3xl" />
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

function EstadoVacio({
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
          <span aria-hidden className="ce-esther-halo absolute -inset-2 rounded-full bg-gradient-to-br from-primary/25 to-fuchsia-400/25 blur-xl" />
          <span aria-hidden className="absolute -inset-1.5 rounded-full border border-dashed border-primary/25" />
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
function RegistroLegal({ r }: { r: ProteccionLegal }) {
  if (!r.correcciones?.length && !r.anulada) return null;
  return (
    <div className="mt-2 space-y-1.5">
      {r.anulada && (
        <p className="rounded-lg border border-rose-300/60 bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-800 dark:bg-rose-500/10 dark:text-rose-300">
          <b>Anulada</b> el {formatearFecha(r.anulada.fecha.slice(0, 10))} por {r.anulada.autor}: {r.anulada.motivo}
        </p>
      )}
      {(r.correcciones ?? []).map((c, i) => (
        <p
          key={i}
          className="rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <b>Corrección</b> del {formatearFecha(c.fecha.slice(0, 10))} · {c.autor}: <span className="whitespace-pre-line">{c.texto}</span>
        </p>
      ))}
    </div>
  );
}

function AccionesLegales({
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
            placeholder={modo === "corregir" ? "Qué se corrige o agrega…" : "Motivo de la anulación (ej: cargada en el paciente equivocado)"}
            className={TEXTAREA}
          />
          <div className="mt-1.5 flex justify-end gap-1.5">
            <button type="button" onClick={() => { setModo(""); setTexto(""); }} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-primary/5">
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
function auditarLegal(cambiar: Cambiar, usuario: string, accion: string) {
  const ahora = new Date();
  cambiar("auditoria", (prev) => [
    ...prev,
    { id: Date.now(), usuario, accion, fecha: hoyISO(), hora: ahora.toTimeString().slice(0, 5) },
  ]);
}

function BotonBorrar({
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

function BotonMini({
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

function Modal({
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
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary via-fuchsia-500 to-pink-400" />
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-gradient-to-br from-primary/12 to-fuchsia-400/12 blur-3xl" />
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

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-semibold text-foreground/80">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </label>
  );
}

function SelectField({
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

function SelectId({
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

function ControlesZoom({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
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

function Acciones({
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
function useProfesionales() {
  return useProfesionalesClinica();
}

function Datalists() {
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
        {[...new Set([...medsPropios.map((m) => m.nombre), ...vademecumDe(paisDl).map((m) => m.nombre)])].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </>
  );
}

type PropsSeccion = {
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  contexto?: ContextoPaciente | undefined;
  onSeccion?: (s: SeccionRegistros) => void;
};

/* ───────────── Historia clínica ───────────── */

function EvolucionForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (e: Omit<Evolucion, "id">) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const [profesional, setProfesional] = useState("");
  const [motivo, setMotivo] = useState("");
  const [pieza, setPieza] = useState("");
  const [detalle, setDetalle] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha,
      profesional: profesional.trim(),
      motivo: motivo.trim(),
      pieza: pieza.trim(),
      detalle: detalle.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <ElegirPlantilla
        actual={{ motivo, detalle }}
        onUsar={(p) => {
          setMotivo(p.motivo);
          const texto = [p.detalle, p.indicaciones ? `Indicaciones: ${p.indicaciones}` : "", p.proximoControl ? `Próximo control: ${p.proximoControl}` : ""]
            .filter(Boolean)
            .join("\n\n");
          setDetalle((d) => (d.trim() ? `${d.trim()}\n\n${texto}` : texto));
        }}
      />
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha *">
          <input
            required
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
            placeholder="Nombre del profesional"
          />
        </Field>
        <Field label="Motivo de consulta *">
          <input
            autoFocus
            required
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className={INPUT}
            placeholder="Ej: Control, dolor, urgencia"
          />
        </Field>
        <Field label="Pieza dental">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 26"
          />
        </Field>
      </div>
      <Field label="Evolución / detalle *">
        <textarea
          required
          rows={4}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          className={TEXTAREA}
          placeholder="Qué se hizo, indicaciones, observaciones…"
        />
      </Field>
      <Acciones etiqueta="Guardar evolución" onCancel={onCancel} />
    </form>
  );
}

function NotaClinicaForm({
  initial,
  tratamientos,
  estudios,
  fotografias,
  recetas,
  onSubmit,
  onCancel,
}: {
  initial?: NotaClinica | undefined;
  tratamientos: TratamientoPaciente[];
  estudios: EstudioPaciente[];
  fotografias: FotografiaClinica[];
  recetas: RecetaPaciente[];
  onSubmit: (nota: Omit<NotaClinica, "id">) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(initial?.fecha ?? hoyISO());
  const [hora, setHora] = useState(initial?.hora ?? new Date().toTimeString().slice(0, 5));
  const [profesional, setProfesional] = useState(initial?.profesional ?? "");
  const [motivoConsulta, setMotivoConsulta] = useState(initial?.motivoConsulta ?? "");
  const [anamnesis, setAnamnesis] = useState(initial?.anamnesis ?? "");
  const [diagnostico, setDiagnostico] = useState(initial?.diagnostico ?? "");
  const [procedimiento, setProcedimiento] = useState(initial?.procedimiento ?? "");
  const [evolucion, setEvolucion] = useState(initial?.evolucion ?? "");
  const [indicaciones, setIndicaciones] = useState(initial?.indicaciones ?? "");
  const [proximoControl, setProximoControl] = useState(initial?.proximoControl ?? "");
  const [observaciones, setObservaciones] = useState(initial?.observaciones ?? "");
  const [piezas, setPiezas] = useState(initial?.piezas ?? "");
  const [tratamientoId, setTratamientoId] = useState<number | null>(initial?.tratamientoId ?? null);
  const [recetaId, setRecetaId] = useState<number | null>(initial?.recetaId ?? null);
  const [odontogramaRef, setOdontogramaRef] = useState(initial?.odontogramaRef ?? "");
  const [odontograma3DRef, setOdontograma3DRef] = useState(initial?.odontograma3DRef ?? "");
  const [fotografiaIds, setFotografiaIds] = useState<number[]>(initial?.fotografiaIds ?? []);
  const [estudioIds, setEstudioIds] = useState<number[]>(initial?.estudioIds ?? []);

  const toggleId = (ids: number[], id: number, setIds: (v: number[]) => void) =>
    setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha,
      hora,
      profesional: profesional.trim(),
      motivoConsulta: motivoConsulta.trim(),
      anamnesis: anamnesis.trim(),
      diagnostico: diagnostico.trim(),
      procedimiento: procedimiento.trim(),
      evolucion: evolucion.trim(),
      indicaciones: indicaciones.trim(),
      proximoControl,
      observaciones: observaciones.trim(),
      piezas: piezas.trim(),
      tratamientoId,
      fotografiaIds,
      estudioIds,
      recetaId,
      odontogramaRef: odontogramaRef.trim(),
      odontograma3DRef: odontograma3DRef.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-3">
      <ElegirPlantilla
        actual={{ motivo: motivoConsulta, detalle: procedimiento, indicaciones }}
        onUsar={(p) => {
          setMotivoConsulta(p.motivo);
          setProcedimiento((d) => (d.trim() ? `${d.trim()}\n\n${p.detalle}` : p.detalle));
          if (p.indicaciones) setIndicaciones(p.indicaciones);
          // «En 6 meses» → la fecha del próximo control
          const f = fechaDesdeTexto(p.proximoControl);
          if (f) setProximoControl(f);
        }}
      />
      <div className="rounded-xl border border-primary/10 bg-primary/[0.035] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary">
          <ClipboardList className="size-4" /> Registro clínico
        </div>
        <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-3">
          <Field label="Fecha *">
            <input
              required
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Hora *">
            <input
              required
              type="time"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              className={INPUT}
            />
          </Field>
          <Field label="Profesional *">
            <input
              required
              list="dl-profesionales"
              value={profesional}
              onChange={(e) => setProfesional(e.target.value)}
              className={INPUT}
              placeholder="Profesional"
            />
          </Field>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Motivo de consulta *">
          <input
            required
            value={motivoConsulta}
            onChange={(e) => setMotivoConsulta(e.target.value)}
            className={INPUT}
            placeholder="Control, dolor, urgencia…"
          />
        </Field>
        <Field label="Dientes / piezas">
          <input
            value={piezas}
            onChange={(e) => setPiezas(e.target.value)}
            className={INPUT}
            placeholder="Ej: 16, 21, 36"
          />
        </Field>
      </div>

      <Field label="Anamnesis">
        <textarea
          rows={2}
          value={anamnesis}
          onChange={(e) => setAnamnesis(e.target.value)}
          className={TEXTAREA}
          placeholder="Antecedentes y relato del paciente…"
        />
      </Field>
      <Field label="Diagnóstico">
        <textarea
          rows={2}
          value={diagnostico}
          onChange={(e) => setDiagnostico(e.target.value)}
          className={TEXTAREA}
          placeholder="Diagnóstico clínico…"
        />
      </Field>
      <Field label="Procedimiento realizado">
        <textarea
          rows={2}
          value={procedimiento}
          onChange={(e) => setProcedimiento(e.target.value)}
          className={TEXTAREA}
          placeholder="Procedimientos realizados durante la consulta…"
        />
      </Field>
      <Field label="Evolución">
        <textarea
          rows={2}
          value={evolucion}
          onChange={(e) => setEvolucion(e.target.value)}
          className={TEXTAREA}
          placeholder="Respuesta y evolución…"
        />
      </Field>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Indicaciones">
          <textarea
            rows={2}
            value={indicaciones}
            onChange={(e) => setIndicaciones(e.target.value)}
            className={TEXTAREA}
            placeholder="Indicaciones al paciente…"
          />
        </Field>
        <Field label="Observaciones">
          <textarea
            rows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className={TEXTAREA}
            placeholder="Observaciones internas…"
          />
        </Field>
      </div>
      <Field label="Próximo control">
        <input
          type="date"
          value={proximoControl}
          onChange={(e) => setProximoControl(e.target.value)}
          className={INPUT}
        />
      </Field>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Tratamiento relacionado">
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
        <Field label="Receta relacionada">
          <SelectId
            value={recetaId}
            onChange={setRecetaId}
            opciones={recetas.map((r) => ({ id: r.id, label: `${r.numero} · ${r.fecha}` }))}
            placeholder="Sin vincular"
          />
        </Field>
        <Field label="Referencia odontograma">
          <input
            value={odontogramaRef}
            onChange={(e) => setOdontogramaRef(e.target.value)}
            className={INPUT}
            placeholder="Ej: pieza 16 / restauración"
          />
        </Field>
        <Field label="Referencia odontograma 3D">
          <input
            value={odontograma3DRef}
            onChange={(e) => setOdontograma3DRef(e.target.value)}
            className={INPUT}
            placeholder="Ej: FDI 16"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Fotografías relacionadas">
          <div className="max-h-28 overflow-y-auto rounded-lg border border-border bg-background p-2 text-xs">
            {fotografias.length === 0 ? (
              <span className="text-muted-foreground">Sin fotografías clínicas.</span>
            ) : (
              fotografias.map((f) => (
                <label key={f.id} className="flex cursor-pointer items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={fotografiaIds.includes(f.id)}
                    onChange={() => toggleId(fotografiaIds, f.id, setFotografiaIds)}
                  />
                  <span>
                    {f.tipo} · {formatearFecha(f.fecha)}
                  </span>
                </label>
              ))
            )}
          </div>
        </Field>
        <Field label="Estudios relacionados">
          <div className="max-h-28 overflow-y-auto rounded-lg border border-border bg-background p-2 text-xs">
            {estudios.length === 0 ? (
              <span className="text-muted-foreground">Sin estudios.</span>
            ) : (
              estudios.map((e) => (
                <label key={e.id} className="flex cursor-pointer items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={estudioIds.includes(e.id)}
                    onChange={() => toggleId(estudioIds, e.id, setEstudioIds)}
                  />
                  <span>
                    {e.tipo} · {formatearFecha(e.fecha)}
                  </span>
                </label>
              ))
            )}
          </div>
        </Field>
      </div>
      <Acciones
        etiqueta={initial ? "Guardar cambios" : "Guardar nota clínica"}
        onCancel={onCancel}
      />
    </form>
  );
}

export function NotaVozRecorder({
  profesional,
  onSave,
  onToast,
}: {
  profesional: string;
  onSave: (nota: Omit<NotaVoz, "id">) => void;
  onToast: (msg: string) => void;
}) {
  /* Graba, pasa el audio a texto al instante (servidor de IA) y guarda el audio dentro de la
     ficha (queda aunque se recargue la página). Funciona igual en el demo y en la clínica. */
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const blobRef = useRef<Blob | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const corteRef = useRef<number | null>(null);
  const [grabando, setGrabando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [duracion, setDuracion] = useState(0);
  const [transcribiendo, setTranscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [sinTexto, setSinTexto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const intervaloRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (intervaloRef.current) window.clearInterval(intervaloRef.current);
      if (corteRef.current) window.clearTimeout(corteRef.current);
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const transcribir = async (blob: Blob) => {
    setTranscribiendo(true);
    setSinTexto(false);
    const t = await audioATexto(blob);
    setTranscribiendo(false);
    if (t) setTexto(t);
    else setSinTexto(true);
  };

  const iniciar = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onToast("La grabación de voz no está disponible en este navegador");
      return;
    }
    try {
      setPreparando(true);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        blobRef.current = blob;
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        const seconds = startedAtRef.current
          ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
          : 1;
        setDuracion(seconds);
        stream.getTracks().forEach((track) => track.stop());
        void transcribir(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setDuracion(0);
      setTexto("");
      setSinTexto(false);
      setGrabando(true);
      setPreparando(false);
      intervaloRef.current = window.setInterval(() => {
        if (startedAtRef.current)
          setDuracion(Math.round((Date.now() - startedAtRef.current) / 1000));
      }, 500);
      // Tope de 3 minutos por nota (para que el audio entre en la ficha)
      corteRef.current = window.setTimeout(() => detener(), 180_000);
    } catch {
      setPreparando(false);
      onToast("No se pudo acceder al micrófono. Habilitalo en el navegador y probá de nuevo.");
    }
  };

  const detener = () => {
    if (!recorderRef.current) return;
    recorderRef.current.stop();
    recorderRef.current = null;
    setGrabando(false);
    if (intervaloRef.current) window.clearInterval(intervaloRef.current);
    if (corteRef.current) window.clearTimeout(corteRef.current);
    intervaloRef.current = null;
  };

  const guardar = async () => {
    const blob = blobRef.current;
    if (!blob || !audioUrl) return;
    setGuardando(true);
    // El audio va a Cloudinary (nunca a la base de datos). Si no se puede subir, queda la transcripción.
    let url = "";
    try {
      url = await guardarArchivo(blob, { nombre: "nota-de-voz.webm" });
    } catch {
      url = "";
    }
    setGuardando(false);
    onSave({
      fecha: hoyISO(),
      hora: new Date().toTimeString().slice(0, 5),
      profesional: profesional || "Profesional actual",
      duracionSegundos: duracion,
      audioUrl: url,
      transcripcion: texto.trim(),
      estadoTranscripcion: texto.trim() ? "Transcrita" : "Sin transcripción",
    });
    setAudioUrl("");
    setTexto("");
    setDuracion(0);
    blobRef.current = null;
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.055] via-card to-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Nota de voz clínica</p>
            <p className="text-xs text-muted-foreground">
              Hablá como si se lo contaras a un colega. Esther lo pasa a texto y arma la nota clínica.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${grabando ? "animate-pulse bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}
          >
            {grabando ? "● Grabando" : transcribiendo ? "Pasando a texto…" : "Listo"}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!grabando ? (
            <button type="button" disabled={preparando || transcribiendo} onClick={iniciar} className={BTN_PRIMARIO}>
              <Mic className="size-4" />{" "}
              {preparando ? "Preparando micrófono…" : audioUrl ? "Grabar de nuevo" : "Iniciar grabación"}
            </button>
          ) : (
            <button
              type="button"
              onClick={detener}
              className={`${BTN_SECUNDARIO} text-destructive hover:border-destructive/40`}
            >
              <Square className="size-3.5" /> Terminar
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-2 text-xs tabular-nums">
            <Clock3 className="size-3.5 text-primary" /> {Math.floor(duracion / 60)}:
            {String(duracion % 60).padStart(2, "0")}
          </span>
        </div>
      </div>
      {audioUrl && (
        <div className="space-y-2 rounded-xl border border-border bg-background p-3">
          <audio controls src={audioUrl} className="w-full" />
          {transcribiendo ? (
            <p className="animate-pulse text-xs text-muted-foreground">Esther está pasando tu audio a texto…</p>
          ) : (
            <label className="block">
              <span className="text-[11px] font-semibold text-muted-foreground">Lo que dictaste (podés corregirlo)</span>
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={3}
                placeholder={sinTexto ? "No se pudo pasar a texto: podés escribirlo acá o guardar solo el audio." : ""}
                className="mt-1 w-full resize-none rounded-xl border border-primary/15 bg-card px-3 py-2 text-sm outline-none"
              />
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <BotonMini
              icon={Check}
              label={guardando ? "Guardando…" : texto.trim() ? "Guardar y armar nota" : "Guardar nota de voz"}
              onClick={() => void guardar()}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function NotaRapidaForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (n: Omit<NotaRapida, "id">) => void;
  onCancel: () => void;
}) {
  const [tipo, setTipo] = useState<NotaRapida["tipo"]>("Observación");
  const [texto, setTexto] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha: hoyISO(),
      hora: new Date().toTimeString().slice(0, 5),
      profesional: "",
      tipo,
      texto: texto.trim(),
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Tipo">
        <SelectField
          value={tipo}
          onChange={(v) => setTipo(v as NotaRapida["tipo"])}
          options={["Observación", "Indicación", "Seguimiento", "Recordatorio interno"]}
        />
      </Field>
      <Field label="Nota *">
        <textarea
          autoFocus
          required
          rows={5}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={TEXTAREA}
          placeholder="Escribí una nota breve para el equipo…"
        />
      </Field>
      <Acciones etiqueta="Guardar nota rápida" onCancel={onCancel} />
    </form>
  );
}

function NotasClinicasPanel({ datos, cambiar, onToast }: PropsSeccion) {
  const { usuario: usuarioNotas } = useSesion();
  // Notas de voz (grabación y transcripción): solo en planes con IA (Plus y Enterprise).
  const conIA = useConIA();
  const [abierto, setAbierto] = useState(false);
  const [vozAbierta, setVozAbierta] = useState(false);
  const [rapidaAbierta, setRapidaAbierta] = useState(false);
  const [editarId, setEditarId] = useState<number | null>(null);
  const [filtroFecha, setFiltroFecha] = useState("");
  const [filtroProfesional, setFiltroProfesional] = useState("");

  const notas = [...datos.notasClinicas]
    .filter((n) => !filtroFecha || n.fecha === filtroFecha)
    .filter(
      (n) =>
        !filtroProfesional || n.profesional.toLowerCase().includes(filtroProfesional.toLowerCase()),
    )
    .sort((a, b) => `${b.fecha}${b.hora}${b.id}`.localeCompare(`${a.fecha}${a.hora}${a.id}`));
  const editar = datos.notasClinicas.find((n) => n.id === editarId) ?? null;

  const guardar = (nota: Omit<NotaClinica, "id">) => {
    if (editar) {
      cambiar("notasClinicas", (prev) =>
        prev.map((n) => (n.id === editar.id ? { ...editar, ...nota, id: editar.id } : n)),
      );
      onToast("Nota clínica actualizada");
    } else {
      cambiar("notasClinicas", (prev) => [
        ...prev,
        { ...nota, id: Date.now(), creada: new Date().toISOString(), autor: usuarioNotas?.nombre ?? "" },
      ]);
      onToast("Nota clínica guardada");
    }
    setAbierto(false);
    setEditarId(null);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <div
          className={`rounded-2xl border border-primary/10 bg-card p-3 shadow-sm ${conIA ? "lg:col-span-2" : "lg:col-span-3"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">Notas clínicas</p>
              <p className="text-xs text-muted-foreground">
                Registro clínico completo, editable y vinculado al resto de la ficha.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {conIA && (
                <BotonMini icon={Mic} label="Nota de voz" onClick={() => setVozAbierta(true)} />
              )}
              <BotonMini
                icon={Plus}
                label="Nota clínica"
                onClick={() => {
                  setEditarId(null);
                  setAbierto(true);
                }}
              />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Field label="Filtrar por fecha">
              <input
                type="date"
                value={filtroFecha}
                onChange={(e) => setFiltroFecha(e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Filtrar por profesional">
              <input
                value={filtroProfesional}
                onChange={(e) => setFiltroProfesional(e.target.value)}
                className={INPUT}
                placeholder="Buscar profesional"
              />
            </Field>
          </div>
        </div>
        {conIA && (
        <div className="rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.06] to-card p-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            Notas de voz
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            <Badge tono="primary">Grabar</Badge>
            <span>→</span>
            <Badge tono="primary">Escuchar</Badge>
            <span>→</span>
            <Badge tono="verde">Guardar en la ficha</Badge>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Grabá una nota de voz y queda guardada en la ficha para escucharla cuando quieras.
          </p>
        </div>
        )}
      </div>

      {notas.length === 0 ? (
        <EstadoVacio
          icon={ClipboardList}
          titulo="Sin notas clínicas"
          texto="Registrá la primera consulta clínica o ajustá los filtros."
        />
      ) : (
        <ul className="space-y-2.5">
          {notas.map((n) => (
            <li key={n.id} className={ITEM}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm font-semibold ${n.anulada ? "text-muted-foreground line-through" : ""}`}>{n.motivoConsulta}</p>
                    {n.piezas && <Badge tono="primary">Pieza {n.piezas}</Badge>}
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {formatearFecha(n.fecha)} · {n.hora}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {n.profesional || "Profesional"}
                  </p>
                </div>
                <div className="flex items-start gap-1">
                  {/* Pasadas 24 h ya no se edita: se corrige o se anula (protección legal) */}
                  {!protegido(n) && (
                    <BotonMini
                      icon={PencilLine}
                      label="Editar"
                      onClick={() => {
                        setEditarId(n.id);
                        setAbierto(true);
                      }}
                    />
                  )}
                  <AccionesLegales
                    r={n}
                    etiqueta="Eliminar nota clínica"
                    onBorrar={() => {
                      cambiar("notasClinicas", (prev) => prev.filter((x) => x.id !== n.id));
                      onToast("Nota clínica eliminada");
                    }}
                    onCorregir={(c) => {
                      cambiar("notasClinicas", (prev) => prev.map((x) => (x.id === n.id ? { ...x, correcciones: [...(x.correcciones ?? []), c] } : x)));
                      auditarLegal(cambiar, c.autor, `Corrigió la nota clínica del ${formatearFecha(n.fecha)} (${n.motivoConsulta})`);
                      onToast("Corrección agregada");
                    }}
                    onAnular={(a) => {
                      cambiar("notasClinicas", (prev) => prev.map((x) => (x.id === n.id ? { ...x, anulada: a } : x)));
                      auditarLegal(cambiar, a.autor, `Anuló la nota clínica del ${formatearFecha(n.fecha)} (${n.motivoConsulta}): ${a.motivo}`);
                      onToast("Nota anulada (queda registrada)");
                    }}
                  />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ["Anamnesis", n.anamnesis],
                  ["Diagnóstico", n.diagnostico],
                  ["Procedimiento", n.procedimiento],
                  ["Evolución", n.evolucion],
                  ["Indicaciones", n.indicaciones],
                  ["Observaciones", n.observaciones],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-lg border border-border bg-background/70 p-2"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {label}
                      </p>
                      <p className={`mt-0.5 whitespace-pre-line text-xs ${n.anulada ? "line-through opacity-70" : ""}`}>{value}</p>
                    </div>
                  ))}
              </div>
              <RegistroLegal r={n} />
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                {n.tratamientoId && <Badge tono="primary">Tratamiento vinculado</Badge>}
                {n.estudioIds.length > 0 && (
                  <Badge tono="gris">{n.estudioIds.length} estudio(s)</Badge>
                )}
                {n.fotografiaIds.length > 0 && (
                  <Badge tono="gris">{n.fotografiaIds.length} foto(s)</Badge>
                )}
                {n.recetaId && <Badge tono="gris">Receta vinculada</Badge>}
                {n.proximoControl && (
                  <Badge tono="ambar">Control {formatearFecha(n.proximoControl)}</Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {conIA && datos.notasVoz.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Notas de voz guardadas</p>
          {datos.notasVoz.map((v) => (
            <div key={v.id} className={ITEM}>
              <div className="flex flex-wrap items-center gap-2">
                <Mic className="size-4 text-primary" />
                <span className="text-sm font-semibold">
                  {formatearFecha(v.fecha)} · {v.hora}
                </span>
                <Badge tono="gris">{v.estadoTranscripcion}</Badge>
                {v.piezas && <Badge tono="primary">Pieza {v.piezas}</Badge>}
                <span className="text-[11px] text-muted-foreground">
                  {v.profesional} · {v.duracionSegundos}s
                </span>
              </div>
              <audio className="mt-2 w-full" controls src={v.audioUrl} />
            </div>
          ))}
        </div>
      )}

      <div className="card-grad p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Notas rápidas</p>
            <p className="text-xs text-muted-foreground">
              Observaciones, indicaciones y recordatorios internos.
            </p>
          </div>
          <BotonMini icon={Plus} label="Nueva" onClick={() => setRapidaAbierta(true)} />
        </div>
        {datos.notasRapidas.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">Sin notas rápidas.</p>
        ) : (
          <div className="mt-2 grid grid-cols-1 gap-2 @2xl:grid-cols-2">
            {datos.notasRapidas.map((n) => (
              <div key={n.id} className="rounded-xl border border-border bg-background p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tono="primary">{n.tipo}</Badge>
                  <span className="shrink-0 whitespace-nowrap text-[10px] text-muted-foreground">
                    {formatearFecha(n.fecha)} · {n.hora}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-xs">{n.texto}</p>
                <div className="mt-1 flex justify-end">
                  <BotonBorrar
                    compacto
                    etiqueta="Eliminar nota rápida"
                    onClick={() => {
                      if (!window.confirm("¿Eliminar esta nota rápida?")) return;
                      cambiar("notasRapidas", (prev) => prev.filter((x) => x.id !== n.id));
                      onToast("Nota rápida eliminada");
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {abierto && (
        <Modal
          title={editar ? "Consultar / editar nota clínica" : "Nueva nota clínica"}
          onClose={() => {
            setAbierto(false);
            setEditarId(null);
          }}
          ancho="max-w-3xl"
        >
          <NotaClinicaForm
            initial={editar ?? undefined}
            tratamientos={datos.tratamientos}
            estudios={datos.estudios}
            fotografias={datos.fotografias}
            recetas={datos.recetas}
            onCancel={() => {
              setAbierto(false);
              setEditarId(null);
            }}
            onSubmit={guardar}
          />
        </Modal>
      )}
      {vozAbierta && (
        <Modal title="Nota de voz" onClose={() => setVozAbierta(false)}>
          {/* Solo se abre desde el botón, que existe únicamente en planes con IA. */}
          <NotaVozRecorder
            profesional={datos.profesionales[0]?.nombre ?? ""}
            onToast={onToast}
            onSave={(nota) => {
              cambiar("notasVoz", (prev) => [...prev, { ...nota, id: Date.now() }]);
              setVozAbierta(false);
              onToast("Nota de voz guardada");
            }}
          />
        </Modal>
      )}
      {rapidaAbierta && (
        <Modal title="Nueva nota rápida" onClose={() => setRapidaAbierta(false)}>
          <NotaRapidaForm
            onCancel={() => setRapidaAbierta(false)}
            onSubmit={(nota) => {
              cambiar("notasRapidas", (prev) => [
                ...prev,
                { ...nota, id: Date.now(), profesional: datos.profesionales[0]?.nombre ?? "" },
              ]);
              setRapidaAbierta(false);
              onToast("Nota rápida guardada");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Antecedentes y alertas médicas ───────────── */

function ChipsSeleccion({
  opciones,
  seleccion,
  onCambiar,
  tono,
}: {
  opciones: string[];
  seleccion: string[];
  onCambiar: (v: string[]) => void;
  tono: "rojo" | "ambar" | "primary";
}) {
  const activo =
    tono === "rojo"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : tono === "ambar"
        ? "border-amber-400/50 bg-amber-50 text-amber-800"
        : "border-primary/40 bg-primary/10 text-primary";
  return (
    <div className="flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const on = seleccion.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onCambiar(on ? seleccion.filter((x) => x !== o) : [...seleccion, o])}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              on
                ? activo
                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {on && <Check className="size-3" />}
            {o}
          </button>
        );
      })}
    </div>
  );
}

function AntecedentesForm({
  inicial,
  onSubmit,
  onCancel,
}: {
  inicial: Antecedentes;
  onSubmit: (a: Antecedentes) => void;
  onCancel: () => void;
}) {
  const [alergias, setAlergias] = useState<string[]>(inicial.alergias);
  const [otraAlergia, setOtraAlergia] = useState("");
  const [enfermedades, setEnfermedades] = useState<string[]>(inicial.enfermedades);
  const [habitos, setHabitos] = useState<string[]>(inicial.habitos);
  const [medicacion, setMedicacion] = useState(inicial.medicacion);
  const [grupoSanguineo, setGrupoSanguineo] = useState(inicial.grupoSanguineo);
  const [observaciones, setObservaciones] = useState(inicial.observaciones);
  const opcionesAlergia = Array.from(new Set([...ALERGIAS_SUGERIDAS, ...alergias]));

  const agregarAlergia = () => {
    const a = otraAlergia.trim();
    if (a && !alergias.includes(a)) setAlergias([...alergias, a]);
    setOtraAlergia("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          alergias,
          enfermedades,
          habitos,
          medicacion: medicacion.trim(),
          grupoSanguineo,
          observaciones: observaciones.trim(),
          actualizado: hoyISO(),
        });
      }}
      className="space-y-3"
    >
      <Field label="Alergias">
        <ChipsSeleccion
          opciones={opcionesAlergia}
          seleccion={alergias}
          onCambiar={setAlergias}
          tono="rojo"
        />
        <div className="mt-2 flex gap-2">
          <input
            value={otraAlergia}
            onChange={(e) => setOtraAlergia(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarAlergia();
              }
            }}
            className={INPUT}
            placeholder="Otra alergia (ej: Ibuprofeno)"
          />
          <button
            type="button"
            onClick={agregarAlergia}
            className="btn-ce-outline shrink-0"
            disabled={!otraAlergia.trim()}
          >
            <Plus />
            Agregar
          </button>
        </div>
      </Field>
      <Field label="Enfermedades y condiciones">
        <ChipsSeleccion
          opciones={ENFERMEDADES_COMUNES}
          seleccion={enfermedades}
          onCambiar={setEnfermedades}
          tono="ambar"
        />
      </Field>
      <Field label="Hábitos">
        <ChipsSeleccion
          opciones={HABITOS_COMUNES}
          seleccion={habitos}
          onCambiar={setHabitos}
          tono="primary"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-[1fr_160px]">
        <Field label="Medicación habitual">
          <input
            value={medicacion}
            onChange={(e) => setMedicacion(e.target.value)}
            className={INPUT}
            placeholder="Ej: Losartán 50 mg por la mañana"
          />
        </Field>
        <Field label="Grupo sanguíneo">
          <SelectField
            value={grupoSanguineo}
            onChange={setGrupoSanguineo}
            options={GRUPOS_SANGUINEOS}
            placeholder="Sin dato"
          />
        </Field>
      </div>
      <Field label="Observaciones">
        <textarea
          rows={2}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          className={TEXTAREA}
          placeholder="Cirugías previas, reacciones a tratamientos anteriores, etc."
        />
      </Field>
      <Acciones etiqueta="Guardar antecedentes" onCancel={onCancel} />
    </form>
  );
}

function AntecedentesCard({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const a = datos.antecedentes ?? ANTECEDENTES_VACIOS;
  const sinDatos =
    !a.alergias.length &&
    !a.enfermedades.length &&
    !a.habitos.length &&
    !a.medicacion &&
    !a.grupoSanguineo &&
    !a.observaciones;

  return (
    <div className="card-grad p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Antecedentes y alertas médicas</p>
            <p className="text-xs text-muted-foreground">
              {a.actualizado
                ? `Actualizado el ${formatearFecha(a.actualizado)}`
                : "Revisalos antes de indicar medicación o anestesia."}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setAbierto(true)} className="btn-ce-outline">
          <PencilLine />
          {sinDatos ? "Completar" : "Editar"}
        </button>
      </div>

      {sinDatos ? (
        <p className="mt-3 rounded-xl border border-dashed border-primary/20 px-3 py-2.5 text-xs text-muted-foreground">
          Todavía no se cargaron alergias, enfermedades ni medicación de este paciente.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="space-y-2.5">
            <DatoAntecedente titulo="Alergias">
              {a.alergias.length ? (
                a.alergias.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Sin alergias conocidas</span>
              )}
            </DatoAntecedente>
            <DatoAntecedente titulo="Enfermedades y condiciones">
              {a.enfermedades.length ? (
                a.enfermedades.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Ninguna registrada</span>
              )}
            </DatoAntecedente>
            <DatoAntecedente titulo="Hábitos">
              {a.habitos.length ? (
                a.habitos.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Sin datos</span>
              )}
            </DatoAntecedente>
          </div>
          <div className="space-y-2.5">
            <DatoAntecedente titulo="Medicación habitual">
              <span className="text-sm">{a.medicacion || "—"}</span>
            </DatoAntecedente>
            <DatoAntecedente titulo="Grupo sanguíneo">
              <span className="text-sm font-semibold">{a.grupoSanguineo || "—"}</span>
            </DatoAntecedente>
            <DatoAntecedente titulo="Observaciones">
              <span className="text-sm text-muted-foreground">{a.observaciones || "—"}</span>
            </DatoAntecedente>
          </div>
        </div>
      )}

      {abierto && (
        <Modal title="Antecedentes y alertas médicas" onClose={() => setAbierto(false)}>
          <AntecedentesForm
            inicial={a}
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: PUT /pacientes/:id/antecedentes
              cambiar("antecedentes", () => nuevo);
              setAbierto(false);
              onToast("Antecedentes actualizados");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function DatoAntecedente({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {titulo}
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

type FirmanteDoc = {
  nombre: string;
  matricula?: string | undefined;
  firmaUrl?: string | undefined;
  selloUrl?: string | undefined;
};

/* Historia clínica completa lista para imprimir o guardar como PDF. */
function imprimirHistoria(datos: Registros, paciente: string, firmante?: FirmanteDoc) {
  const a = datos.antecedentes ?? ANTECEDENTES_VACIOS;
  const lista = (xs: string[]) => (xs.length ? xs.map(escapar).join(", ") : "—");
  // Correcciones y anulaciones también salen en la historia impresa
  const legalHtml = (r: ProteccionLegal) =>
    `${r.anulada ? `<p class="alerta">ANULADA el ${escapar(formatearFecha(r.anulada.fecha.slice(0, 10)))} por ${escapar(r.anulada.autor)}: ${escapar(r.anulada.motivo)}</p>` : ""}${(r.correcciones ?? [])
      .map((c) => `<p class="meta"><b>Corrección</b> del ${escapar(formatearFecha(c.fecha.slice(0, 10)))} · ${escapar(c.autor)}: ${escapar(c.texto)}</p>`)
      .join("")}`;
  const notas = [...datos.notasClinicas]
    .sort((x, y) => `${y.fecha}${y.hora}`.localeCompare(`${x.fecha}${x.hora}`))
    .map(
      (
        n,
      ) => `<div class="item"><h3>${escapar(formatearFecha(n.fecha))} ${escapar(n.hora)} · ${escapar(n.motivoConsulta)}</h3>
      <p class="meta">${escapar(n.profesional)}${n.piezas ? ` · Pieza(s) ${escapar(n.piezas)}` : ""}</p>
      ${[
        ["Anamnesis", n.anamnesis],
        ["Diagnóstico", n.diagnostico],
        ["Procedimiento", n.procedimiento],
        ["Evolución", n.evolucion],
        ["Indicaciones", n.indicaciones],
        ["Observaciones", n.observaciones],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `<p><b>${k}:</b> ${escapar(v ?? "")}</p>`)
        .join("")}${legalHtml(n)}</div>`,
    )
    .join("");
  const evoluciones = [...datos.historia]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map(
      (
        e,
      ) => `<div class="item"><h3>${escapar(formatearFecha(e.fecha))} · ${escapar(e.motivo)}${e.pieza ? ` · Pieza ${escapar(e.pieza)}` : ""}</h3>
      <p>${escapar(e.detalle)}</p><p class="meta">${escapar(e.profesional)}</p>${legalHtml(e)}</div>`,
    )
    .join("");
  const firma =
    firmante && (firmante.firmaUrl || firmante.selloUrl || firmante.matricula)
      ? `<h2>Firma del profesional</h2>
      <div class="firma">
        ${firmante.firmaUrl ? `<div class="fbox"><img src="${firmante.firmaUrl}" alt="Firma"/><div class="flabel">Firma</div></div>` : ""}
        ${firmante.selloUrl ? `<div class="fbox"><img src="${firmante.selloUrl}" alt="Sello" class="sello"/></div>` : ""}
        <div class="fdatos"><p><b>${escapar(firmante.nombre)}</b></p>
          ${firmante.matricula ? `<p class="meta">Matrícula: ${escapar(firmante.matricula)}</p>` : ""}
          <p class="meta">Emitido el ${escapar(formatearFecha(hoyISO()))}</p></div>
      </div>
      <p class="meta" style="font-size:9.5px;margin-top:6px">Documento firmado con imagen de firma y sello. No constituye una firma digital certificada.</p>`
      : "";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Historia clínica · ${escapar(paciente)}</title>
  <style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;color:#1f1535;font-size:12px}h1{font-size:20px;margin:0}
  h2{font-size:14px;color:#6d28d9;border-bottom:1px solid #e9e3fb;padding-bottom:4px;margin-top:22px}h3{font-size:12.5px;margin:0 0 2px}
  .item{border:1px solid #eee8fb;border-radius:10px;padding:8px 10px;margin:8px 0}.meta{color:#6b6480;font-size:11px;margin:2px 0}
  .alerta{color:#b91c1c;font-weight:700}p{margin:3px 0}
  .firma{display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap;margin-top:6px}.fbox{text-align:center}
  .firma img{max-height:60px;max-width:180px;object-fit:contain}.firma img.sello{max-height:72px;max-width:140px}
  .flabel{border-top:1px solid #1f1535;margin-top:3px;padding-top:2px;font-size:10px;color:#6b6480}.fdatos p{margin:1px 0}</style></head><body>
  <h1>Historia clínica</h1><p class="meta">${escapar(paciente)} · Impresa el ${escapar(formatearFecha(hoyISO()))}</p>
  <h2>Antecedentes y alertas médicas</h2>
  <p><b>Alergias:</b> <span class="${a.alergias.length ? "alerta" : ""}">${lista(a.alergias)}</span></p>
  <p><b>Enfermedades:</b> ${lista(a.enfermedades)}</p><p><b>Hábitos:</b> ${lista(a.habitos)}</p>
  <p><b>Medicación habitual:</b> ${escapar(a.medicacion || "—")}</p><p><b>Grupo sanguíneo:</b> ${escapar(a.grupoSanguineo || "—")}</p>
  <p><b>Observaciones:</b> ${escapar(a.observaciones || "—")}</p>
  <h2>Notas clínicas</h2>${notas || "<p class='meta'>Sin notas clínicas.</p>"}
  <h2>Evoluciones</h2>${evoluciones || "<p class='meta'>Sin evoluciones.</p>"}
  ${firma}
  <script>window.onload=()=>{window.print()}</script></body></html>`;
  const w = documentoPDF(`historia-clinica-${paciente}`);
  w.document.write(html);
  w.document.close();
  return true;
}

/* ───────────── Línea de tiempo del paciente ─────────────
   Todo lo que pasó con el paciente en una sola cronología: turnos, evoluciones, notas clínicas,
   tratamientos, recetas, estudios, presupuestos, pagos, documentos, laboratorio y fotos. */
type EventoLinea = {
  id: string;
  fecha: string;
  tipo: "Turnos" | "Clínico" | "Tratamientos" | "Recetas" | "Estudios" | "Presupuestos" | "Pagos" | "Documentos";
  icon: LucideIcon;
  tono: string;
  titulo: string;
  detalle?: string;
};
const TIPOS_LINEA: EventoLinea["tipo"][] = ["Turnos", "Clínico", "Tratamientos", "Recetas", "Estudios", "Presupuestos", "Pagos", "Documentos"];
const MESES_LINEA = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function LineaDeTiempo({ datos, paciente }: { datos: Registros; paciente: string }) {
  const { turnos } = storeAgenda.usar();
  const [filtro, setFiltro] = useState<EventoLinea["tipo"] | "">("");
  const [verMas, setVerMas] = useState(40);
  const hoy = hoyISO();
  const nombre = normalizarBusqueda(paciente);
  const eventos: EventoLinea[] = [];
  const corto = (t: string, n = 140) => (t && t.length > n ? `${t.slice(0, n).trim()}…` : t);

  for (const t of turnos.filter((x) => normalizarBusqueda(x.paciente) === nombre))
    eventos.push({
      id: `t${t.id}`,
      fecha: t.fecha,
      tipo: "Turnos",
      icon: CalendarDays,
      tono: t.estado === "Cancelada" || t.estado === "Ausente" ? "from-slate-400 to-slate-500" : t.fecha > hoy ? "from-sky-500 to-indigo-500" : "from-primary to-fuchsia-500",
      titulo: `${t.fecha > hoy ? "Turno agendado" : "Turno"} · ${t.tratamiento}`,
      detalle: `${t.hora} · ${t.odontologo} · ${t.estado}`,
    });
  for (const e of datos.historia)
    eventos.push({ id: `e${e.id}`, fecha: e.fecha, tipo: "Clínico", icon: History, tono: "from-violet-500 to-purple-600", titulo: `Evolución · ${e.motivo}${e.pieza ? ` (pieza ${e.pieza})` : ""}`, detalle: corto(e.detalle) });
  for (const n of datos.notasClinicas)
    eventos.push({ id: `n${n.id}`, fecha: n.fecha, tipo: "Clínico", icon: ClipboardList, tono: "from-violet-500 to-purple-600", titulo: `Nota clínica · ${n.motivoConsulta || "Consulta"}`, detalle: corto([n.diagnostico, n.procedimiento].filter(Boolean).join(" · ")) });
  for (const t of datos.tratamientos)
    eventos.push({ id: `tr${t.id}`, fecha: t.inicio, tipo: "Tratamientos", icon: Stethoscope, tono: "from-emerald-500 to-teal-600", titulo: `Tratamiento · ${t.nombre}${t.pieza ? ` (pieza ${t.pieza})` : ""}`, detalle: `${t.estado}${t.profesional ? ` · ${t.profesional}` : ""}` });
  for (const r of datos.recetas)
    eventos.push({ id: `r${r.id}`, fecha: r.fecha, tipo: "Recetas", icon: Pill, tono: "from-pink-500 to-rose-500", titulo: `Receta ${r.numero}`, detalle: corto(r.medicamentos.map((m) => m.nombre).join(", ")) });
  for (const e of datos.estudios)
    eventos.push({ id: `s${e.id}`, fecha: e.fecha, tipo: "Estudios", icon: ScanLine, tono: "from-cyan-500 to-sky-600", titulo: `Estudio · ${e.tipo}${e.zona ? ` (${e.zona})` : ""}`, detalle: corto(e.diagnostico) });
  for (const p of datos.presupuestos) {
    const total = p.lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
    eventos.push({ id: `p${p.id}`, fecha: p.fecha, tipo: "Presupuestos", icon: ReceiptText, tono: "from-amber-500 to-orange-500", titulo: `Presupuesto ${p.numero} · ${formatearMonto(total)}`, detalle: p.estado });
  }
  for (const m of datos.cuenta)
    eventos.push({ id: `c${m.id}`, fecha: m.fecha, tipo: "Pagos", icon: m.tipo === "Pago" ? CircleDollarSign : Wallet, tono: m.tipo === "Pago" ? "from-emerald-500 to-green-600" : "from-slate-500 to-slate-600", titulo: `${m.tipo} · ${formatearMonto(m.monto)}`, detalle: [m.concepto, m.medio].filter(Boolean).join(" · ") });
  for (const d of datos.documentos)
    eventos.push({ id: `d${d.id}`, fecha: d.fecha, tipo: "Documentos", icon: d.firma ? FileSignature : FileText, tono: "from-indigo-500 to-violet-500", titulo: `${d.firma ? "Consentimiento firmado" : "Documento"} · ${d.titulo}`, detalle: d.categoria });
  for (const l of datos.laboratorio)
    eventos.push({ id: `l${l.id}`, fecha: l.fechaEnvio, tipo: "Tratamientos", icon: FlaskConical, tono: "from-sky-500 to-indigo-500", titulo: `Laboratorio · ${l.tipo}${l.pieza ? ` (pieza ${l.pieza})` : ""}`, detalle: `${l.estado}${l.proveedor ? ` · ${l.proveedor}` : ""}` });
  for (const f of datos.fotografias)
    eventos.push({ id: `f${f.id}`, fecha: f.fecha, tipo: "Estudios", icon: Camera, tono: "from-cyan-500 to-sky-600", titulo: `Fotografía · ${f.tipo}`, detalle: corto(f.observacion) });

  const lista = eventos
    .filter((e) => e.fecha && (!filtro || e.tipo === filtro))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
  const visibles = lista.slice(0, verMas);
  const conteo = (t: EventoLinea["tipo"]) => eventos.filter((e) => e.tipo === t && e.fecha).length;
  let mesAnterior = "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFiltro("")}
          className={`h-8 rounded-full border px-3 text-xs font-semibold transition ${!filtro ? "border-primary bg-primary text-primary-foreground" : "border-primary/15 bg-white text-muted-foreground hover:text-primary dark:bg-card"}`}
        >
          Todo ({eventos.filter((e) => e.fecha).length})
        </button>
        {TIPOS_LINEA.filter((t) => conteo(t) > 0).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFiltro(t)}
            className={`h-8 rounded-full border px-3 text-xs font-semibold transition ${filtro === t ? "border-primary bg-primary text-primary-foreground" : "border-primary/15 bg-white text-muted-foreground hover:text-primary dark:bg-card"}`}
          >
            {t} ({conteo(t)})
          </button>
        ))}
      </div>
      {visibles.length === 0 ? (
        <EstadoVacio icon={History} titulo="Todavía no hay movimientos" texto="Acá vas a ver todo lo que pase con el paciente, en orden de fecha." />
      ) : (
        <ol className="relative space-y-2 border-l-2 border-primary/15 pl-4 sm:pl-5">
          {visibles.map((e) => {
            const [y = "", m = "1"] = e.fecha.split("-");
            const mes = `${MESES_LINEA[Number(m) - 1] ?? ""} ${y}`;
            const cabecera = mes !== mesAnterior;
            mesAnterior = mes;
            const Icon = e.icon;
            return (
              <li key={e.id}>
                {cabecera && (
                  <p className="-ml-4 mb-2 mt-3 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold capitalize text-primary first:mt-0 sm:-ml-5">
                    {mes}
                  </p>
                )}
                <div className="relative flex items-start gap-3 rounded-2xl border border-primary/10 bg-white/90 p-3 shadow-sm dark:bg-card">
                  <span className={`absolute -left-[27px] top-4 size-2.5 rounded-full bg-gradient-to-br ring-4 ring-white dark:ring-card sm:-left-[31px] ${e.tono}`} />
                  <span className={`grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm ${e.tono}`}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      {formatearFecha(e.fecha)}
                      {e.fecha > hoy && <span className="ml-1.5 rounded-full bg-sky-500/10 px-1.5 py-0.5 text-sky-700 dark:text-sky-300">próximo</span>}
                    </p>
                    <p className="text-sm font-semibold leading-snug">{e.titulo}</p>
                    {e.detalle && <p className="mt-0.5 text-xs text-muted-foreground">{e.detalle}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {lista.length > visibles.length && (
        <button type="button" onClick={() => setVerMas((v) => v + 40)} className={`${BTN_SECUNDARIO} w-full justify-center`}>
          Ver más ({lista.length - visibles.length})
        </button>
      )}
    </div>
  );
}

function HistoriaSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState<"historia" | "linea">("historia");
  // El profesional logueado firma el documento con su firma/sello/matrícula.
  const { usuario } = useSesion();
  const { miembros } = useEquipo();
  const yo = miembros.find((m) => (m.email ?? "").toLowerCase() === (usuario?.email ?? "").toLowerCase());
  const firmante: FirmanteDoc | undefined = yo
    ? { nombre: `${yo.firstName} ${yo.lastName}`.trim(), matricula: yo.licenseNumber, firmaUrl: yo.firmaUrl, selloUrl: yo.selloUrl }
    : undefined;
  const lista = [...datos.historia].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold">Historia clínica</h4>
          <p className="text-sm text-muted-foreground">
            Antecedentes, notas clínicas y evolución de cada consulta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!imprimirHistoria(datos, contexto?.paciente ?? "Paciente", firmante))
                onToast("Permití las ventanas emergentes para imprimir");
            }}
            className={BTN_SECUNDARIO}
          >
            <Printer />
            Imprimir historia
          </button>
          <button type="button" onClick={() => setAbierto(true)} className={BTN_PRIMARIO}>
            <Plus />
            Agregar evolución
          </button>
        </div>
      </div>
      {/* Historia (antecedentes, notas y evoluciones) o la línea de tiempo con todo */}
      <div className="inline-flex rounded-full border border-primary/15 bg-card p-1 shadow-sm">
        {(
          [
            ["historia", "Historia clínica"],
            ["linea", "Línea de tiempo"],
          ] as const
        ).map(([id, l]) => (
          <button
            key={id}
            type="button"
            onClick={() => setVista(id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${vista === id ? "bg-gradient-to-r from-primary to-fuchsia-500 text-white shadow-sm" : "text-muted-foreground hover:text-primary"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {vista === "linea" ? (
        <LineaDeTiempo datos={datos} paciente={contexto?.paciente ?? ""} />
      ) : (
      <>
      <AntecedentesCard datos={datos} cambiar={cambiar} onToast={onToast} />
      <NotasClinicasPanel datos={datos} cambiar={cambiar} onToast={onToast} contexto={undefined} />
      <div className="border-t border-border pt-3">
        <div className="mb-2">
          <p className="text-sm font-semibold">Evoluciones históricas</p>
          <p className="text-xs text-muted-foreground">
            Evoluciones rápidas registradas en consultas anteriores.
          </p>
        </div>
        {lista.length === 0 ? (
          <EstadoVacio
            icon={History}
            titulo="Sin evoluciones"
            texto="Agregá la primera evolución del paciente."
          />
        ) : (
          <ul className="space-y-2.5">
            {lista.map((e) => (
              <li key={e.id} className={`${ITEM} flex flex-wrap items-start gap-3`}>
                <div className="hidden w-20 shrink-0 sm:block">
                  <p className="text-sm font-bold">{formatearFecha(e.fecha)}</p>
                </div>
                <div className="min-w-0 flex-1 basis-[13rem]">
                  {/* En el celular la fecha va arriba, en la misma línea del registro. */}
                  <p className="whitespace-nowrap text-xs font-bold text-primary sm:hidden">
                    {formatearFecha(e.fecha)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm font-semibold ${e.anulada ? "text-muted-foreground line-through" : ""}`}>{e.motivo}</p>
                    {e.pieza && <Badge tono="primary">Pieza {e.pieza}</Badge>}
                  </div>
                  <p className={`mt-0.5 whitespace-pre-line text-sm text-muted-foreground ${e.anulada ? "line-through opacity-70" : ""}`}>
                    {e.detalle}
                  </p>
                  {e.profesional && (
                    <p className="mt-1 text-[11px] text-muted-foreground">{e.profesional}</p>
                  )}
                  <RegistroLegal r={e} />
                </div>
                <AccionesLegales
                  r={e}
                  etiqueta="Eliminar evolución"
                  onBorrar={() => {
                    cambiar("historia", (prev) => prev.filter((x) => x.id !== e.id));
                    onToast("Evolución eliminada");
                  }}
                  onCorregir={(c) => {
                    cambiar("historia", (prev) => prev.map((x) => (x.id === e.id ? { ...x, correcciones: [...(x.correcciones ?? []), c] } : x)));
                    auditarLegal(cambiar, c.autor, `Corrigió la evolución del ${formatearFecha(e.fecha)} (${e.motivo})`);
                    onToast("Corrección agregada");
                  }}
                  onAnular={(a) => {
                    cambiar("historia", (prev) => prev.map((x) => (x.id === e.id ? { ...x, anulada: a } : x)));
                    auditarLegal(cambiar, a.autor, `Anuló la evolución del ${formatearFecha(e.fecha)} (${e.motivo}): ${a.motivo}`);
                    onToast("Evolución anulada (queda registrada)");
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {abierto && (
          <Modal title="Agregar evolución" onClose={() => setAbierto(false)}>
            <EvolucionForm
              onCancel={() => setAbierto(false)}
              onSubmit={(nueva) => {
                // TODO backend: POST /pacientes/:id/historia
                cambiar("historia", (prev) => [
                  ...prev,
                  { ...nueva, id: Date.now(), creada: new Date().toISOString(), autor: usuario?.nombre ?? "" },
                ]);
                setAbierto(false);
                onToast("Evolución guardada");
              }}
            />
          </Modal>
        )}
      </div>
      </>
      )}
    </div>
  );
}

/* ───────────── Tratamientos ───────────── */

/* Nombres de prácticas y sesiones orientativas (SIN precios: los precios los pone cada clínica en
   Presupuestos → Aranceles, en su moneda y para su país). Solo se usa si la clínica no cargó aranceles. */
const CATALOGO_TRATAMIENTOS: Record<string, { sesiones: number }> = {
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

const PRIORIDADES_TRATAMIENTO = ["Alta", "Media", "Baja"] as const;
const TONO_PRIORIDAD: Record<PrioridadTratamiento, Tono> = {
  Alta: "rojo",
  Media: "ambar",
  Baja: "gris",
};
const PASOS_TRATAMIENTO = ["Pendiente", "Planificado", "En tratamiento", "Completado"] as const;

/** Piezas válidas en notación FDI (permanentes 11–48 y temporales 51–85). */
/** Código de la moneda de la clínica (ARS, UYU, CLP…) según su país. */
function useCodigoMoneda() {
  const pais = usePaisClinica();
  return PAISES_BASE.find((p) => p.codigo === pais)?.moneda.split(/[\s·/]/)[0] || "ARS";
}

/** Cantidad de piezas escritas («36, 37» → 2). Sin piezas = 1. */
const cantidadPiezas = (pieza: string) => Math.max(1, pieza.split(/[,\s-]+/).filter((p) => /^\d{2}$/.test(p)).length);

/** Lo que reconoce la cobertura del paciente para ese arancel (nomenclador de Coberturas). */
function coberturaDeArancel(arancelId: string, cobertura: string | undefined) {
  if (!cobertura?.trim()) return null;
  const { coberturas = [], nomenclador = [] } = storePresupuestos.leer();
  const k = cobertura.trim().toLowerCase();
  const c = coberturas.find((x) => x.activa && x.nombre.trim().toLowerCase() === k);
  if (!c) return null;
  const v = nomenclador.find((n) => n.arancelId === arancelId)?.valores[c.id];
  return v && (v.cubre > 0 || v.coseguro > 0) ? { nombre: c.nombre, ...v } : null;
}

function piezaValida(pieza: string) {
  return pieza
    .split(/[,\s-]+/)
    .filter(Boolean)
    .every((p) => /^([1-4][1-8]|[5-8][1-5])$/.test(p));
}

function TratamientoForm({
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
    const a = aranceles.find((x) => x.nombre.trim().toLowerCase() === k || `${x.codigo} · ${x.nombre}`.toLowerCase() === k);
    if (a) {
      setNombre(a.nombre);
      setArancelId(a.id);
      if (!inicial) setSesionesPlan(String(a.sesiones ?? 1));
      if (!costoAMano) setCosto(String(a.precio * cantidadPiezas(pieza)));
      return;
    }
    if (arancelId && aranceles.find((x) => x.id === arancelId)?.nombre.trim().toLowerCase() !== k) setArancelId(null);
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
          Arancel {arancel.codigo}: <b className="text-foreground">{formatearMonto(arancel.precio)}</b>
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
          <SelectField value={etapa} onChange={setEtapa} options={ETAPAS_PLAN} placeholder="Sin etapa" />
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

function SesionForm({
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
function PasosTratamiento({ tratamiento }: { tratamiento: TratamientoPaciente }) {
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
function etapasDelPlan(lista: TratamientoPaciente[]) {
  const orden = [...ETAPAS_PLAN, ""];
  return orden
    .map((e) => ({ etapa: e, items: lista.filter((t) => (t.etapa ?? "") === e || (e === "" && t.etapa && !ETAPAS_PLAN.includes(t.etapa))) }))
    .filter((g) => g.items.length);
}
/** Totales del plan: lo común + cada alternativa (si hay). */
function totalesPlan(lista: TratamientoPaciente[]) {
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

function imprimirPlanTratamiento(lista: TratamientoPaciente[], paciente: string, membrete = "") {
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
function PlanParaPaciente({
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
  const [elegida, setElegida] = useState<"" | "A" | "B">(tot.A !== null ? "A" : tot.B !== null ? "B" : "");
  const aceptado = lista.length > 0 && lista.every((t) => t.aceptado);
  const fechaAceptado = aceptado ? lista.map((t) => t.aceptado!).sort().pop()! : "";
  const textoWhatsApp = () => {
    const nombre = paciente.trim().split(" ")[0] ?? "";
    const lineas = etapasDelPlan(lista).flatMap((g) => [
      g.etapa ? `*${g.etapa}*` : "*Otros tratamientos*",
      ...g.items.map((t) => `• ${t.nombre}${t.pieza ? ` (pieza ${t.pieza})` : ""}${t.opcion ? ` — opción ${t.opcion}` : ""}: ${formatearMonto(t.costo ?? 0)}`),
    ]);
    const totales = tot.conOpciones
      ? [tot.A !== null ? `Total con la opción A: ${formatearMonto(tot.A)}` : "", tot.B !== null ? `Total con la opción B: ${formatearMonto(tot.B)}` : ""].filter(Boolean)
      : [`Total estimado: ${formatearMonto(tot.comun)}`];
    return `Hola${nombre ? ` ${nombre}` : ""} 👋 Te compartimos tu plan de tratamiento:\n\n${lineas.join("\n")}\n\n${totales.join("\n")}${tot.conOpciones ? "\n\nLas opciones A y B son alternativas: elegís una." : ""}\n\nCualquier duda, respondé este mensaje.${contexto?.clinica ? `\n${contexto.clinica}` : ""}`;
  };
  return (
    <div className="space-y-3">
      {aceptado && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <Check className="size-4" /> Plan aceptado por el paciente el {formatearFecha(fechaAceptado)}
        </p>
      )}
      <div className="space-y-2.5">
        {etapasDelPlan(lista).map((g, i) => (
          <section key={g.etapa || "otros"} className="rounded-2xl border border-primary/10 bg-card p-3">
            <p className="flex items-center justify-between gap-2 text-xs font-bold text-primary">
              <span>{g.etapa ? `${i + 1}. ${g.etapa}` : "Otros tratamientos"}</span>
              <span className="tabular-nums">
                {g.items.some((t) => !t.opcion)
                  ? formatearMonto(g.items.filter((t) => !t.opcion).reduce((a, t) => a + (t.costo ?? 0), 0))
                  : "Según la opción"}
              </span>
            </p>
            <ul className="mt-1.5 space-y-1">
              {g.items.map((t) => (
                <li key={t.id} className="flex items-start gap-2 text-xs">
                  <span className="min-w-0 flex-1">
                    {t.nombre}
                    {t.pieza ? <span className="text-muted-foreground"> · pieza {t.pieza}</span> : null}
                    {t.opcion && <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">Opción {t.opcion}</span>}
                    {(t.estado === "Completado" || t.estado === "Finalizado") && (
                      <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">Hecho</span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold">{formatearMonto(t.costo ?? 0)}</span>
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
            imprimirPlanTratamiento(lista, paciente, membreteHTML(marca, contexto?.clinica || "Clínica"));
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
              Los tratamientos de la opción {elegida === "A" ? "B" : "A"} quedan cancelados (eran la alternativa).
            </p>
          )}
          <button type="button" onClick={() => onAceptar(elegida)} className={`${BTN_PRIMARIO} w-full justify-center`}>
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

function TratamientosSec({ datos, cambiar, onToast, onSeccion, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [editar, setEditar] = useState<TratamientoPaciente | null>(null);
  const [sesionDe, setSesionDe] = useState<TratamientoPaciente | null>(null);
  const [sesionTurno, setSesionTurno] = useState<{ fecha: string; profesional: string } | undefined>(undefined);
  const [agendarDe, setAgendarDe] = useState<TratamientoPaciente | null>(null);
  const [verPlan, setVerPlan] = useState(false);
  const [indicacionesDe, setIndicacionesDe] = useState<TratamientoPaciente | null>(null);
  // Plantillas de indicaciones que escribió la clínica (Comunicación → Plantillas)
  const plantillasCom = storeComunicacion.usar().plantillas;
  const mandarIndicaciones = (t: TratamientoPaciente, texto: string, plantillaId: number) => {
    const numero = numeroWhatsApp(contexto?.telefono);
    const nombre = (contexto?.paciente ?? "").trim().split(" ")[0] ?? "";
    const lleno = texto.replaceAll("{{paciente}}", nombre).replaceAll("{{clinica}}", contexto?.clinica ?? "la clínica").replace(/\{\{\w+\}\}/g, "");
    window.open(`https://wa.me/${numero ?? ""}?text=${encodeURIComponent(lleno)}`, "_blank", "noopener,noreferrer");
    cambiar("tratamientos", (prev) => prev.map((x) => (x.id === t.id ? { ...x, indicacionesEl: hoyISO(), indicacionesTexto: lleno.slice(0, 4000) } : x)));
    setComunicacion("plantillas", (prev) => prev.map((x) => (x.id === plantillaId ? { ...x, usos: x.usos + 1 } : x)));
    agregarAuditoria(`Envió las indicaciones de ${t.nombre}`);
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
    setIndicacionesDe(null);
  };
  const [verSesiones, setVerSesiones] = useState<number | null>(null);
  // Turnos de la Agenda conectados a cada tratamiento (de este paciente)
  const turnosAgenda = storeAgenda.usar().turnos;
  const pacienteNombre = (contexto?.paciente ?? "").trim().toLowerCase();
  const turnosDe = (t: TratamientoPaciente) =>
    turnosAgenda.filter((x) => x.tratamientoId === t.id && x.paciente.trim().toLowerCase() === pacienteNombre);
  const proximoTurno = (t: TratamientoPaciente) =>
    turnosDe(t)
      .filter((x) => x.estado !== "Cancelada" && x.estado !== "Ausente" && x.estado !== "Atendida" && x.fecha >= hoyISO())
      .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))[0];
  // ¿El paciente tiene algún turno agendado? ¿Cuándo vino por última vez?
  const delPaciente = turnosAgenda.filter((x) => x.paciente.trim().toLowerCase() === pacienteNombre);
  const conTurnoFuturo = delPaciente.some((x) => x.fecha >= hoyISO() && x.estado !== "Cancelada" && x.estado !== "Ausente");
  const ultimaVisita = delPaciente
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
    window.open(`https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
    cambiar("tratamientos", (prev) => prev.map((x) => (x.id === t.id ? { ...x, invitadoRetomar: hoyISO() } : x)));
    agregarAuditoria(`Invitó a retomar ${t.nombre}`);
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
  };
  // Turno atendido sin su sesión registrada (ese día)
  const turnoSinSesion = (t: TratamientoPaciente) =>
    turnosDe(t)
      .filter((x) => x.estado === "Atendida" && !(t.sesiones ?? []).some((s) => s.fecha === x.fecha))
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
                      {t.indicacionesEl && <Badge tono="gris">Indicaciones {formatearFecha(t.indicacionesEl).slice(0, 5)}</Badge>}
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
                      Turno del {formatearFecha(atendidoSinSesion.fecha)} atendido: ¿registrás la sesión?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSesionTurno({ fecha: atendidoSinSesion.fecha, profesional: atendidoSinSesion.odontologo });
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
                    <BotonMini icon={MessageCircle} label="Invitar a retomar" onClick={() => invitarRetomar(t)} />
                  )}
                  {t.estado !== "Cancelado" && t.estado !== "Pendiente" && (hechas > 0 || esCompletado(t)) && (
                    <BotonMini icon={ClipboardCheck} label="Indicaciones" onClick={() => setIndicacionesDe(t)} />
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
                  Creálas en Comunicación → Plantillas con un nombre como «Indicaciones post extracción» o «Cuidados después del blanqueamiento»: las escribe tu clínica con sus propias indicaciones.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  {indicacionesDe.nombre}
                  {indicacionesDe.pieza ? ` · pieza ${indicacionesDe.pieza}` : ""} — elegí qué mandarle por WhatsApp:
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
                      {p.texto.replaceAll("{{paciente}}", nombre).replaceAll("{{clinica}}", contexto?.clinica ?? "la clínica")}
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
                      historial: [...(x.historial ?? []), { estado: "Cancelado" as const, fecha: hoy }],
                      notas: [x.notas, `No elegida: el paciente eligió la opción ${opcion}.`].filter(Boolean).join(" "),
                    };
                  return { ...x, aceptado: hoy };
                }),
              );
              agregarAuditoria(`El paciente aceptó el plan de tratamiento${opcion ? ` (opción ${opcion})` : ""}`);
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
                turnosDe(agendarDe).filter((x) => x.estado === "Atendida" && !fechas.has(x.fecha)).length +
                turnosDe(agendarDe).filter((x) => x.estado !== "Cancelada" && x.estado !== "Ausente" && x.estado !== "Atendida").length +
                1;
              return `${agendarDe.nombre}${agendarDe.pieza ? ` pieza ${agendarDe.pieza}` : ""}${plan > 1 ? ` · sesión ${Math.min(n, plan)} de ${plan}` : ""}`;
            })()}
            inicialProfesional={agendarDe.profesional}
            onCancel={() => setAgendarDe(null)}
            onSubmit={(nuevo) => {
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente", { tratamientoId: agendarDe.id });
              if (error) {
                onToast(error);
                return;
              }
              setAgendarDe(null);
              onToast(`Sesión agendada el ${formatearFecha(nuevo.fecha)} a las ${nuevo.hora} (también figura en la Agenda)`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Documentos ───────────── */

function DocumentoForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (d: Omit<DocumentoPaciente, "id">) => void;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [tipo, setTipo] = useState(TIPOS_DOCUMENTO[0]!);
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");
  const slug = useClinicaReal()?.slug ?? null;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) {
      setError("Adjuntá un archivo.");
      return;
    }
    onSubmit({
      tipo,
      // TODO backend: la categoría y el estado (Verificado, Firmado, Vigente…) los define el sistema
      categoria: tipo,
      estado: "Disponible",
      titulo: titulo.trim() || archivo.name.replace(/\.[^.]+$/, ""),
      fecha,
      archivoNombre: archivo.name,
      archivoTamano: archivo.size,
      // Clínica real → Cloudinary; demo → data URL. Nunca blob: (se rompe al recargar).
      url: await urlPersistenteImagen(archivo, slug),
      notas: notas.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de documento *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_DOCUMENTO} />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Título">
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          className={INPUT}
          placeholder="Si lo dejás vacío se usa el nombre del archivo"
        />
      </Field>
      <div>
        <span className="mb-1 block text-xs font-medium">Archivo *</span>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            setArchivo(e.target.files?.[0] ?? null);
            setError("");
          }}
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
              : "Seleccionar archivo (PDF, imagen u otro)"}
          </span>
        </button>
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
      </div>
      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Observaciones del documento…"
        />
      </Field>
      <Acciones etiqueta="Cargar documento" onCancel={onCancel} />
    </form>
  );
}

function DocumentosSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [firmar, setFirmar] = useState(false);
  const [viendo, setViendo] = useState<DocumentoPaciente | null>(null);
  const paciente = contexto?.paciente ?? "Paciente";

  return (
    <div className="space-y-3">
      <Encabezado
        icon={FolderOpen}
        titulo="Documentos"
        descripcion="Documentación administrativa, consentimientos, estudios y archivos relacionados con el paciente."
        etiquetaBoton="Subir documento"
        onAgregar={() => setAbierto(true)}
      />
      {/* Consentimiento digital: el paciente firma en la tablet o la PC */}
      <div className="relative flex flex-wrap items-center gap-3 overflow-hidden rounded-2xl bg-[linear-gradient(118deg,#4c1d95,#7c3aed_45%,#c026d3)] p-4 text-white shadow-[0_18px_40px_-26px_rgba(91,33,182,0.9)]">
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-12 size-36 rounded-full bg-fuchsia-300/30 blur-2xl" />
        <span className="relative grid size-11 place-items-center rounded-2xl border border-white/30 bg-white/15">
          <FileSignature className="size-5" />
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="font-display text-sm font-bold">Consentimiento con firma en pantalla</p>
          <p className="text-xs text-white/85">El paciente lo lee y firma con el dedo. Queda guardada la copia legal con huella de verificación.</p>
        </div>
        <button
          type="button"
          onClick={() => setFirmar(true)}
          className="relative inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-bold text-primary shadow-lg transition hover:-translate-y-0.5"
        >
          <FileSignature className="size-4" /> Firmar consentimiento
        </button>
      </div>
      {firmar && (
        <FirmarConsentimiento
          paciente={paciente}
          clinica={contexto?.clinica}
          onCerrar={() => setFirmar(false)}
          onFirmado={(titulo, firma) => {
            cambiar("documentos", (prev) => [
              ...prev,
              {
                id: Date.now(),
                tipo: "Consentimiento informado",
                categoria: "Consentimiento",
                estado: "Firmado",
                titulo,
                fecha: firma.fechaHora.slice(0, 10),
                archivoNombre: "",
                archivoTamano: 0,
                url: "",
                notas: `Firmado en pantalla por ${firma.firmante}`,
                firma,
              },
            ]);
            setFirmar(false);
            onToast("Consentimiento firmado y guardado");
          }}
        />
      )}
      {viendo?.firma && (
        <VerConsentimiento
          titulo={viendo.titulo}
          firma={viendo.firma}
          paciente={paciente}
          clinica={contexto?.clinica}
          onCerrar={() => setViendo(null)}
          onToast={onToast}
        />
      )}
      {datos.documentos.length === 0 ? (
        <EstadoVacio
          icon={FolderOpen}
          titulo="Sin documentos cargados"
          texto="Tipos de documento disponibles:"
          chips={TIPOS_DOCUMENTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {datos.documentos.map((d) => (
            <li key={d.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <span className={`${CIRCULO_ICONO} size-10`}>
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{d.titulo}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {[
                    d.categoria,
                    formatearFecha(d.fecha),
                    d.archivoNombre,
                    d.archivoNombre ? formatearTamano(d.archivoTamano) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {d.notas && (
                  <p className="mt-0.5 text-xs italic text-muted-foreground">{d.notas}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Badge tono="primary">{d.estado}</Badge>
                {d.firma && (
                  <BotonMini icon={FileSignature} label="Ver firmado" onClick={() => setViendo(d)} />
                )}
                {d.url && (
                  <BotonMini
                    icon={ExternalLink}
                    label="Ver"
                    onClick={() => window.open(d.url, "_blank")}
                  />
                )}
                <BotonBorrar
                  etiqueta="Eliminar documento"
                  onClick={() => {
                    // TODO backend: DELETE /pacientes/:id/documentos/:documentoId
                    if (d.url) URL.revokeObjectURL(d.url);
                    cambiar("documentos", (prev) => prev.filter((x) => x.id !== d.id));
                    onToast("Documento eliminado");
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/5 p-3">
        <Upload className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Documentación del paciente</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Podés cargar DNI, comprobantes, consentimientos, presupuestos, estudios y otros
            archivos. En esta versión el archivo se mantiene en memoria del frontend; posteriormente
            se conectará con el almacenamiento permanente del sistema.
          </p>
        </div>
      </div>
      {abierto && (
        <Modal title="Cargar documento" onClose={() => setAbierto(false)}>
          <DocumentoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/documentos
              cambiar("documentos", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Documento cargado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Recetas digitales ───────────── */

type MedicamentoForm = {
  nombre: string;
  presentacion: string;
  via: string;
  cantidad: string;
  posologia: string;
};

/* Choques entre alergias del paciente y medicamentos (por familia de droga). */
const FAMILIAS_ALERGIA: { alergia: RegExp; droga: RegExp; familia: string }[] = [
  {
    alergia: /penicil|betalact/i,
    droga: /amoxic|ampicil|penicil|clavul|cefal|cefa/i,
    familia: "penicilinas / betalactámicos",
  },
  {
    alergia: /aine|ibuprof|diclof|ketorol|aspirin|antiinflam/i,
    droga: /ibuprof|diclof|ketorol|naprox|aspirin|meloxic|nimesul|etoricox|celecox|aine/i,
    familia: "antiinflamatorios (AINES)",
  },
  { alergia: /sulfa/i, droga: /sulfa|trimetoprim|cotrimox/i, familia: "sulfas" },
  {
    alergia: /anestesia|lidoca|articai|mepivac/i,
    droga: /lidoca|articai|mepivac|prilocai|anest/i,
    familia: "anestésicos locales",
  },
  { alergia: /metronid/i, droga: /metronid/i, familia: "metronidazol" },
  { alergia: /dipiron|metamiz|pirazol/i, droga: /dipiron|metamiz/i, familia: "pirazolonas (dipirona / metamizol)" },
  { alergia: /macrol|eritrom|azitro|claritro/i, droga: /azitro|claritro|eritrom|espiram/i, familia: "macrólidos" },
  { alergia: /clindam/i, droga: /clindam/i, familia: "clindamicina" },
];

/** Avisos por antecedentes del paciente (rojo = alto, ámbar = precaución). */
function ListaAvisos({ avisos }: { avisos: AvisoInteraccion[] }) {
  if (avisos.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1.5">
      {avisos.map((a) => (
        <li
          key={a.motivo}
          className={`flex items-start gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] leading-snug ${
            a.nivel === "alto"
              ? "bg-destructive/10 text-destructive"
              : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
          }`}
        >
          {a.nivel === "alto" ? (
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          )}
          <span>
            <span className="font-semibold">{a.motivo}:</span> {a.detalle}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Devuelve la alergia con la que choca el medicamento (o null). */
function choqueAlergia(
  medicamento: string,
  alergias: string[],
): { alergia: string; familia: string } | null {
  const med = medicamento.trim();
  if (!med) return null;
  for (const alergia of alergias) {
    const familia = FAMILIAS_ALERGIA.find((f) => f.alergia.test(alergia) && f.droga.test(med));
    if (familia) return { alergia, familia: familia.familia };
    const clave = alergia.split(/[\s(]/)[0]?.toLowerCase() ?? "";
    if (clave.length >= 4 && med.toLowerCase().includes(clave))
      return { alergia, familia: alergia };
  }
  return null;
}

function RecetaForm({
  onSubmit,
  onCancel,
  alergias = [],
  recetasPrevias = [],
  repetirDe,
  antecedentes,
  edad = null,
}: {
  alergias?: string[];
  /** Antecedentes del paciente: enfermedades, medicación habitual y hábitos (para los avisos) */
  antecedentes?: Antecedentes;
  edad?: number | null;
  recetasPrevias?: RecetaPaciente[];
  /** Repetir una receta anterior: carga sus medicamentos, diagnóstico e indicaciones */
  repetirDe?: RecetaPaciente | null;
  onSubmit: (r: {
    fecha: string;
    profesional: string;
    matricula: string;
    diagnostico: string;
    medicamentos: MedicamentoReceta[];
    indicaciones: string;
    vencimiento: string;
    firmaUrl?: string;
    selloUrl?: string;
  }) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const profesionales = useProfesionales();
  const term = useTerminologia();
  const [profesional, setProfesional] = useState(
    repetirDe && profesionales.includes(repetirDe.profesional) ? repetirDe.profesional : (profesionales[0] ?? ""),
  );
  const [aceptaRiesgo, setAceptaRiesgo] = useState(false);
  const [matricula, setMatricula] = useState("");
  const slug = useClinicaReal()?.slug ?? null;
  const [firmaUrl, setFirmaUrl] = useState("");
  const [selloUrl, setSelloUrl] = useState("");
  const [subiendo, setSubiendo] = useState<"firma" | "sello" | null>(null);
  const { miembros } = useEquipo();
  // Autocompleta firma, sello y matrícula desde el PERFIL del profesional (Equipo).
  // Si todavía no los cargó en su perfil, reusa los de su última receta.
  useEffect(() => {
    const perfil = miembros.find((m) => `${m.firstName} ${m.lastName}`.trim() === profesional.trim());
    const previa = recetasPrevias.find((r) => r.profesional === profesional);
    setFirmaUrl(perfil?.firmaUrl ?? previa?.firmaUrl ?? "");
    setSelloUrl(perfil?.selloUrl ?? previa?.selloUrl ?? "");
    const mat = perfil?.licenseNumber ?? previa?.matricula ?? "";
    if (mat) setMatricula((m) => m || mat);
  }, [profesional]); // eslint-disable-line react-hooks/exhaustive-deps
  const subirImg = async (tipo: "firma" | "sello", file: File) => {
    setSubiendo(tipo);
    const url = await urlPersistenteImagen(file, slug);
    if (tipo === "firma") setFirmaUrl(url);
    else setSelloUrl(url);
    setSubiendo(null);
  };
  const [diagnostico, setDiagnostico] = useState(repetirDe?.diagnostico ?? "");
  const [vencimiento, setVencimiento] = useState("");
  const [indicaciones, setIndicaciones] = useState(repetirDe?.indicaciones ?? "");
  const [medicamentos, setMedicamentos] = useState<MedicamentoForm[]>(
    repetirDe?.medicamentos.length
      ? repetirDe.medicamentos.map((m) => ({
          nombre: m.nombre,
          presentacion: m.presentacion,
          via: m.via || VIAS_ADMINISTRACION[0] || "",
          cantidad: String(m.cantidad || 1),
          posologia: m.posologia,
        }))
      : [{ nombre: "", presentacion: "", via: VIAS_ADMINISTRACION[0]!, cantidad: "1", posologia: "" }],
  );
  const [error, setError] = useState("");

  // Medicamentos frecuentes de la clínica (propios + los más recetados): un toque y se agregan
  const frecuentes = useMedicamentosFrecuentes();
  const paisRx = usePaisClinica();
  // Antecedentes que se cruzan con lo que se receta (embarazo, anticoagulantes, edad…)
  const clinicos = {
    enfermedades: antecedentes?.enfermedades ?? [],
    medicacion: antecedentes?.medicacion ?? "",
    habitos: antecedentes?.habitos ?? [],
    observaciones: antecedentes?.observaciones ?? "",
    edad,
  };
  const relevantes = antecedentesRelevantes(clinicos);
  const hayAvisoAlto = medicamentos.some((m) =>
    avisosMedicamento(m.nombre, clinicos).some((a) => a.nivel === "alto"),
  );
  const nombresMeds = useMemo(
    () => [
      ...frecuentes.propios.map((m) => m.nombre),
      ...vademecumDe(paisRx).map((m) => m.nombre),
    ],
    [frecuentes.propios, paisRx],
  );
  const diagnosticosPrevios = useMemo(
    () => [...new Set(recetasPrevias.map((r) => r.diagnostico.replace(/\s*\b(pieza|diente)\s*\d+.*$/i, "").trim()).filter(Boolean))],
    [recetasPrevias],
  );
  const todosLosRegistros = storeRegistros.usar();
  const usados = useMemo(
    () => masRecetados(Object.values(todosLosRegistros).flatMap((r) => r?.recetas ?? [])),
    [todosLosRegistros],
  );
  const [guardadoFrec, setGuardadoFrec] = useState<string | null>(null);
  const usarFrecuente = (f: MedicamentoUso) => {
    const nuevo: MedicamentoForm = {
      nombre: f.nombre,
      presentacion: f.presentacion,
      via: f.via || VIAS_ADMINISTRACION[0] || "",
      cantidad: "1",
      posologia: f.posologia,
    };
    setMedicamentos((prev) => {
      const vacio = prev.findIndex((m) => !m.nombre.trim());
      return vacio >= 0 ? prev.map((m, idx) => (idx === vacio ? nuevo : m)) : [...prev, nuevo];
    });
    setError("");
  };

  const cambiarMedicamento = (i: number, campo: keyof MedicamentoForm, valor: string) => {
    setMedicamentos((prev) => prev.map((m, idx) => (idx === i ? { ...m, [campo]: valor } : m)));
    setError("");
  };

  // Al elegir un medicamento conocido, completa solo presentación, vía y posología (si están
  // vacías, para no pisar lo que el profesional ya escribió). Así escribe lo mínimo.
  const elegirMedicamento = (i: number, nombre: string) => {
    const k = nombre.trim().toLowerCase();
    const vace =
      frecuentes.propios.find((v) => v.nombre.toLowerCase() === k) ?? buscarEnVademecum(nombre);
    setMedicamentos((prev) =>
      prev.map((m, idx) => {
        if (idx !== i) return m;
        const base = { ...m, nombre };
        if (!vace) return base;
        return {
          ...base,
          presentacion: m.presentacion.trim() ? m.presentacion : vace.presentacion,
          via: m.via && m.via !== VIAS_ADMINISTRACION[0] ? m.via : vace.via,
          posologia: m.posologia.trim() ? m.posologia : vace.posologia,
        };
      }),
    );
    setError("");
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validos = medicamentos.filter((m) => m.nombre.trim() && m.posologia.trim());
    if (validos.length === 0) {
      setError("Agregá al menos un medicamento con su posología.");
      return;
    }
    const conChoque = validos.filter((m) => choqueAlergia(m.nombre, alergias));
    if (conChoque.length && !aceptaRiesgo) {
      setError(
        `Atención: ${conChoque.map((m) => m.nombre.trim()).join(", ")} puede causar una reacción alérgica. Revisalo o confirmá que querés emitir la receta igual.`,
      );
      return;
    }
    const conAlto = validos.filter((m) => avisosMedicamento(m.nombre, clinicos).some((a) => a.nivel === "alto"));
    if (conAlto.length && !aceptaRiesgo) {
      setError(
        `Atención: revisá los avisos de ${conAlto.map((m) => m.nombre.trim()).join(", ")} según los antecedentes del paciente, o confirmá que querés emitir la receta igual.`,
      );
      return;
    }
    onSubmit({
      fecha,
      profesional: profesional.trim(),
      matricula: matricula.trim(),
      diagnostico: diagnostico.trim(),
      indicaciones: indicaciones.trim(),
      vencimiento,
      ...(firmaUrl ? { firmaUrl } : {}),
      ...(selloUrl ? { selloUrl } : {}),
      medicamentos: validos.map((m) => ({
        nombre: m.nombre.trim(),
        presentacion: m.presentacion.trim(),
        via: m.via,
        cantidad: Number(m.cantidad) || 1,
        posologia: m.posologia.trim(),
      })),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha *">
          <input
            required
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Válida hasta">
          <input
            type="date"
            value={vencimiento}
            onChange={(e) => setVencimiento(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Profesional *">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label={term.matricula}>
          <input
            value={matricula}
            onChange={(e) => setMatricula(e.target.value)}
            className={INPUT}
            placeholder="Ej: MN 00000"
          />
        </Field>
      </div>

      {/* Firma y sello del profesional: aparecen en la receta impresa y en la que se manda por correo. */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {([["firma", "Firma del profesional", firmaUrl], ["sello", "Sello / matrícula", selloUrl]] as const).map(
          ([tipo, label, valor]) => (
            <div key={tipo}>
              <span className="mb-1 block text-xs font-medium">{label}</span>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2 text-sm transition hover:bg-primary/[0.06]">
                {valor ? (
                  <img src={valor} alt={label} className="h-10 w-auto max-w-[120px] rounded bg-white object-contain" />
                ) : (
                  <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                    <ImagePlus className="size-5" />
                  </span>
                )}
                <span className="text-muted-foreground">
                  {subiendo === tipo ? "Subiendo…" : valor ? "Cambiar imagen" : "Subir imagen (foto o escaneo)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void subirImg(tipo, f);
                    e.target.value = "";
                  }}
                />
              </label>
              {valor && (
                <button
                  type="button"
                  onClick={() => (tipo === "firma" ? setFirmaUrl("") : setSelloUrl(""))}
                  className="mt-1 text-[11px] font-medium text-muted-foreground hover:text-destructive"
                >
                  Quitar
                </button>
              )}
            </div>
          ),
        )}
      </div>

      {alergias.length > 0 ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2 text-xs font-medium text-destructive">
          <ShieldAlert className="size-3.5 shrink-0" />
          Alergias del paciente: {alergias.join(", ")}
        </p>
      ) : (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Sin alergias registradas en los antecedentes del paciente.
        </p>
      )}
      {(relevantes.length > 0 || edad !== null) && (
        <p className="rounded-lg border border-primary/15 bg-primary/[0.04] px-3 py-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Se tienen en cuenta: </span>
          {[...(edad !== null ? [`${edad} años`] : []), ...relevantes].join(" · ")}
        </p>
      )}

      <Field label="Diagnóstico">
        <Autocompletar
          value={diagnostico}
          onChange={setDiagnostico}
          sugerir={(t) => sugerirDiagnostico(t, paisRx, diagnosticosPrevios)}
          className={INPUT}
          placeholder="Ej: Pericoronaritis pieza 38"
          ariaLabel="Diagnóstico"
        />
        <ListaAvisos avisos={avisosDiagnostico(diagnostico, clinicos)} />
      </Field>

      <div>
        <span className="mb-1 block text-xs font-medium">Medicamentos *</span>
        <ElegirMedicamentoFrecuente usados={usados} onUsar={usarFrecuente} />
        <div className="space-y-2">
          {medicamentos.map((m, i) => (
            <div key={i} className="rounded-lg border border-border bg-background/70 p-2.5">
              <div
                className={`grid items-center gap-2 ${
                  frecuentes.puedeEditar ? "grid-cols-[minmax(0,1fr)_28px_28px]" : "grid-cols-[minmax(0,1fr)_28px]"
                }`}
              >
                <Autocompletar
                  value={m.nombre}
                  onChange={(v) => elegirMedicamento(i, v)}
                  sugerir={(t) => filtrarSugerencias(nombresMeds, t)}
                  className={INPUT}
                  placeholder="Medicamento (droga o marca)"
                  ariaLabel="Medicamento"
                />
                {frecuentes.puedeEditar &&
                  (() => {
                    const yaEsta = !!m.nombre.trim() && frecuentes.esPropio(m.nombre);
                    return (
                      <button
                        type="button"
                        disabled={!m.nombre.trim() || yaEsta}
                        onClick={() => {
                          frecuentes.guardar({
                            nombre: m.nombre,
                            presentacion: m.presentacion.trim(),
                            via: m.via,
                            posologia: m.posologia.trim(),
                          });
                          setGuardadoFrec(m.nombre.trim());
                        }}
                        aria-label={yaEsta ? "Ya está en los frecuentes" : "Guardar como frecuente de la clínica"}
                        title={yaEsta ? "Ya está en los frecuentes" : "Guardar como frecuente de la clínica"}
                        className={`grid size-7 place-items-center rounded-md transition-colors disabled:cursor-default ${
                          yaEsta
                            ? "text-fuchsia-600"
                            : "text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-40"
                        }`}
                      >
                        {yaEsta ? <BookmarkCheck className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
                      </button>
                    );
                  })()}
                <button
                  type="button"
                  onClick={() =>
                    setMedicamentos((prev) =>
                      prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev,
                    )
                  }
                  aria-label="Quitar medicamento"
                  disabled={medicamentos.length === 1}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_60px] gap-2">
                <input
                  value={m.presentacion}
                  onChange={(e) => cambiarMedicamento(i, "presentacion", e.target.value)}
                  className={INPUT}
                  placeholder="Presentación (ej: 500 mg comp.)"
                />
                <SelectField
                  value={m.via}
                  onChange={(v) => cambiarMedicamento(i, "via", v)}
                  options={VIAS_ADMINISTRACION}
                />
                <input
                  type="number"
                  min={1}
                  value={m.cantidad}
                  onChange={(e) => cambiarMedicamento(i, "cantidad", e.target.value)}
                  className={INPUT}
                />
              </div>
              <input
                value={m.posologia}
                onChange={(e) => cambiarMedicamento(i, "posologia", e.target.value)}
                className={`${INPUT} mt-2`}
                placeholder="Posología (ej: 1 comprimido cada 8 hs por 5 días)"
              />
              {(() => {
                const choque = choqueAlergia(m.nombre, alergias);
                return choque ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-md bg-destructive/10 px-2.5 py-1.5 text-[11px] font-semibold text-destructive">
                    <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                    Alergia a {choque.alergia}: este medicamento pertenece a {choque.familia}.
                  </p>
                ) : null;
              })()}
              <ListaAvisos avisos={avisosMedicamento(m.nombre, clinicos)} />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setMedicamentos((prev) => [
              ...prev,
              {
                nombre: "",
                presentacion: "",
                via: VIAS_ADMINISTRACION[0]!,
                cantidad: "1",
                posologia: "",
              },
            ])
          }
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"
        >
          <Plus className="size-3.5" />
          Agregar medicamento
        </button>
        {guardadoFrec && (
          <p className="mt-1 text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
            {guardadoFrec} quedó en los frecuentes de la clínica.
          </p>
        )}
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
        {(medicamentos.some((m) => choqueAlergia(m.nombre, alergias)) || hayAvisoAlto) && (
          <label className="mt-2 flex items-center gap-2 text-xs font-medium text-destructive">
            <input
              type="checkbox"
              checked={aceptaRiesgo}
              onChange={(e) => {
                setAceptaRiesgo(e.target.checked);
                setError("");
              }}
              className="size-4 accent-[var(--color-destructive)]"
            />
            Revisé los avisos y quiero emitir la receta igual
          </label>
        )}
      </div>

      <Field label="Indicaciones generales">
        <textarea
          rows={2}
          value={indicaciones}
          onChange={(e) => setIndicaciones(e.target.value)}
          className={TEXTAREA}
          placeholder="Indicaciones al paciente, advertencias, control…"
        />
      </Field>

      <Acciones etiqueta="Crear receta" onCancel={onCancel} />
    </form>
  );
}

/* Documento de la receta (vista en pantalla) */
/* Tipografía de firma: si el profesional no cargó una imagen de firma, se muestra su nombre con
   una letra manuscrita como firma visible en la receta (preview e impresión). */
const FIRMA_FONT =
  '"Segoe Script","Bradley Hand","Snell Roundhand","Lucida Handwriting","Brush Script MT",cursive';

function RecetaDocumento({
  receta: r,
  contexto,
}: {
  receta: RecetaPaciente;
  contexto?: ContextoPaciente | undefined;
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-white p-6 text-[13px] text-neutral-900 shadow-sm">
      {r.estado === "Anulada" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="-rotate-25 text-6xl font-extrabold tracking-widest text-red-500/15">
            ANULADA
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-4 border-b-2 border-primary pb-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
            <Pill className="size-4.5" />
          </span>
          <div>
            <p className="text-base font-bold leading-tight">
              {contexto?.clinica || "Receta digital"}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-neutral-500">
              {contexto?.clinica ? "Receta digital" : "Prescripción médica"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">{r.numero}</p>
          <p className="text-[11px] text-neutral-500">Fecha: {formatearFecha(r.fecha)}</p>
          {r.vencimiento && (
            <p className="text-[11px] text-neutral-500">
              Válida hasta: {formatearFecha(r.vencimiento)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-neutral-50 p-3 text-xs">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Paciente
          </p>
          <p className="mt-0.5 font-semibold">{contexto?.paciente || "—"}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Profesional
          </p>
          <p className="mt-0.5 font-semibold">{r.profesional || "—"}</p>
          {r.matricula && <p className="text-neutral-500">Mat. {r.matricula}</p>}
        </div>
      </div>

      {r.diagnostico && (
        <div className="mt-3 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Diagnóstico
          </p>
          <p className="mt-0.5">{r.diagnostico}</p>
        </div>
      )}

      <div className="mt-4">
        <p className="text-2xl font-bold italic text-primary">Rp/</p>
        <ol className="mt-1 divide-y divide-neutral-200">
          {r.medicamentos.map((m, i) => (
            <li key={i} className="flex items-start gap-3 py-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {m.nombre}
                  {m.presentacion && (
                    <span className="font-normal text-neutral-500"> · {m.presentacion}</span>
                  )}
                </p>
                <p className="text-xs text-neutral-500">
                  {[m.via, `Cantidad: ${m.cantidad}`].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-0.5 text-xs">{m.posologia}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {r.indicaciones && (
        <div className="mt-3 rounded-lg border border-dashed border-neutral-300 p-2.5 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Indicaciones
          </p>
          <p className="mt-0.5 whitespace-pre-line">{r.indicaciones}</p>
        </div>
      )}

      <div className="mt-6 flex items-end justify-between gap-4 border-t border-neutral-200 pt-3">
        <div className="text-[11px] text-neutral-500">
          <p>Estado: {r.estado}</p>
          {r.selloUrl ? (
            <img src={r.selloUrl} alt="Sello" className="mt-1.5 h-14 w-auto" />
          ) : (
            r.profesional && (
              <div className="mt-1.5 inline-block -rotate-2 rounded-md border-2 border-indigo-500/70 px-2.5 py-1 text-center leading-tight text-indigo-700">
                <p className="text-[8px] font-bold uppercase tracking-[0.15em]">Odontología</p>
                <p className="text-[11px] font-bold text-indigo-800">{r.profesional}</p>
                {r.matricula && <p className="text-[9px] font-semibold">Mat. {r.matricula}</p>}
              </div>
            )
          )}
        </div>
        <div className="w-44 text-center">
          {r.firmaUrl ? (
            <img src={r.firmaUrl} alt="Firma" className="mx-auto mb-1 h-12 w-auto" />
          ) : (
            r.profesional && (
              <p
                className="mb-0.5 truncate text-[26px] leading-none text-neutral-700"
                style={{ fontFamily: FIRMA_FONT }}
              >
                {r.profesional}
              </p>
            )
          )}
          <div className="border-t border-neutral-400 pt-1 text-[11px]">
            <p className="font-semibold">{r.profesional || "Profesional"}</p>
            {r.matricula && <p className="text-neutral-500">Mat. {r.matricula}</p>}
          </div>
        </div>
      </div>
      {r.verificacion && r.estado !== "Borrador" && (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-neutral-200 p-2.5">
          <span
            className="shrink-0"
            // QR generado por nosotros (SVG propio, sin datos del usuario sin escapar)
            dangerouslySetInnerHTML={{ __html: qrSvg(urlVerificacion(r.verificacion), 72) }}
          />
          <div className="min-w-0 text-[11px] leading-snug text-neutral-600">
            <p className="font-semibold text-neutral-800">Receta verificable</p>
            <p>Escaneá el código para confirmar que es auténtica y si ya fue dispensada.</p>
            <p className="mt-1 break-all font-mono text-[10px] tracking-wide text-neutral-500">
              {codigoLegible(r.verificacion)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* HTML de la receta para imprimir / guardar como PDF. Usa la misma tipografía de la app. */
function htmlReceta(r: RecetaPaciente, contexto?: ContextoPaciente, membrete = "") {
  const fuente = getComputedStyle(document.body).fontFamily;
  const filas = r.medicamentos
    .map(
      (m, i) => `
      <tr>
        <td class="n">${i + 1}</td>
        <td>
          <strong>${escapar(m.nombre)}</strong>${m.presentacion ? ` · ${escapar(m.presentacion)}` : ""}${m.via ? ` · ${escapar(m.via)}` : ""}
          <div class="s">${escapar(m.posologia)}</div>
        </td>
        <td class="c">× ${m.cantidad}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Receta ${escapar(r.numero)}</title>
<style>
  @page { size: A5; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: ${fuente}; color: #171717; font-size: 13px; margin: 0; position: relative; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #6d28d9; padding-bottom: 10px; }
  .top h1 { font-size: 18px; margin: 0; }
  .top small { color: #737373; text-transform: uppercase; letter-spacing: .05em; font-size: 10px; }
  .der { text-align: right; font-size: 11px; color: #737373; }
  .der b { display: block; font-size: 14px; color: #171717; }
  .caja { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #fafafa; border-radius: 8px; padding: 10px 12px; margin-top: 12px; font-size: 12px; }
  .et { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #737373; font-weight: 600; }
  .rp { font-size: 26px; font-weight: 700; font-style: italic; color: #6d28d9; margin: 18px 0 2px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 8px 4px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
  td.n { width: 24px; color: #6d28d9; font-weight: 700; }
  td.c { width: 60px; text-align: right; color: #737373; }
  .s { font-size: 12px; margin-top: 2px; }
  .ind { border: 1px dashed #d4d4d4; border-radius: 8px; padding: 8px 10px; margin-top: 14px; font-size: 12px; white-space: pre-line; }
  .pie { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 48px; border-top: 1px solid #e5e5e5; padding-top: 10px; font-size: 11px; color: #737373; }
  .firma { width: 190px; text-align: center; color: #171717; }
  .firma-ms { font-family: 'Segoe Script','Bradley Hand','Snell Roundhand','Lucida Handwriting','Brush Script MT',cursive; font-size: 24px; line-height: 1; color: #262626; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .firma-linea { border-top: 1px solid #a3a3a3; padding-top: 4px; }
  .anulada { position: fixed; top: 40%; left: 0; right: 0; text-align: center; font-size: 90px; font-weight: 800; letter-spacing: .1em; color: rgba(239,68,68,.15); transform: rotate(-25deg); }
</style>
</head>
<body>
  ${r.estado === "Anulada" ? '<div class="anulada">ANULADA</div>' : ""}
  ${membrete}
  <div class="top">
    <div>
      <h1>${escapar(contexto?.clinica || "Receta digital")}</h1>
      <small>${contexto?.clinica ? "Receta digital" : "Prescripción médica"}</small>
    </div>
    <div class="der">
      <b>${escapar(r.numero)}</b>
      Fecha: ${escapar(formatearFecha(r.fecha))}
      ${r.vencimiento ? `<br/>Válida hasta: ${escapar(formatearFecha(r.vencimiento))}` : ""}
    </div>
  </div>

  <div class="caja">
    <div><div class="et">Paciente</div><strong>${escapar(contexto?.paciente || "—")}</strong></div>
    <div>
      <div class="et">Profesional</div><strong>${escapar(r.profesional || "—")}</strong>
      ${r.matricula ? `<div>Mat. ${escapar(r.matricula)}</div>` : ""}
    </div>
  </div>

  ${r.diagnostico ? `<p style="margin-top:12px;font-size:12px"><span class="et">Diagnóstico</span><br/>${escapar(r.diagnostico)}</p>` : ""}

  <div class="rp">Rp/</div>
  <table>${filas}</table>

  ${r.indicaciones ? `<div class="ind"><div class="et">Indicaciones</div>${escapar(r.indicaciones)}</div>` : ""}

  <div class="pie">
    <div>Estado: ${escapar(r.estado)}${
      r.selloUrl
        ? `<br/><img src="${escapar(r.selloUrl)}" alt="Sello" style="height:56px;margin-top:6px" />`
        : r.profesional
          ? `<br/><span style="display:inline-block;margin-top:6px;transform:rotate(-2deg);border:2px solid #6366f1;border-radius:6px;padding:3px 9px;color:#4338ca;text-align:center;line-height:1.15"><span style="font-size:7px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase">Odontología</span><br/><strong style="font-size:11px;color:#3730a3">${escapar(r.profesional)}</strong>${r.matricula ? `<br/><span style="font-size:9px;font-weight:600">Mat. ${escapar(r.matricula)}</span>` : ""}</span>`
          : ""
    }</div>
    <div class="firma">
      ${
        r.firmaUrl
          ? `<img src="${escapar(r.firmaUrl)}" alt="Firma" style="height:46px;margin-bottom:2px" />`
          : r.profesional
            ? `<div class="firma-ms">${escapar(r.profesional)}</div>`
            : ""
      }
      <div class="firma-linea"><strong>${escapar(r.profesional || "Profesional")}</strong>${r.matricula ? `<br/>Mat. ${escapar(r.matricula)}` : ""}</div>
    </div>
  </div>
  ${
    r.verificacion && r.estado !== "Borrador"
      ? `<div style="display:flex;align-items:center;gap:10px;margin-top:14px;border:1px solid #e5e5e5;border-radius:8px;padding:8px 10px;font-size:10.5px;color:#525252;line-height:1.35">
    ${qrSvg(urlVerificacion(r.verificacion), 70)}
    <div><strong style="color:#171717">Receta verificable</strong><br/>Escaneá el código para confirmar que es auténtica y si ya fue dispensada.<br/><span style="font-family:monospace;font-size:9.5px;letter-spacing:.04em">${escapar(codigoLegible(r.verificacion))}</span></div>
  </div>`
      : ""
  }
</body>
</html>`;
}

/* TODO backend: reemplazar por GET /pacientes/:id/recetas/:recetaId/pdf (PDF firmado digitalmente).
   Mientras tanto se genera y descarga un PDF en el navegador. */
function imprimirReceta(r: RecetaPaciente, contexto?: ContextoPaciente, membrete = "") {
  // Formato A5 (media hoja), con el membrete de la clínica (logo y datos si tiene marca propia)
  void descargarPDF(htmlReceta(r, contexto, membrete), `receta-${r.numero}`, "a5");
}

function RecetaVisor({
  receta,
  contexto,
  onClose,
  onImprimir,
  onEnviar,
  onWhatsApp,
}: {
  receta: RecetaPaciente;
  contexto?: ContextoPaciente | undefined;
  onClose: () => void;
  onImprimir: () => void;
  onEnviar: () => void;
  onWhatsApp?: () => void;
}) {
  const [zoom, setZoom] = useState(1);

  return (
    <Modal title={`Receta ${receta.numero}`} onClose={onClose} ancho="max-w-3xl">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <ControlesZoom zoom={zoom} setZoom={setZoom} />
        {receta.estado !== "Anulada" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <BotonMini icon={Download} label="Descargar PDF" onClick={onImprimir} />
            <BotonMini icon={Printer} label="Imprimir" onClick={onImprimir} />
            <BotonMini icon={Mail} label="Enviar por correo" onClick={onEnviar} />
            {onWhatsApp && <BotonMini icon={MessageCircle} label="Enviar por WhatsApp" onClick={onWhatsApp} />}
          </div>
        )}
      </div>
      <div className="max-h-[64vh] overflow-auto rounded-xl border border-border bg-muted/40 p-3">
        <div style={{ zoom }} className="mx-auto w-[560px]">
          <RecetaDocumento receta={receta} contexto={contexto} />
        </div>
      </div>
    </Modal>
  );
}

function EnviarRecetaForm({
  receta,
  emailInicial,
  onSubmit,
  onCancel,
}: {
  receta: RecetaPaciente;
  emailInicial: string;
  onSubmit: (d: { email: string; asunto: string; mensaje: string }) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(emailInicial);
  const [asunto, setAsunto] = useState(`Receta digital ${receta.numero}`);
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      await onSubmit({ email: email.trim(), asunto: asunto.trim(), mensaje: mensaje.trim() });
    } catch {
      /* el padre ya avisa con un aviso en pantalla */
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Correo del paciente *">
        <input
          autoFocus
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT}
          placeholder="paciente@correo.com"
        />
      </Field>
      <Field label="Asunto">
        <input value={asunto} onChange={(e) => setAsunto(e.target.value)} className={INPUT} />
      </Field>
      <Field label="Mensaje">
        <textarea
          rows={3}
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          className={TEXTAREA}
          placeholder="Mensaje opcional para el paciente…"
        />
      </Field>
      <div className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
        <Paperclip className="size-3.5 shrink-0 text-primary" />
        Se adjunta la receta {receta.numero} en PDF.
      </div>
      <Acciones etiqueta="Enviar receta" onCancel={onCancel} enviando={enviando} />
    </form>
  );
}

/* Receta por WhatsApp: en el celular se comparte el PDF directo a WhatsApp (menú de compartir);
   en la computadora se abre WhatsApp con la receta escrita (medicamentos y cómo tomarlos). */
async function enviarRecetaWhatsApp(
  r: RecetaPaciente,
  contexto: ContextoPaciente | undefined,
  membrete: string,
  onToast: (m: string) => void,
) {
  const nombre = (contexto?.paciente ?? "").split(" ")[0] || "";
  const lineas = r.medicamentos
    .map((m) => `• ${m.nombre}${m.cantidad ? ` (x${m.cantidad})` : ""}${m.posologia ? `: ${m.posologia}` : ""}`)
    .join("\n");
  const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 Te enviamos tu receta ${r.numero} de ${contexto?.clinica || "la clínica"}:\n\n${lineas}${r.indicaciones ? `\n\nIndicaciones: ${r.indicaciones}` : ""}${r.vencimiento ? `\n\nVálida hasta el ${formatearFecha(r.vencimiento)}.` : ""}\n\nProfesional: ${r.profesional}${r.matricula ? ` (${r.matricula})` : ""}.`;
  // 1) Celular: compartir el PDF (WhatsApp aparece en el menú)
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (typeof nav.share === "function" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      const blob = await pdfBlobDeHtml(htmlReceta(r, contexto, membrete), "a5");
      if (blob) {
        const archivo = new File([blob], `receta-${r.numero}.pdf`, { type: "application/pdf" });
        if (nav.canShare?.({ files: [archivo] })) {
          await nav.share({ files: [archivo], text: texto, title: `Receta ${r.numero}` });
          return;
        }
      }
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return; // canceló el menú de compartir
  }
  // 2) Computadora (o sin compartir archivos): WhatsApp con la receta escrita
  const numero = numeroWhatsApp(contexto?.telefono);
  window.open(
    `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`,
    "_blank",
    "noopener,noreferrer",
  );
  if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
}

function RecetasSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const { clinica: clinicaRx } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [repetirDe, setRepetirDe] = useState<RecetaPaciente | null>(null);
  const [verId, setVerId] = useState<number | null>(null);
  const [enviarId, setEnviarId] = useState<number | null>(null);
  const lista = [...datos.recetas].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const recetaVista = datos.recetas.find((r) => r.id === verId) ?? null;
  const recetaEnvio = datos.recetas.find((r) => r.id === enviarId) ?? null;

  const marca = useMarca();
  const slug = useClinicaReal()?.slug ?? null;

  const cambiarEstado = (r: RecetaPaciente, estado: EstadoReceta) => {
    // TODO backend: PATCH /pacientes/:id/recetas/:recetaId { estado }
    cambiar("recetas", (prev) => prev.map((x) => (x.id === r.id ? { ...x, estado } : x)));
    onToast(`${r.numero}: ${estado.toLowerCase()}`);
    // Lo que ve la farmacia al escanear el QR (dispensada / anulada)
    if (r.verificacion) void actualizarEstadoVerificacion(slug, r, estado).catch(() => undefined);
  };

  // QR de verificación: cada receta emitida recibe su código al azar (una sola vez por receta)
  const pidiendoQr = useRef(new Set<number>());
  const asignarQr = async (r: RecetaPaciente, renovar = false) => {
    const codigo = await registrarVerificacion(slug, r, {
      paciente: contexto?.paciente,
      clinica: contexto?.clinica || clinicaRx?.nombre || marca.nombre,
      renovar,
    });
    cambiar("recetas", (prev) => prev.map((x) => (x.id === r.id ? { ...x, verificacion: codigo } : x)));
    return codigo;
  };
  useEffect(() => {
    for (const r of datos.recetas) {
      if (r.verificacion || r.estado === "Borrador" || pidiendoQr.current.has(r.id)) continue;
      pidiendoQr.current.add(r.id);
      void asignarQr(r).catch(() => pidiendoQr.current.delete(r.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos.recetas, slug]);
  const cambiarQr = async (r: RecetaPaciente) => {
    try {
      await asignarQr(r, true);
      onToast(`${r.numero}: nuevo código QR. El anterior ya no sirve.`);
    } catch {
      onToast("No se pudo cambiar el código. Probá de nuevo.");
    }
  };
  const descargar = (r: RecetaPaciente) => {
    imprimirReceta(r, contexto, membreteHTML(marca, contexto?.clinica || "Clínica"));
    onToast(`${r.numero}: descargando la receta en PDF`);
  };

  return (
    <div className="space-y-3">
      <Encabezado
        icon={Pill}
        titulo="Receta digital"
        descripcion="Prescripciones emitidas al paciente, con medicamentos, posología e indicaciones."
        etiquetaBoton="Nueva receta digital"
        onAgregar={() => {
          setRepetirDe(null);
          setAbierto(true);
        }}
      />
      {lista.length === 0 ? (
        <EstadoVacio
          icon={Pill}
          titulo="Sin recetas digitales emitidas"
          texto="Cada receta pasa por estos estados:"
          chips={ESTADOS_RECETA}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((r) => (
            <li key={r.id} className={ITEM}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{r.numero}</p>
                  <span className="text-[11px] text-muted-foreground">
                    {formatearFecha(r.fecha)}
                  </span>
                  <Badge tono={TONO_RECETA[r.estado]}>{r.estado}</Badge>
                </div>
                <BotonBorrar
                  etiqueta="Eliminar receta"
                  onClick={() => {
                    // TODO backend: DELETE /pacientes/:id/recetas/:recetaId
                    cambiar("recetas", (prev) => prev.filter((x) => x.id !== r.id));
                    onToast("Receta eliminada");
                  }}
                />
              </div>

              <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                {r.profesional && <span>{r.profesional}</span>}
                {r.matricula && <span>Mat. {r.matricula}</span>}
                {r.vencimiento && <span>Válida hasta {formatearFecha(r.vencimiento)}</span>}
              </p>
              {r.diagnostico && (
                <p className="mt-0.5 text-xs text-muted-foreground">Diagnóstico: {r.diagnostico}</p>
              )}

              <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-background/70 text-xs">
                {r.medicamentos.map((m, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 px-2.5 py-1.5">
                    <span className="min-w-0">
                      <span className="font-semibold">{m.nombre}</span>
                      {m.presentacion && (
                        <span className="text-muted-foreground"> · {m.presentacion}</span>
                      )}
                      {m.via && <span className="text-muted-foreground"> · {m.via}</span>}
                      <span className="mt-0.5 block text-muted-foreground">{m.posologia}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">× {m.cantidad}</span>
                  </li>
                ))}
              </ul>

              {r.indicaciones && (
                <p className="mt-1.5 text-xs italic text-muted-foreground">{r.indicaciones}</p>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5">
                <BotonMini icon={Eye} label="Ver receta" onClick={() => setVerId(r.id)} />
                {r.estado !== "Anulada" && (
                  <>
                    <BotonMini icon={Download} label="Descargar PDF" onClick={() => descargar(r)} />
                    <BotonMini
                      icon={Mail}
                      label="Enviar por correo"
                      onClick={() => setEnviarId(r.id)}
                    />
                    <BotonMini
                      icon={Copy}
                      label="Repetir"
                      onClick={() => {
                        setRepetirDe(r);
                        setAbierto(true);
                      }}
                    />
                    <BotonMini
                      icon={MessageCircle}
                      label="Enviar por WhatsApp"
                      onClick={() =>
                        void enviarRecetaWhatsApp(r, { ...contexto, clinica: contexto?.clinica || clinicaRx?.nombre || "" }, membreteHTML(marca, contexto?.clinica || "Clínica"), onToast)
                      }
                    />
                  </>
                )}
                {r.estado === "Borrador" && (
                  <BotonMini
                    icon={Check}
                    label="Emitir"
                    onClick={() => cambiarEstado(r, "Emitida")}
                  />
                )}
                {r.verificacion && (r.estado === "Emitida" || r.estado === "Dispensada") && (
                  <BotonMini icon={RefreshCw} label="Cambiar QR" onClick={() => void cambiarQr(r)} />
                )}
                {r.estado === "Emitida" && (
                  <BotonMini
                    icon={Check}
                    label="Dispensada"
                    onClick={() => cambiarEstado(r, "Dispensada")}
                  />
                )}
                {(r.estado === "Borrador" || r.estado === "Emitida") && (
                  <BotonMini icon={X} label="Anular" onClick={() => cambiarEstado(r, "Anulada")} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {abierto && (
        <Modal
          title={repetirDe ? `Repetir receta ${repetirDe.numero}` : "Nueva receta digital"}
          onClose={() => setAbierto(false)}
        >
          {repetirDe && (
            <p className="mb-3 rounded-xl border border-primary/15 bg-primary/[0.04] px-3 py-2 text-xs text-muted-foreground">
              Se copiaron los medicamentos, el diagnóstico y las indicaciones de la receta del{" "}
              {formatearFecha(repetirDe.fecha)}. Revisalos y emití la nueva receta con la fecha de hoy.
            </p>
          )}
          <RecetaForm
            key={repetirDe?.id ?? "nueva"}
            repetirDe={repetirDe}
            alergias={datos.antecedentes?.alergias ?? []}
            antecedentes={datos.antecedentes}
            edad={edadDesde(contexto?.nacimiento)}
            recetasPrevias={datos.recetas}
            onCancel={() => setAbierto(false)}
            onSubmit={(nueva) => {
              // TODO backend: POST /pacientes/:id/recetas (el número y la firma digital los asigna el servidor)
              const siguiente =
                datos.recetas.reduce(
                  (max, r) => Math.max(max, Number(r.numero.replace(/\D/g, "")) || 0),
                  0,
                ) + 1;
              const numero = `RC-${String(siguiente).padStart(4, "0")}`;
              const id = Date.now();
              cambiar("recetas", (prev) => [
                ...prev,
                { ...nueva, id, numero, estado: "Borrador" as const },
              ]);
              setAbierto(false);
              setVerId(id);
              onToast(`Receta ${numero} creada`);
            }}
          />
        </Modal>
      )}

      {recetaVista && (
        <RecetaVisor
          receta={recetaVista}
          contexto={contexto}
          onClose={() => setVerId(null)}
          onImprimir={() => descargar(recetaVista)}
          onEnviar={() => {
            setVerId(null);
            setEnviarId(recetaVista.id);
          }}
          onWhatsApp={() =>
            void enviarRecetaWhatsApp(recetaVista, { ...contexto, clinica: contexto?.clinica || clinicaRx?.nombre || "" }, membreteHTML(marca, contexto?.clinica || "Clínica"), onToast)
          }
        />
      )}

      {recetaEnvio && (
        <Modal title={`Enviar ${recetaEnvio.numero} por correo`} onClose={() => setEnviarId(null)}>
          <EnviarRecetaForm
            receta={recetaEnvio}
            emailInicial={contexto?.email ?? ""}
            onCancel={() => setEnviarId(null)}
            onSubmit={async ({ email, asunto, mensaje }) => {
              const r = recetaEnvio;
              // En el demo (sin clínica real) no hay servidor que mande el correo.
              if (!slug && !demoMandaCorreos()) {
                setEnviarId(null);
                onToast(`${r.numero}: el envío por correo funciona en la clínica real`);
                return;
              }
              onToast(`${r.numero}: preparando el envío…`);
              const html = htmlReceta(r, contexto, membreteHTML(marca, contexto?.clinica || "Clínica"));
              const blob = await pdfBlobDeHtml(html, "a5");
              if (!blob) {
                onToast("No se pudo generar el PDF de la receta. Probá de nuevo.");
                return;
              }
              const archivoBase64 = await blobABase64(blob);
              if (!slug) {
                // Demo: llega de verdad (con el PDF) al correo de quien prueba, tal cual le llega al paciente
                try {
                  const { llegaA } = await mandarPruebaDemo({
                    para: `${contexto?.paciente || "el paciente"} (${email})`,
                    asunto,
                    texto: mensaje || `Receta ${r.numero}`,
                    adjunto: { nombre: `receta-${r.numero}.pdf`.replace(/[^\w .()-]/g, "-"), base64: archivoBase64 },
                  });
                  setEnviarId(null);
                  onToast(`${r.numero}: receta enviada. En esta prueba llega a ${llegaA}`);
                } catch (err) {
                  onToast(err instanceof Error ? `No se pudo enviar: ${err.message}` : "No se pudo enviar la receta.");
                }
                return;
              }
              try {
                await pedirAClinica(slug, "POST", "/recetas/enviar", {
                  para: email,
                  asunto,
                  mensaje,
                  nombrePaciente: contexto?.paciente,
                  numeroReceta: r.numero,
                  nombreClinica: contexto?.clinica,
                  archivoNombre: `receta-${r.numero}.pdf`,
                  archivoBase64,
                });
                setEnviarId(null);
                onToast(`${r.numero}: receta enviada a ${email}`);
              } catch (err) {
                onToast(
                  err instanceof ErrorClinica
                    ? `No se pudo enviar: ${err.message}`
                    : "No se pudo enviar la receta. Probá de nuevo.",
                );
              }
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Estudios y diagnóstico por imagen ───────────── */

function iconoEstudio(tipo: string): LucideIcon {
  if (tipo.startsWith("Fotografía")) return Camera;
  if (tipo.startsWith("Tomografía")) return Activity;
  if (tipo.includes("Bitewing") || tipo.includes("Cefalométrica") || tipo.includes("Oclusal"))
    return ScanLine;
  return FileText;
}

/* Ilustración de ejemplo cuando el estudio no tiene imagen adjunta (según el tipo de estudio). */
function IlustracionEstudio({ tipo, className = "" }: { tipo: string; className?: string }) {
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

function VistaEstudio({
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

function EstudioForm({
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

function VisorEstudio({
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
function GaleriaTab({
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
                      <BotonMini compacto icon={Share2} label="Compartir" onClick={() => onCompartir(s)} />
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
function CompararTab({ estudios }: { estudios: EstudioPaciente[] }) {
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
function AnotacionesTab({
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
function VinculadosTab({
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
function DiagnosticoForm({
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

function DiagnosticoTab({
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

function FotografiaForm({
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

function CompararFotografias({ fotografias }: { fotografias: FotografiaClinica[] }) {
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

function SimulacionForm({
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

function FotografiasSec({ datos, cambiar, onToast }: PropsSeccion) {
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
                    <img src={f.url} alt={f.tipo} className="h-full w-full object-cover transition duration-500 group-hover/foto:scale-105" />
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
type TabEstudios =
  "galeria" | "fotografias" | "comparar" | "anotaciones" | "vinculados" | "diagnostico";

/* ───────────── Órdenes de estudio ─────────────
   El profesional pide el estudio con un toque: sale un PDF con el membrete de la clínica para
   mandarlo por WhatsApp al paciente (o al centro radiológico). Queda «Pendiente» en la ficha
   hasta que llega; si tarda más de DIAS_ORDEN_PENDIENTE días, avisa: recordatorio en
   Notificaciones (todos los planes) y, si la clínica lo activa, una automatización le escribe
   al paciente (planes con Automatizaciones). */

export const DIAS_ORDEN_PENDIENTE = 7;
const TIPOS_ORDEN = TIPOS_ESTUDIO.filter((t) => !/^Fotograf/.test(t));

/** «3» → 31…38; «36, 4» → «36, 41»… (numeración FDI) */
function sugerirPiezas(texto: string): string[] {
  const partes = texto.trim().split(/[\s,]+/).filter(Boolean);
  const ultima = partes.at(-1) ?? "";
  if (!/^\d{1,2}$/.test(ultima)) return [];
  const antes = partes.slice(0, -1).map((x) => `${x}, `).join("");
  return PIEZAS_FDI.filter((p) => p.startsWith(ultima) && p !== ultima)
    .slice(0, 8)
    .map((p) => `${antes}${p}`);
}

const diasDesde = (iso: string) => Math.max(0, Math.floor((Date.parse(hoyISO()) - Date.parse(iso)) / 86_400_000));

function htmlOrden(o: OrdenEstudio, contexto?: ContextoPaciente, membrete = "") {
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

async function enviarOrdenWhatsApp(
  o: OrdenEstudio,
  contexto: ContextoPaciente | undefined,
  membrete: string,
  onToast: (m: string) => void,
) {
  const nombre = (contexto?.paciente ?? "").split(" ")[0] || "";
  const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 Te enviamos la orden para tu ${o.tipo.toLowerCase()}${o.piezas ? ` (piezas ${o.piezas})` : ""}${o.centro ? `. Podés hacerla en ${o.centro}` : ""}.\n\nCuando tengas el estudio, mandanos por acá una foto o el archivo y lo sumamos a tu ficha. ¡Gracias!\n\n${contexto?.clinica || "La clínica"}`;
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (typeof nav.share === "function" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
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
  window.open(`https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
  if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
}

function OrdenEstudioForm({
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
    const perfil = miembros.find((m) => `${m.firstName} ${m.lastName}`.trim() === profesional.trim());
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
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={INPUT} />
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
          <input value={zona} onChange={(e) => setZona(e.target.value)} className={INPUT} placeholder="Ej: maxilar inferior izquierdo" />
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
          <input value={matricula} onChange={(e) => setMatricula(e.target.value)} className={INPUT} placeholder="Ej: MN 12345" />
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
        <input value={centro} onChange={(e) => setCentro(e.target.value)} className={INPUT} placeholder="Dónde conviene hacerlo" />
      </Field>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
        Es urgente
      </label>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      <Acciones etiqueta="Crear orden" onCancel={onCancel} />
    </form>
  );
}

/** Manda por WhatsApp el enlace para que el paciente suba su estudio (sin iniciar sesión). */
async function pedirEstudioAlPaciente(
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
    const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 Para sumar ${orden ? `tu ${orden.tipo.toLowerCase()}` : "tu estudio"} a tu ficha, subilo desde acá (una foto clara o el PDF del centro radiológico):
${url}

El enlace vence en 14 días. ¡Gracias!
${contexto.clinica || ""}`.trim();
    const numero = numeroWhatsApp(contexto.telefono);
    const destino = `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`;
    if (ventana) ventana.location.href = destino;
    else window.open(destino, "_blank", "noopener,noreferrer");
    onToast(numero ? "Enlace listo: se abrió WhatsApp para mandárselo" : "Enlace listo: elegí el contacto en WhatsApp");
  } catch (e) {
    ventana?.close();
    onToast(e instanceof Error && e.message ? e.message : "No se pudo crear el enlace. Probá de nuevo.");
  }
}

function OrdenesEstudioCard({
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
  const pendientes = ordenes.filter((o) => o.estado === "Pendiente").sort((a, b) => a.fecha.localeCompare(b.fecha));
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
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold uppercase text-destructive">Urgente</span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      atrasada ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {dias === 0 ? "Pedida hoy" : `Pedida hace ${dias} día${dias === 1 ? "" : "s"}`}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {[o.numero, o.piezas && `Piezas ${o.piezas}`, o.centro, o.profesional].filter(Boolean).join(" · ")}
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
                    onClick={() => void descargarPDF(htmlOrden(o, contexto, membrete), `orden-${o.numero}`, "a5")}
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

type ArchivoRapido = {
  id: string;
  archivo: File;
  vista: string;
  tipo: string;
  pieza: string;
  ordenId: number | null;
};

/** Tipo de estudio sugerido: por el nombre del archivo y, si es imagen, por su forma. */
async function sugerirTipoEstudio(f: File): Promise<string> {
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
function sugerirPiezaArchivo(nombre: string): string {
  const m = nombre.match(/(?:^|[^0-9])([1-4][1-8]|[5-8][1-5])(?:[^0-9]|$)/);
  return m?.[1] ?? "";
}

function CargaRapidaEstudios({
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
    const validos = Array.from(lista).filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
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
        const archivo = it.archivo.type.startsWith("image/") ? await achicarFoto(it.archivo, 2400) : it.archivo;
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
    if (fallaron) onToast(`${fallaron} archivo${fallaron === 1 ? "" : "s"} no se pudo subir. Probá de nuevo.`);
    else onToast(`${listos.length} estudio${listos.length === 1 ? "" : "s"} cargado${listos.length === 1 ? "" : "s"}`);
    cerrar();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.03] p-2.5">
        <p className="min-w-0 flex-1 basis-40 text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground">Carga rápida:</span> sacá la foto o subí varios juntos. El tipo y la
          pieza se sugieren solos.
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
        <Modal title={`Cargar ${items.length} estudio${items.length === 1 ? "" : "s"}`} onClose={() => !guardando && cerrar()}>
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
                      onChange={(v) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, tipo: v } : x)))}
                      options={TIPOS_ESTUDIO}
                    />
                  </div>
                  <input
                    value={it.pieza}
                    onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, pieza: e.target.value } : x)))}
                    className={INPUT}
                    placeholder="Pieza"
                    inputMode="numeric"
                    aria-label="Pieza"
                  />
                  <p className="truncate text-[10px] text-muted-foreground">
                    {it.archivo.name}
                    {it.ordenId ? ` · ${pendientes.find((o) => o.id === it.ordenId)?.numero ?? ""}` : ""}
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
function InformeEstudioForm({
  estudio,
  onSubmit,
  onCancel,
}: {
  estudio: EstudioPaciente;
  onSubmit: (cambios: Pick<EstudioPaciente, "diagnostico" | "observaciones" | "profesional" | "informadoEl" | "estadoInforme">) => void;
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
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-primary/80">Plantillas</p>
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
        <p className="-mt-1 text-[11px] text-amber-700 dark:text-amber-300">Completá los espacios marcados con ___.</p>
      )}
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Informa">
          <input list="dl-profesionales" value={profesional} onChange={(e) => setProfesional(e.target.value)} className={INPUT} placeholder="Profesional" />
        </Field>
        <Field label="Observaciones">
          <input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={INPUT} placeholder="Opcional" />
        </Field>
      </div>
      {puedeGuardar && texto.trim() && (
        guardandoPlantilla ? (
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
        )
      )}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      <Acciones etiqueta="Guardar informe" onCancel={onCancel} />
    </form>
  );
}

/* ───────────── Compartir el estudio con el paciente ─────────────
   Con un toque: por WhatsApp (con la imagen y lo que se vio, en palabras simples) o visible en
   su Portal del paciente (respeta quién puede enviar al portal). */
function CompartirEstudio({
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
      if (estudio.url && esImagen(estudio.archivoNombre || estudio.url) && typeof nav.share === "function" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
        const blob = await (await fetch(estudio.url)).blob();
        const archivo = new File([blob], estudio.archivoNombre || "estudio.jpg", { type: blob.type || "image/jpeg" });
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
    window.open(`https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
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
        <p className="text-[12px] text-muted-foreground">Todavía no tiene informe: se manda solo el estudio.</p>
      )}
      <div className="rounded-xl border border-border bg-background/60 p-3 text-[12px] whitespace-pre-line text-foreground/80 [overflow-wrap:anywhere]">{texto}</div>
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
          {automatico ? "Ya lo ve en su portal" : enPortal ? "En su portal · quitar" : "Mostrar en su portal"}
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

function EstudiosSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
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
                  ? { ...o, estado: "Recibido" as const, recibidoEl: hoyISO(), estudioId: conId.find((e) => e.ordenId === o.id)?.id ?? base }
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
      {tabVisible === "vinculados" && <VinculadosTab datos={datos} cambiar={cambiar} onToast={onToast} />}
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
                    x.id === llegoDe.id ? { ...x, estado: "Recibido" as const, recibidoEl: hoyISO(), estudioId: id } : x,
                  ),
                );
              }
              setAbierto(false);
              setLlegoDe(null);
              setTab("galeria");
              onToast(llegoDe ? `Estudio cargado: la orden ${llegoDe.numero} quedó recibida` : "Estudio cargado");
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
              cambiar("estudios", (prev) => prev.map((x) => (x.id === compartiendo.id ? { ...x, ...cambios } : x)))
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
              cambiar("estudios", (prev) => prev.map((x) => (x.id === informando.id ? { ...x, ...cambios } : x)));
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
                ordenes.reduce((max, x) => Math.max(max, Number(x.numero.replace(/\D/g, "")) || 0), 0) + 1;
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

/* ───────────── Presupuestos ───────────── */

type LineaForm = { descripcion: string; pieza: string; cantidad: string; precio: string };

function PresupuestoForm({
  diagnosticos,
  tratamientos,
  onSubmit,
  onCancel,
}: {
  diagnosticos: DiagnosticoPaciente[];
  tratamientos: TratamientoPaciente[];
  onSubmit: (p: {
    fecha: string;
    lineas: LineaPresupuesto[];
    notas: string;
    diagnosticoId: number | null;
    tratamientoId: number | null;
    profesional: string;
  }) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const [lineas, setLineas] = useState<LineaForm[]>([
    { descripcion: "", pieza: "", cantidad: "1", precio: "" },
  ]);
  const [notas, setNotas] = useState("");
  const [diagnosticoId, setDiagnosticoId] = useState<number | null>(null);
  const [tratamientoId, setTratamientoId] = useState<number | null>(null);
  const [profesional, setProfesional] = useState("");
  const [error, setError] = useState("");

  const total = lineas.reduce(
    (acc, l) => acc + (Number(l.cantidad) || 0) * (Number(l.precio) || 0),
    0,
  );

  const cambiarLinea = (i: number, campo: keyof LineaForm, valor: string) => {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, [campo]: valor } : l)));
    setError("");
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validas = lineas.filter(
      (l) => l.descripcion.trim() && Number(l.cantidad) > 0 && Number(l.precio) > 0,
    );
    if (validas.length === 0) {
      setError("Agregá al menos una práctica con cantidad y precio.");
      return;
    }
    onSubmit({
      fecha,
      notas: notas.trim(),
      diagnosticoId,
      tratamientoId,
      profesional: profesional.trim(),
      lineas: validas.map((l) => ({
        descripcion: l.descripcion.trim(),
        pieza: l.pieza.trim(),
        cantidad: Number(l.cantidad),
        precio: Number(l.precio),
      })),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Diagnóstico relacionado">
          <SelectId
            value={diagnosticoId}
            onChange={setDiagnosticoId}
            opciones={diagnosticos.map((d) => ({
              id: d.id,
              label: d.pieza ? `${d.titulo} · pieza ${d.pieza}` : d.titulo,
            }))}
            placeholder="Sin vincular"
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
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Profesional responsable"
          />
        </Field>
      </div>

      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_56px_60px_96px_28px] gap-2 px-0.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>Práctica</span>
          <span>Pieza</span>
          <span>Cant.</span>
          <span>Precio</span>
          <span />
        </div>
        <div className="space-y-2">
          {lineas.map((l, i) => (
            <div
              key={i}
              className="grid grid-cols-[minmax(0,1fr)_56px_60px_96px_28px] items-center gap-2"
            >
              <input
                autoFocus={i === 0}
                list="dl-practicas"
                value={l.descripcion}
                onChange={(e) => cambiarLinea(i, "descripcion", e.target.value)}
                className={INPUT}
                placeholder="Ej: Limpieza"
              />
              <input
                value={l.pieza}
                onChange={(e) => cambiarLinea(i, "pieza", e.target.value)}
                className={INPUT}
                placeholder="26"
              />
              <input
                type="number"
                min={1}
                value={l.cantidad}
                onChange={(e) => cambiarLinea(i, "cantidad", e.target.value)}
                className={INPUT}
              />
              <input
                type="number"
                min={0}
                value={l.precio}
                onChange={(e) => cambiarLinea(i, "precio", e.target.value)}
                className={INPUT}
                placeholder="0"
              />
              <button
                type="button"
                onClick={() =>
                  setLineas((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev))
                }
                aria-label="Quitar práctica"
                disabled={lineas.length === 1}
                className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setLineas((prev) => [
              ...prev,
              { descripcion: "", pieza: "", cantidad: "1", precio: "" },
            ])
          }
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"
        >
          <Plus className="size-3.5" />
          Agregar práctica
        </button>
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
      </div>

      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Condiciones, validez, observaciones…"
        />
      </Field>

      <div className="flex items-center justify-between border-t border-border pt-2">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-lg font-bold">{formatearMonto(total)}</span>
      </div>

      <Acciones etiqueta="Crear presupuesto" onCancel={onCancel} />
    </form>
  );
}

function PresupuestosSec({ datos, cambiar, onToast, onSeccion }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);

  const cambiarEstado = (p: PresupuestoPaciente, estado: EstadoPresupuesto) => {
    // TODO backend: PATCH /pacientes/:id/presupuestos/:presupuestoId { estado }
    cambiar("presupuestos", (prev) => prev.map((x) => (x.id === p.id ? { ...x, estado } : x)));
    onToast(`${p.numero}: ${estado.toLowerCase()}`);
  };

  const totalDe = (p: PresupuestoPaciente) =>
    p.lineas.reduce((acc, l) => acc + l.cantidad * l.precio, 0);

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Presupuestos"
        descripcion="Presupuestos con sus prácticas y estado de aprobación."
        etiquetaBoton="Nuevo presupuesto"
        onAgregar={() => setAbierto(true)}
      />
      {datos.presupuestos.length === 0 ? (
        <EstadoVacio
          icon={ReceiptText}
          titulo="Sin presupuestos"
          texto="Cada presupuesto pasa por estos estados:"
          chips={ESTADOS_PRESUPUESTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {datos.presupuestos.map((p) => (
            <li key={p.id} className={ITEM}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{p.numero}</p>
                  <span className="text-[11px] text-muted-foreground">
                    {formatearFecha(p.fecha)}
                  </span>
                  <Badge tono={TONO_PRESUPUESTO[p.estado]}>{p.estado}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold">{formatearMonto(totalDe(p))}</span>
                  <BotonBorrar
                    etiqueta="Eliminar presupuesto"
                    onClick={() => {
                      // TODO backend: DELETE /pacientes/:id/presupuestos/:presupuestoId
                      cambiar("presupuestos", (prev) => prev.filter((x) => x.id !== p.id));
                      onToast("Presupuesto eliminado");
                    }}
                  />
                </div>
              </div>
              <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-background/70 text-xs">
                {p.lineas.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-2.5 py-1.5">
                    <span className="min-w-0 truncate">
                      {l.descripcion}
                      {l.pieza && <span className="text-muted-foreground"> · pieza {l.pieza}</span>}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {l.cantidad} × {formatearMonto(l.precio)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.diagnosticoId && <Badge tono="primary">Diagnóstico vinculado</Badge>}
                {p.tratamientoId && <Badge tono="verde">Tratamiento vinculado</Badge>}
                {p.profesional && <Badge tono="gris">{p.profesional}</Badge>}
              </div>
              {p.notas && <p className="mt-1.5 text-xs italic text-muted-foreground">{p.notas}</p>}
              {(p.estado === "Borrador" || p.estado === "Enviado") && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.estado === "Borrador" && (
                    <BotonMini
                      label="Marcar como enviado"
                      onClick={() => cambiarEstado(p, "Enviado")}
                    />
                  )}
                  {p.estado === "Enviado" && (
                    <>
                      <BotonMini
                        icon={Check}
                        label="Aprobado"
                        onClick={() => cambiarEstado(p, "Aprobado")}
                      />
                      <BotonMini
                        icon={X}
                        label="Rechazado"
                        onClick={() => cambiarEstado(p, "Rechazado")}
                      />
                    </>
                  )}
                </div>
              )}
              {p.estado === "Aprobado" && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BotonMini
                    icon={CircleDollarSign}
                    label="Preparar facturación"
                    onClick={() =>
                      onToast(`${p.numero}: facturación pendiente de integración fiscal`)
                    }
                  />
                  {p.tratamientoId && onSeccion && (
                    <BotonMini
                      icon={Stethoscope}
                      label="Ver tratamiento"
                      onClick={() => onSeccion("tratamientos")}
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo presupuesto" onClose={() => setAbierto(false)}>
          <PresupuestoForm
            diagnosticos={datos.diagnosticos}
            tratamientos={datos.tratamientos}
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/presupuestos (el número lo asigna el servidor)
              const siguiente =
                datos.presupuestos.reduce(
                  (max, r) => Math.max(max, Number(r.numero.replace(/\D/g, "")) || 0),
                  0,
                ) + 1;
              const numero = `PR-${String(siguiente).padStart(4, "0")}`;
              cambiar("presupuestos", (prev) => [
                ...prev,
                { ...nuevo, id: Date.now(), numero, estado: "Borrador" as const },
              ]);
              setAbierto(false);
              onToast(`Presupuesto ${numero} creado`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Turnos ───────────── */

/* Los turnos del paciente son los de la Agenda de la empresa (un solo lugar de turnos). */
const ESTADO_DESDE_AGENDA: Record<EstadoTurnoAgenda, EstadoTurnoPaciente> = {
  Pendiente: "Pendiente",
  Confirmada: "Confirmado",
  Atendida: "Atendido",
  Cancelada: "Cancelado",
  Ausente: "Cancelado",
};
const ESTADO_HACIA_AGENDA: Record<EstadoTurnoPaciente, EstadoTurnoAgenda> = {
  Pendiente: "Pendiente",
  Confirmado: "Confirmada",
  Atendido: "Atendida",
  Cancelado: "Cancelada",
};

function turnoDeAgenda(t: TurnoAgenda): TurnoPaciente {
  return {
    id: t.id,
    fecha: t.fecha,
    hora: t.hora,
    motivo: t.tratamiento,
    profesional: t.odontologo,
    sucursal: t.sucursal,
    estado: ESTADO_DESDE_AGENDA[t.estado],
  };
}

function TurnoForm({
  onSubmit,
  onCancel,
  inicialMotivo = "",
  inicialProfesional = "",
  etiqueta = "Agendar turno",
}: {
  onSubmit: (t: Omit<TurnoPaciente, "id" | "estado">) => void;
  onCancel: () => void;
  inicialMotivo?: string;
  inicialProfesional?: string;
  etiqueta?: string;
}) {
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [motivo, setMotivo] = useState(inicialMotivo);
  const profesionales = useProfesionales();
  const [profesional, setProfesional] = useState(
    inicialProfesional && profesionales.includes(inicialProfesional) ? inicialProfesional : (profesionales[0] ?? ""),
  );
  const [sucursal, setSucursal] = useState(SUCURSALES[0] ?? "");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ fecha, hora, motivo: motivo.trim(), profesional: profesional.trim(), sucursal });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha *">
          <input
            autoFocus
            required
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Hora *">
          <input
            required
            type="time"
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Motivo *">
        <input
          required
          list="dl-practicas"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className={INPUT}
          placeholder="Ej: Control, limpieza, urgencia"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Profesional *">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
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
      </div>
      <Acciones etiqueta={etiqueta} onCancel={onCancel} />
    </form>
  );
}

/** Agenda el turno en la Agenda de la empresa (un solo lugar de turnos). Devuelve el error, si hay. */
function agendarTurnoPaciente(
  nuevo: Omit<TurnoPaciente, "id" | "estado">,
  paciente: string,
  extra: { tratamientoId?: number } = {},
): string | null {
  const choque = storeAgenda
    .leer()
    .turnos.some(
      (t) => t.estado !== "Cancelada" && t.fecha === nuevo.fecha && t.hora === nuevo.hora && t.odontologo === nuevo.profesional,
    );
  if (choque) return `${nuevo.profesional} ya tiene un turno a las ${nuevo.hora}`;
  setTurnosStore((prev) => [
    ...prev,
    {
      id: Date.now(),
      fecha: nuevo.fecha,
      hora: nuevo.hora,
      paciente,
      tratamiento: nuevo.motivo,
      odontologo: nuevo.profesional,
      sucursal: nuevo.sucursal || SUCURSALES[0] || "",
      gabinete: "Consultorio 1",
      estado: "Pendiente",
      notas: "",
      ...extra,
    },
  ]);
  return null;
}

function TurnosSec({ datos, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const lista = [...datos.turnos].sort((a, b) =>
    `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`),
  );

  // datos.turnos ya viene de la Agenda (ver SeccionPaciente); los cambios se guardan en la Agenda.
  const cambiarEstado = (t: TurnoPaciente, estado: EstadoTurnoPaciente) => {
    setTurnosStore((prev) =>
      prev.map((x) => (x.id === t.id ? { ...x, estado: ESTADO_HACIA_AGENDA[estado] } : x)),
    );
    onToast(`Turno del ${formatearFecha(t.fecha)}: ${estado.toLowerCase()}`);
  };

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Turnos"
        descripcion="Turnos pasados y próximos del paciente, sincronizados con la Agenda."
        etiquetaBoton="Nuevo turno"
        onAgregar={() => setAbierto(true)}
      />
      {lista.length === 0 ? (
        <EstadoVacio
          icon={CalendarDays}
          titulo="Sin turnos"
          texto="Cada turno pasa por estos estados:"
          chips={ESTADOS_TURNO}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((t) => (
            <li key={t.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <div className="w-24 shrink-0">
                <p className="text-sm font-bold">{formatearFecha(t.fecha)}</p>
                <p className="text-xs text-muted-foreground">{t.hora} hs</p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{t.motivo}</p>
                  <Badge tono={TONO_TURNO[t.estado]}>{t.estado}</Badge>
                </div>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                  {t.profesional && <span>{t.profesional}</span>}
                  {t.sucursal && <span>{t.sucursal}</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {t.estado === "Pendiente" && (
                  <BotonMini
                    icon={Check}
                    label="Confirmar"
                    onClick={() => cambiarEstado(t, "Confirmado")}
                  />
                )}
                {t.estado === "Confirmado" && (
                  <BotonMini
                    icon={Check}
                    label="Atendido"
                    onClick={() => cambiarEstado(t, "Atendido")}
                  />
                )}
                {(t.estado === "Pendiente" || t.estado === "Confirmado") && (
                  <BotonMini
                    icon={X}
                    label="Cancelar"
                    onClick={() => cambiarEstado(t, "Cancelado")}
                  />
                )}
                <BotonBorrar
                  etiqueta="Eliminar turno"
                  onClick={() => {
                    setTurnosStore((prev) => prev.filter((x) => x.id !== t.id));
                    onToast("Turno eliminado");
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo turno" onClose={() => setAbierto(false)}>
          <TurnoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // Se agenda en la Agenda de la empresa: aparece también en Agenda y Dashboard.
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente");
              if (error) {
                onToast(error);
                return;
              }
              setAbierto(false);
              onToast("Turno agendado (también figura en la Agenda)");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Cuenta corriente ───────────── */

function MovimientoForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (m: Omit<Movimiento, "id">) => void;
  onCancel: () => void;
}) {
  const [tipo, setTipo] = useState<TipoMovimiento>("Cargo");
  const [fecha, setFecha] = useState(hoyISO());
  const [concepto, setConcepto] = useState("");
  const [medio, setMedio] = useState(MEDIOS_PAGO[0]!);
  const [monto, setMonto] = useState("");
  const [notas, setNotas] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      tipo,
      fecha,
      concepto: concepto.trim(),
      medio: tipo === "Pago" ? medio : "",
      monto: Number(monto),
      notas: notas.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de movimiento *">
          <SelectField
            value={tipo}
            onChange={(v) => setTipo(v as TipoMovimiento)}
            options={TIPOS_MOVIMIENTO}
          />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Concepto *">
        <input
          autoFocus
          required
          list="dl-practicas"
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          className={INPUT}
          placeholder={tipo === "Pago" ? "Ej: Pago de tratamiento" : "Ej: Endodoncia pieza 26"}
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        {tipo === "Pago" && (
          <Field label="Medio de pago">
            <SelectField value={medio} onChange={setMedio} options={MEDIOS_PAGO} />
          </Field>
        )}
        <Field label="Monto (ARS) *">
          <input
            required
            type="number"
            min={1}
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className={INPUT}
            placeholder="0"
          />
        </Field>
      </div>
      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Observaciones…"
        />
      </Field>
      <Acciones etiqueta="Guardar movimiento" onCancel={onCancel} />
    </form>
  );
}

function ResumenCuenta({
  etiqueta,
  valor,
  icon: Icon,
  tono,
}: {
  etiqueta: string;
  valor: string;
  icon: LucideIcon;
  tono?: string;
}) {
  return (
    // Etiqueta e ícono arriba; el valor usa todo el ancho y nunca se parte (fecha · hora, $ 35.000).
    <div className="group @container relative flex min-h-[80px] min-w-0 flex-col gap-1.5 overflow-hidden rounded-[20px] border border-transparent p-2.5 shadow-[0_14px_32px_-24px_rgba(76,29,149,0.55)] transition duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-0.5 sm:min-h-[88px] sm:p-3.5">
      <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-gradient-to-br from-primary/15 to-fuchsia-400/15 blur-2xl transition group-hover:scale-125" />
      <div className="relative flex items-start justify-between gap-1.5">
        <p className="min-w-0 text-[9.5px] font-bold uppercase leading-tight tracking-[0.02em] text-muted-foreground sm:text-[10px] sm:tracking-[0.1em]">
          {etiqueta}
        </p>
        <span className="hidden size-6 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.9)] @[8.5rem]:grid sm:size-9 sm:rounded-xl">
          <Icon className="size-3 sm:size-4" />
        </span>
      </div>
      <p
        className={`relative mt-auto whitespace-nowrap font-bold leading-tight tracking-tight tabular-nums ${tono ?? "text-foreground"}`}
        style={{ fontSize: `clamp(11px, calc(100cqi / ${Math.max(1, valor.length * 0.62).toFixed(2)}), 18px)` }}
      >
        {valor}
      </p>
    </div>
  );
}

function CuentaSec({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const lista = [...datos.cuenta].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const cargos = datos.cuenta
    .filter((m) => m.tipo === "Cargo")
    .reduce((acc, m) => acc + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((acc, m) => acc + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((acc, m) => acc + m.monto, 0);
  const saldo = cargos - pagos - creditos;

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Cuenta corriente"
        descripcion="Cargos, pagos y saldo del paciente."
        etiquetaBoton="Nuevo movimiento"
        onAgregar={() => setAbierto(true)}
      />

      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
        <ResumenCuenta etiqueta="Cargos" valor={formatearMonto(cargos)} icon={ReceiptText} />
        <ResumenCuenta
          etiqueta="Pagos y créditos"
          valor={formatearMonto(pagos + creditos)}
          icon={Check}
          tono="text-emerald-600"
        />
        <ResumenCuenta
          etiqueta={saldo > 0 ? "Saldo adeudado" : "Saldo"}
          valor={formatearMonto(Math.abs(saldo))}
          icon={Wallet}
          tono={saldo > 0 ? "text-destructive" : saldo < 0 ? "text-emerald-600" : ""}
        />
      </div>

      {lista.length === 0 ? (
        <EstadoVacio
          icon={Wallet}
          titulo="Sin movimientos"
          texto="Tipos de movimiento disponibles:"
          chips={TIPOS_MOVIMIENTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((m) => (
            <li key={m.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <div className="w-24 shrink-0">
                <p className="text-sm font-bold">{formatearFecha(m.fecha)}</p>
                <Badge tono={TONO_MOVIMIENTO[m.tipo]}>{m.tipo}</Badge>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{m.concepto}</p>
                <p className="text-[11px] text-muted-foreground">{m.medio || "—"}</p>
                {m.notas && <p className="text-xs italic text-muted-foreground">{m.notas}</p>}
              </div>
              <p
                className={`text-base font-bold ${m.tipo === "Cargo" ? "text-foreground" : "text-emerald-600"}`}
              >
                {m.tipo === "Cargo" ? "" : "− "}
                {formatearMonto(m.monto)}
              </p>
              <BotonBorrar
                etiqueta="Eliminar movimiento"
                onClick={() => {
                  // TODO backend: DELETE /pacientes/:id/cuenta/:movimientoId
                  cambiar("cuenta", (prev) => prev.filter((x) => x.id !== m.id));
                  onToast("Movimiento eliminado");
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo movimiento" onClose={() => setAbierto(false)}>
          <MovimientoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/cuenta
              cambiar("cuenta", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Movimiento guardado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Profesionales ───────────── */

function ProfesionalForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (p: Omit<ProfesionalPaciente, "id">) => void;
  onCancel: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const [especialidad, setEspecialidad] = useState("");
  const [rol, setRol] = useState<RolProfesional>("Principal");
  const [desde, setDesde] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ nombre: nombre.trim(), especialidad: especialidad.trim(), rol, desde });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Profesional *">
        <input
          autoFocus
          required
          list="dl-profesionales"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className={INPUT}
          placeholder="Nombre y apellido"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Especialidad">
          <input
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value)}
            className={INPUT}
            placeholder="Ej: Odontología general"
          />
        </Field>
        <Field label="Rol">
          <SelectField
            value={rol}
            onChange={(v) => setRol(v as RolProfesional)}
            options={ROLES_PROFESIONAL}
          />
        </Field>
      </div>
      <Field label="Atiende desde">
        <input
          type="date"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
          className={INPUT}
        />
      </Field>
      <Acciones etiqueta="Agregar profesional" onCancel={onCancel} />
    </form>
  );
}

function ProfesionalesSec({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Profesionales"
        descripcion="Profesionales que atienden al paciente."
        etiquetaBoton="Agregar profesional"
        onAgregar={() => setAbierto(true)}
      />
      {datos.profesionales.length === 0 ? (
        <EstadoVacio
          icon={HeartPulse}
          titulo="Sin profesionales asignados"
          texto="Roles disponibles:"
          chips={ROLES_PROFESIONAL}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {datos.profesionales.map((p) => (
            <li key={p.id} className={`${ITEM} flex items-center gap-3`}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-[oklch(0.45_0.2_290)] text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25">
                {iniciales(p.nombre)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">{p.especialidad || "—"}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge tono="primary">{p.rol}</Badge>
                  {p.desde && (
                    <span className="text-[11px] text-muted-foreground">
                      Desde {formatearFecha(p.desde)}
                    </span>
                  )}
                </div>
              </div>
              <BotonBorrar
                etiqueta="Quitar profesional"
                onClick={() => {
                  // TODO backend: DELETE /pacientes/:id/profesionales/:profesionalId
                  cambiar("profesionales", (prev) => prev.filter((x) => x.id !== p.id));
                  onToast("Profesional quitado");
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Agregar profesional" onClose={() => setAbierto(false)}>
          <ProfesionalForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/profesionales
              cambiar("profesionales", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Profesional agregado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Laboratorio ───────────── */

/* Laboratorio: se elige uno de la lista (los habituales y los que la clínica ya usó) o se escribe
   el nombre de uno nuevo. Lo escrito queda como sugerencia para la próxima vez. */
function CampoLaboratorio({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const todos = useTodosLosRegistros();
  const usados = Object.values(todos).flatMap((r) => (r?.laboratorio ?? []).map((t) => t.proveedor?.trim() ?? ""));
  // Primero los laboratorios del directorio de la clínica (Laboratorio → Todos los laboratorios)
  const directorio = storeLaboratorios.usar().laboratorios.map((l) => l.nombre);
  // Solo laboratorios REALES de la clínica: su directorio + los que ya usó. Sin nombres inventados.
  // Si no hay ninguno, igual se puede escribir el nombre manualmente (el "Otro").
  const opciones = [...new Set([...directorio, ...usados.filter(Boolean)])].slice(0, 8);
  return (
    <div className="space-y-2">
      <datalist id="dl-laboratorios">
        {opciones.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <input
        list="dl-laboratorios"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
        placeholder="Elegí uno o escribí el nombre de tu laboratorio"
        maxLength={80}
      />
      <div className="flex flex-wrap gap-1.5">
        {opciones.map((n) => {
          const on = valor.trim().toLowerCase() === n.toLowerCase();
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(on ? "" : n)}
              aria-pressed={on}
              className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                on
                  ? "border-primary bg-gradient-to-r from-primary to-fuchsia-500 text-white shadow-[0_6px_16px_-8px_rgba(124,58,237,0.9)]"
                  : "border-primary/15 bg-white text-muted-foreground hover:-translate-y-px hover:border-primary/40 hover:text-primary"
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LaboratorioForm({
  inicial,
  onSubmit,
  onCancel,
}: {
  inicial?: TrabajoLaboratorio | undefined;
  onSubmit: (t: Omit<TrabajoLaboratorio, "id" | "estado">) => void;
  onCancel: () => void;
}) {
  const profesionales = useProfesionales();
  const moneda = useCodigoMoneda();
  const [tipo, setTipo] = useState(inicial?.tipo ?? TIPOS_TRABAJO_LAB[0] ?? "");
  const [pieza, setPieza] = useState(inicial?.pieza ?? "");
  const [material, setMaterial] = useState(inicial?.material ?? MATERIALES_LAB[0] ?? "");
  const [color, setColor] = useState(inicial?.color ?? "");
  const [proveedor, setProveedor] = useState(inicial?.proveedor ?? "");
  const [profesional, setProfesional] = useState(inicial?.profesional ?? profesionales[0] ?? "");
  const [fechaEnvio, setFechaEnvio] = useState(inicial?.fechaEnvio ?? hoyISO());
  const [fechaEntregaEstimada, setFechaEntregaEstimada] = useState(
    inicial?.fechaEntregaEstimada ?? "",
  );
  const [costo, setCosto] = useState(inicial?.costo ? String(inicial.costo) : "");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [error, setError] = useState("");
  // Lista de precios del laboratorio: completa costo y entrega (si no los tocaste a mano)
  const directorio = storeLaboratorios.usar().laboratorios;
  const lista = precioDeLista(directorio, proveedor, tipo);
  const [costoAMano, setCostoAMano] = useState(!!inicial);
  const [entregaAMano, setEntregaAMano] = useState(!!inicial?.fechaEntregaEstimada);
  useEffect(() => {
    if (!lista) return;
    if (!costoAMano) setCosto(String(lista.precio || ""));
    if (!entregaAMano && lista.dias > 0 && fechaEnvio) setFechaEntregaEstimada(sumarDiasLab(fechaEnvio, lista.dias));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista?.id, lista?.precio, lista?.dias, fechaEnvio]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (fechaEntregaEstimada && fechaEntregaEstimada < fechaEnvio) {
      setError("La entrega estimada no puede ser anterior a la fecha de envío.");
      return;
    }
    onSubmit({
      tipo,
      pieza: pieza.trim(),
      material,
      color,
      proveedor: proveedor.trim(),
      profesional,
      fechaEnvio,
      fechaEntregaEstimada,
      costo: Number(costo) || 0,
      notas: notas.trim(),
      historial: inicial?.historial ?? [],
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de trabajo *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_TRABAJO_LAB} />
        </Field>
        <Field label="Pieza / zona">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 21, arcada superior"
          />
        </Field>
        <Field label="Material">
          <SelectField value={material} onChange={setMaterial} options={MATERIALES_LAB} />
        </Field>
        <Field label="Color (escala VITA)">
          <SelectField
            value={color}
            onChange={setColor}
            options={COLORES_VITA}
            placeholder="Sin especificar"
          />
        </Field>
        <Field label="Laboratorio proveedor">
          <CampoLaboratorio valor={proveedor} onChange={setProveedor} />
        </Field>
        <Field label="Profesional">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label="Fecha de envío">
          <input
            type="date"
            value={fechaEnvio}
            onChange={(e) => setFechaEnvio(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Entrega estimada">
          <input
            type="date"
            value={fechaEntregaEstimada}
            onChange={(e) => {
              setFechaEntregaEstimada(e.target.value);
              setEntregaAMano(true);
            }}
            className={INPUT}
          />
        </Field>
        <Field label={`Costo del laboratorio (${moneda})`}>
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
      </div>
      {lista && (
        <p className="rounded-xl bg-primary/[0.05] px-3 py-2 text-xs text-muted-foreground">
          Lista de {proveedor.trim()}: <b className="text-foreground">{formatearMonto(lista.precio)}</b>
          {lista.dias > 0 ? ` · tarda ${lista.dias} días` : ""}
          {(costoAMano && Number(costo) !== lista.precio) || (entregaAMano && lista.dias > 0) ? (
            <button
              type="button"
              onClick={() => {
                setCostoAMano(false);
                setEntregaAMano(false);
                setCosto(String(lista.precio || ""));
                if (lista.dias > 0 && fechaEnvio) setFechaEntregaEstimada(sumarDiasLab(fechaEnvio, lista.dias));
              }}
              className="ml-2 font-semibold text-primary underline-offset-2 hover:underline"
            >
              Usar la lista
            </button>
          ) : null}
        </p>
      )}
      <Field label="Notas / especificaciones">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Forma, textura, oclusión, observaciones para el técnico…"
        />
      </Field>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones
        etiqueta={inicial ? "Guardar cambios" : "Enviar a laboratorio"}
        onCancel={onCancel}
      />
    </form>
  );
}

/** Fecha ISO `n` días después de `f`. */
function sumarDiasLab(f: string, n: number) {
  const d = new Date(`${f}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Fecha ISO dentro de n días (para proponer la nueva entrega). */
function enDiasISO(n: number) {
  const d = new Date(`${hoyISO()}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* Prueba en boca: si hay que ajustar, el trabajo vuelve al laboratorio con nueva entrega. */
function PruebaLaboratorioForm({
  trabajo,
  onSubmit,
  onCancel,
}: {
  trabajo: TrabajoLaboratorio;
  onSubmit: (p: Omit<PruebaLaboratorio, "id">, nuevaEntrega: string) => void;
  onCancel: () => void;
}) {
  const hechas = new Set((trabajo.pruebas ?? []).filter((p) => p.resultado === "Aprobada").map((p) => p.etapa));
  const [etapa, setEtapa] = useState(ETAPAS_PRUEBA_LAB.find((e) => !hechas.has(e)) ?? ETAPAS_PRUEBA_LAB[0]!);
  const [resultado, setResultado] = useState<PruebaLaboratorio["resultado"]>("Aprobada");
  const [nota, setNota] = useState("");
  const [nuevaEntrega, setNuevaEntrega] = useState(enDiasISO(7));
  const [error, setError] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (resultado === "Ajustar" && !nota.trim()) {
      setError("Contale al laboratorio qué hay que ajustar.");
      return;
    }
    if (resultado === "Ajustar" && (!nuevaEntrega || nuevaEntrega < hoyISO())) {
      setError("Indicá la nueva entrega (desde hoy en adelante).");
      return;
    }
    onSubmit({ etapa, fecha: hoyISO(), resultado, nota: nota.trim() }, resultado === "Ajustar" ? nuevaEntrega : "");
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
      </p>
      <Field label="Etapa">
        <SelectField value={etapa} onChange={setEtapa} options={ETAPAS_PRUEBA_LAB} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["Aprobada", "Salió bien"],
            ["Ajustar", "Hay que ajustar"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={resultado === v}
            onClick={() => {
              setResultado(v);
              setError("");
            }}
            className={`min-h-11 rounded-xl border px-3 text-sm font-semibold transition ${
              resultado === v
                ? v === "Aprobada"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-amber-300 bg-amber-50 text-amber-700"
                : "border-primary/15 bg-card text-muted-foreground hover:border-primary/30"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <Field label={resultado === "Ajustar" ? "Qué hay que ajustar *" : "Notas"}>
        <textarea
          rows={2}
          value={nota}
          onChange={(e) => {
            setNota(e.target.value);
            setError("");
          }}
          className={TEXTAREA}
          placeholder={resultado === "Ajustar" ? "Ej: abrir contacto distal, bajar oclusión, aclarar el color…" : "Opcional"}
        />
      </Field>
      {resultado === "Ajustar" && (
        <Field label="Nueva entrega estimada *">
          <input type="date" value={nuevaEntrega} min={hoyISO()} onChange={(e) => setNuevaEntrega(e.target.value)} className={INPUT} />
        </Field>
      )}
      {resultado === "Ajustar" && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          El trabajo vuelve al laboratorio y queda «Enviado» de nuevo.
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones etiqueta={resultado === "Ajustar" ? "Volver a enviar" : "Guardar prueba"} onCancel={onCancel} />
    </form>
  );
}

/* Repetición: el trabajo vuelve al laboratorio por un problema (garantía o con costo). */
function RepeticionLaboratorioForm({
  trabajo,
  onSubmit,
  onCancel,
}: {
  trabajo: TrabajoLaboratorio;
  onSubmit: (r: Omit<RepeticionLaboratorio, "id">) => void;
  onCancel: () => void;
}) {
  const moneda = useCodigoMoneda();
  const [motivo, setMotivo] = useState(MOTIVOS_REPETICION_LAB[0]!);
  const [detalle, setDetalle] = useState("");
  const [garantia, setGarantia] = useState(true);
  const [costoExtra, setCostoExtra] = useState("");
  const [nuevaEntrega, setNuevaEntrega] = useState(enDiasISO(7));
  const [error, setError] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (motivo === "Otro" && !detalle.trim()) {
      setError("Escribí el motivo.");
      return;
    }
    if (!nuevaEntrega || nuevaEntrega < hoyISO()) {
      setError("Indicá la nueva entrega (desde hoy en adelante).");
      return;
    }
    onSubmit({
      fecha: hoyISO(),
      motivo,
      detalle: detalle.trim(),
      garantia,
      costoExtra: garantia ? 0 : Number(costoExtra) || 0,
      nuevaEntrega,
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
        {(trabajo.repeticiones?.length ?? 0) > 0 ? ` · ya volvió ${trabajo.repeticiones!.length} ${trabajo.repeticiones!.length === 1 ? "vez" : "veces"}` : ""}
      </p>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Motivo">
          <SelectField value={motivo} onChange={(v) => { setMotivo(v); setError(""); }} options={MOTIVOS_REPETICION_LAB} />
        </Field>
        <Field label="Nueva entrega estimada *">
          <input type="date" value={nuevaEntrega} min={hoyISO()} onChange={(e) => setNuevaEntrega(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <Field label={motivo === "Otro" ? "Detalle *" : "Detalle para el laboratorio"}>
        <textarea
          rows={2}
          value={detalle}
          onChange={(e) => {
            setDetalle(e.target.value);
            setError("");
          }}
          className={TEXTAREA}
          placeholder="Ej: no asienta en mesial, el color quedó más oscuro que el 21…"
        />
      </Field>
      <label className="flex items-center gap-2 rounded-xl border border-primary/10 bg-primary/[0.03] px-3 py-2.5 text-sm font-medium">
        <input type="checkbox" checked={garantia} onChange={(e) => setGarantia(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
        Va por garantía (sin costo)
      </label>
      {!garantia && (
        <Field label={`Costo extra del laboratorio (${moneda})`}>
          <input type="number" min={0} value={costoExtra} onChange={(e) => setCostoExtra(e.target.value)} className={INPUT} placeholder="0" />
        </Field>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones etiqueta="Volver a enviar" onCancel={onCancel} />
    </form>
  );
}

/** El trabajo vuelve al laboratorio: queda «Enviado» de nuevo (con nueva entrega si se indicó). */
function volverAlLaboratorio(t: TrabajoLaboratorio, nuevaEntrega: string, extra: Partial<TrabajoLaboratorio>): TrabajoLaboratorio {
  const { avisadoPaciente: _a, reclamadoEl: _r, ...resto } = t;
  return {
    ...resto,
    ...extra,
    estado: "Enviado",
    fechaEntregaEstimada: nuevaEntrega || "",
    historial: [
      ...(t.historial ?? []).filter((h) => h.estado !== "Enviado" && h.estado !== "En proceso" && h.estado !== "Listo para retirar" && h.estado !== "Entregado"),
      { estado: "Enviado", fecha: hoyISO() },
    ],
  };
}

/* Pruebas y repeticiones del trabajo, en una línea compacta. */
function SeguimientoPruebas({ t }: { t: TrabajoLaboratorio }) {
  const pruebas = t.pruebas ?? [];
  const reps = t.repeticiones ?? [];
  if (!pruebas.length && !reps.length) return null;
  return (
    <div className="mt-2.5 space-y-1.5">
      {pruebas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-muted-foreground">Pruebas:</span>
          {pruebas.map((p) => (
            <span
              key={p.id}
              title={p.nota || undefined}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                p.resultado === "Aprobada" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              }`}
            >
              {p.resultado === "Aprobada" ? <Check className="size-3" /> : <RotateCcw className="size-3" />}
              {p.etapa} {formatearFecha(p.fecha).slice(0, 5)}
            </span>
          ))}
        </div>
      )}
      {reps.map((r, i) => (
        <p key={r.id} className="rounded-lg bg-rose-50/70 px-2.5 py-1.5 text-[11.5px] text-rose-800">
          <span className="font-semibold">
            Repetición {reps.length > 1 ? `${i + 1} ` : ""}· {r.motivo}
          </span>
          {r.detalle ? ` — ${r.detalle}` : ""}
          <span className="text-rose-700/80">
            {" "}
            · {formatearFecha(r.fecha).slice(0, 5)} · {r.garantia ? "garantía" : r.costoExtra ? `costo extra ${formatearMonto(r.costoExtra)}` : "con costo"}
          </span>
        </p>
      ))}
      {pruebas.some((p) => p.resultado === "Ajustar" && p.nota) && (
        <p className="text-[11px] text-muted-foreground">
          Último ajuste pedido: {[...pruebas].reverse().find((p) => p.resultado === "Ajustar")?.nota}
        </p>
      )}
    </div>
  );
}

const MAX_ARCHIVOS_LAB = 10;
const MAX_PESO_LAB = 10 * 1024 * 1024;
const pesoLegible = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
/** Etiqueta corta del tipo de archivo (STL, PDF, ZIP…). */
const extensionLab = (nombre: string) => (nombre.split(".").pop() ?? "").slice(0, 4).toUpperCase() || "ARCH";

/* Fotos y archivos del trabajo: van SIEMPRE a Cloudinary (en los datos queda solo la dirección). */
function ArchivosLaboratorio({
  trabajo,
  onGuardar,
  onCerrar,
  onToast,
}: {
  trabajo: TrabajoLaboratorio;
  onGuardar: (archivos: ArchivoLaboratorio[]) => void;
  onCerrar: () => void;
  onToast: (m: string) => void;
}) {
  const [archivos, setArchivos] = useState<ArchivoLaboratorio[]>(trabajo.archivos ?? []);
  const [categoria, setCategoria] = useState(CATEGORIAS_ARCHIVO_LAB[0]!);
  const [subiendo, setSubiendo] = useState<{ hecho: number; total: number } | null>(null);
  const camara = useRef<HTMLInputElement>(null);
  const selector = useRef<HTMLInputElement>(null);

  const agregar = async (lista: FileList | null) => {
    if (!lista?.length) return;
    const libres = MAX_ARCHIVOS_LAB - archivos.length;
    if (libres <= 0) {
      onToast(`Hasta ${MAX_ARCHIVOS_LAB} archivos por trabajo`);
      return;
    }
    const todos = Array.from(lista);
    const grandes = todos.filter((f) => f.size > MAX_PESO_LAB);
    const validos = todos.filter((f) => f.size <= MAX_PESO_LAB).slice(0, libres);
    if (grandes.length) onToast(`${grandes.map((f) => f.name).join(", ")}: supera los 10 MB`);
    setSubiendo({ hecho: 0, total: validos.length });
    const nuevos: ArchivoLaboratorio[] = [];
    let fallaron = 0;
    for (const [i, f] of validos.entries()) {
      try {
        const esFoto = f.type.startsWith("image/") && !/heic/i.test(f.type);
        const enNube = archivosEnLaNube();
        // Sin nube (demo en este navegador) las fotos quedan más chicas y no entran archivos pesados
        const archivo = esFoto ? await achicarFoto(f, enNube ? 2400 : 1200) : f;
        if (!enNube && archivo.size > 1_500_000) throw new Error("En este demo, los archivos de más de 1,5 MB no se pueden guardar.");
        const url = await guardarArchivo(archivo, { nombre: f.name });
        if (!url) throw new Error("vacío");
        nuevos.push({ id: Date.now() + i, nombre: f.name, url, categoria, fecha: hoyISO(), peso: archivo.size });
      } catch (e) {
        fallaron++;
        if (fallaron === 1 && e instanceof Error && e.message) onToast(e.message);
      }
      setSubiendo({ hecho: i + 1, total: validos.length });
    }
    setSubiendo(null);
    if (nuevos.length) {
      const total = [...archivos, ...nuevos];
      setArchivos(total);
      onGuardar(total);
      onToast(`${nuevos.length} archivo${nuevos.length === 1 ? "" : "s"} adjuntado${nuevos.length === 1 ? "" : "s"}`);
    }
  };

  const quitar = (a: ArchivoLaboratorio) => {
    const total = archivos.filter((x) => x.id !== a.id);
    setArchivos(total);
    onGuardar(total);
    onToast("Archivo quitado del trabajo");
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
      </p>
      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-foreground/80">¿Qué vas a adjuntar?</p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIAS_ARCHIVO_LAB.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={categoria === c}
              onClick={() => setCategoria(c)}
              className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                categoria === c ? "bg-primary text-primary-foreground" : "bg-primary/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!!subiendo} onClick={() => camara.current?.click()} className="btn-ce-outline !min-h-11">
          <Camera className="size-4" /> Sacar foto
        </button>
        <button type="button" disabled={!!subiendo} onClick={() => selector.current?.click()} className="btn-ce !min-h-11">
          <Upload className="size-4" /> Subir archivos
        </button>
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
          ref={selector}
          type="file"
          multiple
          accept="image/*,.pdf,.stl,.ply,.obj,.zip,.dcm"
          className="hidden"
          onChange={(e) => {
            void agregar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">
        Fotos, PDF, escaneos STL / PLY / OBJ o ZIP · hasta {MAX_ARCHIVOS_LAB} archivos de 10 MB cada uno.
      </p>
      {subiendo && (
        <p className="flex items-center gap-2 rounded-xl bg-primary/[0.06] px-3 py-2 text-xs font-medium text-primary">
          <Loader2 className="size-4 animate-spin" /> Subiendo {subiendo.hecho + 1 > subiendo.total ? subiendo.total : subiendo.hecho + 1} de {subiendo.total}…
        </p>
      )}
      {archivos.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {archivos.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5 rounded-xl border border-primary/10 bg-card p-2">
              <a href={a.url} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-center gap-2.5">
                {esImagenLab(a) ? (
                  <img src={a.url} alt={a.nombre} className="size-11 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-[10px] font-bold text-primary">
                    {extensionLab(a.nombre)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{a.nombre}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {a.categoria} · {pesoLegible(a.peso)}
                  </span>
                </span>
              </a>
              <BotonBorrar etiqueta={`Quitar ${a.nombre}`} compacto onClick={() => quitar(a)} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onCerrar} disabled={!!subiendo} className={BTN_PRIMARIO}>
          Listo
        </button>
      </div>
    </div>
  );
}

/* Miniaturas de los archivos del trabajo (abren el original). */
function MiniaturasLaboratorio({ t, onAbrir }: { t: TrabajoLaboratorio; onAbrir: () => void }) {
  const archivos = t.archivos ?? [];
  if (!archivos.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {archivos.slice(0, 6).map((a) => (
        <a key={a.id} href={a.url} target="_blank" rel="noreferrer" title={`${a.categoria}: ${a.nombre}`} className="shrink-0">
          {esImagenLab(a) ? (
            <img src={a.url} alt={a.nombre} className="size-10 rounded-lg border border-primary/10 object-cover" loading="lazy" />
          ) : (
            <span className="grid size-10 place-items-center rounded-lg border border-primary/10 bg-primary/[0.06] text-[9.5px] font-bold text-primary">
              {extensionLab(a.nombre)}
            </span>
          )}
        </a>
      ))}
      {archivos.length > 6 && (
        <button type="button" onClick={onAbrir} className="grid size-10 place-items-center rounded-lg bg-muted text-[11px] font-bold text-muted-foreground">
          +{archivos.length - 6}
        </button>
      )}
    </div>
  );
}

/** Días entre hoy y la entrega estimada (negativo = demorado). */
function diasParaEntrega(t: TrabajoLaboratorio) {
  if (!t.fechaEntregaEstimada) return null;
  const hoy = new Date(`${hoyISO()}T12:00:00`).getTime();
  const entrega = new Date(`${t.fechaEntregaEstimada}T12:00:00`).getTime();
  return Math.round((entrega - hoy) / 86_400_000);
}

function avisoEntrega(t: TrabajoLaboratorio): { texto: string; tono: Tono } | null {
  if (t.estado === "Entregado" || t.estado === "Listo para retirar") return null;
  const dias = diasParaEntrega(t);
  if (dias === null) return null;
  if (dias < 0)
    return {
      texto: `Demorado ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`,
      tono: "rojo",
    };
  if (dias === 0) return { texto: "Llega hoy", tono: "ambar" };
  if (dias === 1) return { texto: "Llega mañana", tono: "ambar" };
  return { texto: `Llega en ${dias} días`, tono: "gris" };
}

/* Línea de pasos del trabajo (Enviado → En proceso → Listo → Entregado). */
function PasosLaboratorio({ trabajo }: { trabajo: TrabajoLaboratorio }) {
  const actual = ESTADOS_LABORATORIO.indexOf(trabajo.estado);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1">
      {ESTADOS_LABORATORIO.map((estado, i) => {
        const hecho = i <= actual;
        const fecha =
          trabajo.historial?.find((h) => h.estado === estado)?.fecha ??
          (i === 0 ? trabajo.fechaEnvio : "");
        return (
          <li key={estado} className="min-w-0">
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
              {i < ESTADOS_LABORATORIO.length - 1 && (
                <span
                  className={`mx-1 h-0.5 flex-1 rounded-full ${i < actual ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>
            <p
              className={`mt-1 truncate text-[10px] font-semibold ${hecho ? "text-foreground" : "text-muted-foreground"}`}
            >
              {estado}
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

/* Orden de trabajo lista para imprimir y enviar al laboratorio. */
function imprimirOrdenLaboratorio(t: TrabajoLaboratorio, paciente: string) {
  const fila = (k: string, v: string) => (v ? `<tr><th>${k}</th><td>${escapar(v)}</td></tr>` : "");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Orden de laboratorio · ${escapar(paciente)}</title>
  <style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;color:#1f1535;font-size:13px}h1{font-size:20px;margin:0 0 4px}
  .meta{color:#6b6480;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #eee8fb}
  th{width:34%;color:#6d28d9;font-weight:600}.firma{margin-top:48px;border-top:1px solid #999;width:240px;padding-top:6px;font-size:11px;color:#6b6480}</style></head><body>
  <h1>Orden de trabajo de laboratorio</h1><p class="meta">Emitida el ${escapar(formatearFecha(hoyISO()))}</p>
  <table>${fila("Paciente", paciente)}${fila("Trabajo", t.tipo)}${fila("Pieza / zona", t.pieza)}${fila("Material", t.material)}${fila("Color (VITA)", t.color ?? "")}
  ${fila("Laboratorio", t.proveedor)}${fila("Profesional", t.profesional ?? "")}${fila("Fecha de envío", formatearFecha(t.fechaEnvio))}
  ${fila("Entrega estimada", t.fechaEntregaEstimada ? formatearFecha(t.fechaEntregaEstimada) : "")}${fila("Especificaciones", t.notas)}${(() => {
    const r = t.repeticiones?.at(-1);
    const a = [...(t.pruebas ?? [])].reverse().find((p) => p.resultado === "Ajustar");
    const ultR = r ? `${r.motivo}${r.detalle ? `: ${r.detalle}` : ""} (${r.garantia ? "garantía" : "con costo"}, ${formatearFecha(r.fecha)})` : "";
    const ultA = a ? `${a.etapa}: ${a.nota} (${formatearFecha(a.fecha)})` : "";
    return (r && (!a || r.fecha >= a.fecha) ? fila("Repetición", ultR) : "") + (a && (!r || a.fecha > r.fecha) ? fila("Ajuste pedido", ultA) : "");
  })()}${
    t.archivos?.length
      ? `<tr><th>Archivos adjuntos</th><td>${t.archivos
          .filter((x) => /^https:/.test(x.url))
          .map((x) => `<a href="${escapar(x.url)}">${escapar(x.categoria)}: ${escapar(x.nombre)}</a>`)
          .join("<br>") || `${t.archivos.length} archivo(s) en Cloud Esther`}</td></tr>`
      : ""
  }</table>
  <p class="firma">Firma y sello del profesional</p><script>window.onload=()=>{window.print()}</script></body></html>`;
  const w = documentoPDF(`orden-de-laboratorio-${paciente}`);
  w.document.write(html);
  w.document.close();
  return true;
}

function LaboratorioSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  // Start: registrar trabajos y su estado. Pro en adelante: seguimiento por pasos, avisos de
  // demora, costos, filtros y orden imprimible para el laboratorio.
  const conSeguimiento = useNivel("laboratorio").desde("avanzado");
  const [abierto, setAbierto] = useState(false);
  const [editar, setEditar] = useState<TrabajoLaboratorio | null>(null);
  const [probar, setProbar] = useState<TrabajoLaboratorio | null>(null);
  const [repetir, setRepetir] = useState<TrabajoLaboratorio | null>(null);
  const [adjuntar, setAdjuntar] = useState<TrabajoLaboratorio | null>(null);
  const [colocar, setColocar] = useState<TrabajoLaboratorio | null>(null);
  const [filtro, setFiltro] = useState<"" | "activos" | EstadoLaboratorio>("");
  const todos = [...datos.laboratorio].sort((a, b) =>
    `${b.fechaEnvio}${b.id}`.localeCompare(`${a.fechaEnvio}${a.id}`),
  );
  const lista = todos.filter((t) =>
    !filtro
      ? true
      : filtro === "activos"
        ? t.estado === "Enviado" || t.estado === "En proceso"
        : t.estado === filtro,
  );

  const enProceso = datos.laboratorio.filter(
    (t) => t.estado === "Enviado" || t.estado === "En proceso",
  ).length;
  const listos = datos.laboratorio.filter((t) => t.estado === "Listo para retirar").length;
  const demorados = datos.laboratorio.filter((t) => avisoEntrega(t)?.tono === "rojo").length;
  const costoTotal = datos.laboratorio.reduce((acc, t) => acc + (t.costo || 0), 0);

  const cambiarEstado = (t: TrabajoLaboratorio, estado: EstadoLaboratorio) => {
    // TODO backend: PATCH /pacientes/:id/laboratorio/:trabajoId { estado }
    cambiar("laboratorio", (prev) =>
      prev.map((x) =>
        x.id === t.id
          ? {
              ...x,
              estado,
              historial: [
                ...(x.historial ?? []).filter((h) => h.estado !== estado),
                { estado, fecha: hoyISO() },
              ],
            }
          : x,
      ),
    );
    onToast(
      (estado === "Listo para retirar" || estado === "Entregado") && !t.avisadoPaciente
        ? `${t.tipo}: ${estado.toLowerCase()}. Avisale al paciente para coordinar la colocación`
        : `${t.tipo}: ${estado.toLowerCase()}`,
    );
  };
  const directorioLabs = storeLaboratorios.usar().laboratorios;
  const marcar = (t: TrabajoLaboratorio, campo: "avisadoPaciente" | "reclamadoEl") =>
    cambiar("laboratorio", (prev) => prev.map((x) => (x.id === t.id ? { ...x, [campo]: hoyISO() } : x)));
  const avisarPaciente = (t: TrabajoLaboratorio) => {
    const numero = numeroWhatsApp(contexto?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(textoAvisoLaboratorio(t, contexto?.paciente ?? "", contexto?.clinica))}`,
      "_blank",
      "noopener,noreferrer",
    );
    marcar(t, "avisadoPaciente");
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
  };
  const reclamar = (t: TrabajoLaboratorio) => {
    const lab = directorioLabs.find((l) => l.nombre.trim().toLowerCase() === t.proveedor.trim().toLowerCase());
    const numero = numeroWhatsApp(lab?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(textoReclamoLaboratorio(t, contexto?.paciente ?? "el paciente", lab?.contacto || lab?.nombre))}`,
      "_blank",
      "noopener,noreferrer",
    );
    marcar(t, "reclamadoEl");
    if (!numero) onToast("El laboratorio no tiene WhatsApp cargado: elegí el contacto en WhatsApp");
  };

  const FILTROS: { id: typeof filtro; label: string }[] = [
    { id: "", label: `Todos (${todos.length})` },
    { id: "activos", label: `En curso (${enProceso})` },
    { id: "Listo para retirar", label: `Listos (${listos})` },
    { id: "Entregado", label: "Entregados" },
  ];

  return (
    <div className="space-y-3">
      <Encabezado
        icon={FlaskConical}
        titulo="Laboratorio"
        descripcion="Trabajos enviados al laboratorio dental: coronas, prótesis, placas y otros elementos."
        etiquetaBoton="Enviar a laboratorio"
        onAgregar={() => setAbierto(true)}
      />

      <div className={`grid grid-cols-2 gap-2.5 ${conSeguimiento ? "@2xl:grid-cols-4" : ""}`}>
        <ResumenCuenta
          etiqueta="En curso"
          valor={String(enProceso)}
          icon={Truck}
          tono="text-primary"
        />
        <ResumenCuenta
          etiqueta="Listos para retirar"
          valor={String(listos)}
          icon={PackageCheck}
          tono="text-emerald-600"
        />
        {conSeguimiento && (
          <>
            <ResumenCuenta
              etiqueta="Demorados"
              valor={String(demorados)}
              icon={Clock3}
              tono={demorados ? "text-destructive" : ""}
            />
            <ResumenCuenta
              etiqueta="Costo total"
              valor={formatearMonto(costoTotal)}
              icon={CircleDollarSign}
            />
          </>
        )}
      </div>

      {conSeguimiento && todos.length > 0 && (
        <div className="card-grad flex flex-wrap gap-1.5 p-2">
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
        </div>
      )}

      {todos.length === 0 ? (
        <EstadoVacio
          icon={FlaskConical}
          titulo="Sin trabajos de laboratorio"
          texto="Cada trabajo pasa por estos estados:"
          chips={ESTADOS_LABORATORIO}
        />
      ) : lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-primary/20 px-3 py-4 text-center text-xs text-muted-foreground">
          No hay trabajos con ese estado.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @4xl:grid-cols-2">
          {lista.map((t) => {
            const aviso = avisoEntrega(t);
            return (
              <li key={t.id} className="card-grad p-4">
                <div className="flex items-start gap-3">
                  <span className={`${CIRCULO_ICONO} size-10 max-sm:hidden`}>
                    <FlaskConical className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Trabajo e importe en la misma fila; debajo, pieza y estados. */}
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-sm font-semibold">{t.tipo}</p>
                      {conSeguimiento && t.costo > 0 && (
                        <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums">
                          {formatearMonto(t.costo)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {t.pieza && (
                        <Badge tono="primary">
                          {/^\d/.test(t.pieza) ? `Pieza ${t.pieza}` : t.pieza}
                        </Badge>
                      )}
                      <Badge tono={TONO_LABORATORIO[t.estado]}>{t.estado}</Badge>
                      {conSeguimiento && aviso && <Badge tono={aviso.tono}>{aviso.texto}</Badge>}
                      {t.colocacion && (
                        <Badge tono="verde">
                          Colocación {formatearFecha(t.colocacion.fecha).slice(0, 5)} {t.colocacion.hora}
                        </Badge>
                      )}
                      {t.avisadoPaciente && laboratorioLlego(t) && (
                        <Badge tono="verde">Paciente avisado {formatearFecha(t.avisadoPaciente).slice(0, 5)}</Badge>
                      )}
                      {t.novedadLab && Date.now() - new Date(t.novedadLab.fecha).getTime() < 7 * 86_400_000 && (
                        <Badge tono="primary">Actualizado por el laboratorio {formatearFecha(t.novedadLab.fecha.slice(0, 10)).slice(0, 5)}</Badge>
                      )}
                      {t.reclamadoEl && !laboratorioLlego(t) && aviso?.tono === "rojo" && (
                        <Badge tono="gris">Reclamado {formatearFecha(t.reclamadoEl).slice(0, 5)}</Badge>
                      )}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {t.material && <span>{t.material}</span>}
                      {t.color && <span>Color {t.color}</span>}
                      {t.proveedor && <span>{t.proveedor}</span>}
                      {t.profesional && <span>{t.profesional}</span>}
                      {t.fechaEntregaEstimada && (
                        <span>Entrega: {formatearFecha(t.fechaEntregaEstimada)}</span>
                      )}
                    </p>
                  </div>
                </div>

                {conSeguimiento && <PasosLaboratorio trabajo={t} />}
                {conSeguimiento && <SeguimientoPruebas t={t} />}
                <MiniaturasLaboratorio t={t} onAbrir={() => setAdjuntar(t)} />

                {t.notas && (
                  <p className="mt-2 rounded-lg bg-primary/[0.04] px-2.5 py-1.5 text-xs text-muted-foreground">
                    {t.notas}
                  </p>
                )}
                {t.notaLaboratorio && (
                  <p className="mt-2 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">
                    <span className="font-semibold">Nota del laboratorio:</span> {t.notaLaboratorio}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-border/60 pt-2.5">
                  {t.estado === "Enviado" && (
                    <BotonMini
                      icon={Truck}
                      label="Pasar a en proceso"
                      onClick={() => cambiarEstado(t, "En proceso")}
                    />
                  )}
                  {t.estado === "En proceso" && (
                    <BotonMini
                      icon={PackageCheck}
                      label="Listo para retirar"
                      onClick={() => cambiarEstado(t, "Listo para retirar")}
                    />
                  )}
                  {t.estado === "Listo para retirar" && (
                    <BotonMini
                      icon={Check}
                      label="Marcar entregado"
                      onClick={() => cambiarEstado(t, "Entregado")}
                    />
                  )}
                  {laboratorioLlego(t) && !t.avisadoPaciente && (
                    <BotonMini icon={MessageCircle} label="Avisar al paciente" onClick={() => avisarPaciente(t)} />
                  )}
                  {laboratorioLlego(t) && !t.colocacion && (
                    <BotonMini icon={CalendarDays} label="Agendar colocación" onClick={() => setColocar(t)} />
                  )}
                  {aviso?.tono === "rojo" && (
                    <BotonMini icon={MessageCircle} label="Reclamar al laboratorio" onClick={() => reclamar(t)} />
                  )}
                  {conSeguimiento && laboratorioLlego(t) && (
                    <BotonMini icon={ClipboardCheck} label="Registrar prueba" onClick={() => setProbar(t)} />
                  )}
                  {conSeguimiento && laboratorioLlego(t) && (
                    <BotonMini icon={RotateCcw} label="Volvió al laboratorio" onClick={() => setRepetir(t)} />
                  )}
                  <BotonMini
                    icon={Paperclip}
                    label={t.archivos?.length ? `Archivos (${t.archivos.length})` : "Adjuntar"}
                    onClick={() => setAdjuntar(t)}
                  />
                  {conSeguimiento && (
                    <BotonMini
                      icon={Printer}
                      label="Orden"
                      onClick={() => {
                        if (!imprimirOrdenLaboratorio(t, contexto?.paciente ?? "Paciente"))
                          onToast("Permití las ventanas emergentes para imprimir");
                      }}
                    />
                  )}
                  <BotonMini icon={PencilLine} label="Editar" onClick={() => setEditar(t)} />
                  <BotonBorrar
                    etiqueta="Eliminar trabajo de laboratorio"
                    onClick={() => {
                      // TODO backend: DELETE /pacientes/:id/laboratorio/:trabajoId
                      cambiar("laboratorio", (prev) => prev.filter((x) => x.id !== t.id));
                      onToast("Trabajo de laboratorio eliminado");
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {colocar && (
        <Modal title="Agendar colocación" onClose={() => setColocar(null)}>
          <TurnoForm
            etiqueta="Agendar colocación"
            inicialMotivo={`Colocación de ${colocar.tipo.toLowerCase()}${colocar.pieza ? ` (pieza ${colocar.pieza})` : ""}`}
            inicialProfesional={colocar.profesional ?? ""}
            onCancel={() => setColocar(null)}
            onSubmit={(nuevo) => {
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente");
              if (error) {
                onToast(error);
                return;
              }
              cambiar("laboratorio", (prev) =>
                prev.map((x) =>
                  x.id === colocar.id ? { ...x, colocacion: { fecha: nuevo.fecha, hora: nuevo.hora, profesional: nuevo.profesional } } : x,
                ),
              );
              setColocar(null);
              onToast(`Colocación agendada el ${formatearFecha(nuevo.fecha)} a las ${nuevo.hora} (también figura en la Agenda)`);
            }}
          />
        </Modal>
      )}

      {adjuntar && (
        <Modal title="Fotos y archivos del trabajo" onClose={() => setAdjuntar(null)}>
          <ArchivosLaboratorio
            trabajo={adjuntar}
            onToast={onToast}
            onCerrar={() => setAdjuntar(null)}
            onGuardar={(archivos) =>
              cambiar("laboratorio", (prev) => prev.map((x) => (x.id === adjuntar.id ? { ...x, archivos } : x)))
            }
          />
        </Modal>
      )}

      {probar && (
        <Modal title="Registrar prueba en boca" onClose={() => setProbar(null)}>
          <PruebaLaboratorioForm
            trabajo={probar}
            onCancel={() => setProbar(null)}
            onSubmit={(prueba, nuevaEntrega) => {
              const nueva = { ...prueba, id: Date.now() };
              cambiar("laboratorio", (prev) =>
                prev.map((x) => {
                  if (x.id !== probar.id) return x;
                  const conPrueba = { ...x, pruebas: [...(x.pruebas ?? []), nueva] };
                  return prueba.resultado === "Ajustar" ? volverAlLaboratorio(conPrueba, nuevaEntrega, {}) : conPrueba;
                }),
              );
              onToast(
                prueba.resultado === "Ajustar"
                  ? `${probar.tipo}: vuelve al laboratorio para ajustar`
                  : `${prueba.etapa}: prueba registrada`,
              );
              setProbar(null);
            }}
          />
        </Modal>
      )}

      {repetir && (
        <Modal title="Volvió al laboratorio" onClose={() => setRepetir(null)}>
          <RepeticionLaboratorioForm
            trabajo={repetir}
            onCancel={() => setRepetir(null)}
            onSubmit={(r) => {
              cambiar("laboratorio", (prev) =>
                prev.map((x) =>
                  x.id === repetir.id
                    ? volverAlLaboratorio(x, r.nuevaEntrega, {
                        repeticiones: [...(x.repeticiones ?? []), { ...r, id: Date.now() }],
                        costo: (x.costo || 0) + r.costoExtra,
                      })
                    : x,
                ),
              );
              onToast(`${repetir.tipo}: vuelve al laboratorio (${r.garantia ? "garantía" : "con costo"})`);
              setRepetir(null);
            }}
          />
        </Modal>
      )}

      {(abierto || editar) && (
        <Modal
          title={editar ? "Editar trabajo de laboratorio" : "Enviar a laboratorio"}
          onClose={() => {
            setAbierto(false);
            setEditar(null);
          }}
        >
          <LaboratorioForm
            inicial={editar ?? undefined}
            onCancel={() => {
              setAbierto(false);
              setEditar(null);
            }}
            onSubmit={(datosTrabajo) => {
              if (editar) {
                // TODO backend: PUT /pacientes/:id/laboratorio/:trabajoId
                cambiar("laboratorio", (prev) =>
                  prev.map((x) => (x.id === editar.id ? { ...x, ...datosTrabajo } : x)),
                );
                onToast("Trabajo actualizado");
              } else {
                // TODO backend: POST /pacientes/:id/laboratorio
                cambiar("laboratorio", (prev) => [
                  ...prev,
                  {
                    ...datosTrabajo,
                    id: Date.now(),
                    estado: "Enviado" as const,
                    historial: [
                      { estado: "Enviado" as const, fecha: datosTrabajo.fechaEnvio || hoyISO() },
                    ],
                  },
                ]);
                onToast("Trabajo enviado a laboratorio");
              }
              setAbierto(false);
              setEditar(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Resumen visual del paciente ───────────── */

const TIMELINE_VISIBLES = 5;

function TimelinePaciente({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  // Se muestran los más recientes; el resto se despliega con "Ver todos" para no dejar la ficha tan larga.
  const [verTodos, setVerTodos] = useState(false);
  const conIA = useConIA();
  type Evento = {
    id: string;
    fecha: string;
    hora?: string;
    titulo: string;
    detalle: string;
    icon: LucideIcon;
    seccion: SeccionRegistros;
    tono: Tono;
  };
  const eventos: Evento[] = (
    [
      ...datos.turnos.map((t) => ({
        id: `turno-${t.id}`,
        fecha: t.fecha,
        hora: t.hora,
        titulo: "Turno",
        detalle: `${t.motivo}${t.profesional ? ` · ${t.profesional}` : ""}`,
        icon: CalendarDays,
        seccion: "turnos" as SeccionRegistros,
        tono: TONO_TURNO[t.estado],
      })),
      ...datos.historia.map((e) => ({
        id: `hist-${e.id}`,
        fecha: e.fecha,
        titulo: "Consulta / evolución",
        detalle: `${e.motivo}${e.pieza ? ` · pieza ${e.pieza}` : ""}`,
        icon: History,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.notasClinicas.map((n) => ({
        id: `nota-${n.id}`,
        fecha: n.fecha,
        hora: n.hora,
        titulo: "Nota clínica",
        detalle: `${n.motivoConsulta}${n.piezas ? ` · piezas ${n.piezas}` : ""}`,
        icon: ClipboardList,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...(conIA ? datos.notasVoz : []).map((n) => ({
        id: `voz-${n.id}`,
        fecha: n.fecha,
        hora: n.hora,
        titulo: "Nota de voz",
        detalle: `${n.profesional} · ${n.duracionSegundos}s`,
        icon: Mic,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.diagnosticos.map((d) => ({
        id: `diag-${d.id}`,
        fecha: d.fecha,
        titulo: "Diagnóstico",
        detalle: `${d.titulo}${d.pieza ? ` · pieza ${d.pieza}` : ""}`,
        icon: Activity,
        seccion: "estudios" as SeccionRegistros,
        tono: TONO_DIAGNOSTICO[d.estado],
      })),
      ...datos.tratamientos.map((t) => ({
        id: `trat-${t.id}`,
        fecha: t.inicio || hoyISO(),
        titulo: "Tratamiento",
        detalle: `${t.nombre}${t.pieza ? ` · pieza ${t.pieza}` : ""}`,
        icon: Stethoscope,
        seccion: "tratamientos" as SeccionRegistros,
        tono: TONO_TRATAMIENTO[t.estado],
      })),
      ...datos.fotografias.map((f) => ({
        id: `foto-${f.id}`,
        fecha: f.fecha,
        titulo: "Fotografía clínica",
        detalle: `${f.tipo}${f.pieza ? ` · pieza ${f.pieza}` : ""}`,
        icon: Camera,
        seccion: "estudios" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.estudios.map((e) => ({
        id: `est-${e.id}`,
        fecha: e.fecha,
        titulo: e.tipo,
        detalle: `${e.pieza || e.zona || "Estudio"}${e.profesional ? ` · ${e.profesional}` : ""}`,
        icon: Images,
        seccion: "estudios" as SeccionRegistros,
        tono: TONO_INFORME[e.estadoInforme],
      })),
      ...datos.recetas.map((r) => ({
        id: `rec-${r.id}`,
        fecha: r.fecha,
        titulo: "Receta digital",
        detalle: `${r.numero}${r.profesional ? ` · ${r.profesional}` : ""}`,
        icon: Pill,
        seccion: "recetas" as SeccionRegistros,
        tono: TONO_RECETA[r.estado],
      })),
      ...datos.presupuestos.map((p) => ({
        id: `pre-${p.id}`,
        fecha: p.fecha,
        titulo: "Presupuesto",
        detalle: p.numero,
        icon: ReceiptText,
        seccion: "presupuestos" as SeccionRegistros,
        tono: TONO_PRESUPUESTO[p.estado],
      })),
      ...datos.cuenta.map((m) => ({
        id: `mov-${m.id}`,
        fecha: m.fecha,
        titulo: m.tipo === "Cargo" ? "Facturación / cargo" : m.tipo,
        detalle: m.concepto,
        icon: Wallet,
        seccion: "cuenta" as SeccionRegistros,
        tono: TONO_MOVIMIENTO[m.tipo],
      })),
    ] as Evento[]
  )
    .sort((a, b) =>
      `${b.fecha}${b.hora ?? ""}${b.id}`.localeCompare(`${a.fecha}${a.hora ?? ""}${a.id}`),
    )
    .slice(0, 16);

  return (
    <div className="card-grad p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Timeline clínico</p>
          <p className="text-xs text-muted-foreground">
            Historial central del paciente, ordenado cronológicamente.
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap">
          <Badge tono="primary">{eventos.length} eventos</Badge>
        </span>
      </div>
      {eventos.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">Todavía no hay actividad registrada.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {(verTodos ? eventos : eventos.slice(0, TIMELINE_VISIBLES)).map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onSeccion(e.seccion)}
              className="group flex w-full items-start gap-3 rounded-xl border border-border bg-background p-2.5 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/[0.025]"
            >
              <span className={`${CIRCULO_ICONO} mt-0.5 size-8`}>
                <e.icon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold">{e.titulo}</span>
                  <Badge tono={e.tono}>
                    {formatearFecha(e.fecha)}
                    {e.hora ? ` · ${e.hora}` : ""}
                  </Badge>
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                  {e.detalle}
                </span>
              </span>
              <ChevronDown className="mt-1 size-3 rotate-[-90deg] text-muted-foreground transition group-hover:text-primary" />
            </button>
          ))}
          {eventos.length > TIMELINE_VISIBLES && (
            <button
              type="button"
              onClick={() => setVerTodos((v) => !v)}
              aria-expanded={verTodos}
              className="inline-flex items-center gap-1 px-1 pt-1 text-xs font-semibold text-primary hover:underline"
            >
              {verTodos ? "Ver menos" : `Ver todos (${eventos.length})`}
              <ChevronDown
                className={`size-3 transition-transform ${verTodos ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* Lleva a una sección de la ficha y baja hasta ella (antes cambiaba abajo y no se notaba). */
function irASeccion(onSeccion: (s: SeccionRegistros) => void, seccion: SeccionRegistros) {
  onSeccion(seccion);
  window.setTimeout(
    () =>
      document
        .getElementById("seccion-ficha")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    60,
  );
}

type ItemDetalle = { titulo: string; detalle: string; tono?: Tono; etiqueta?: string };

function DetalleModal({
  titulo,
  items,
  seccion,
  etiquetaSeccion,
  onSeccion,
  onClose,
}: {
  titulo: string;
  items: ItemDetalle[];
  seccion: SeccionRegistros;
  etiquetaSeccion: string;
  onSeccion: (s: SeccionRegistros) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={titulo} onClose={onClose}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay registros para mostrar.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li
              key={i}
              className="rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.05] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{it.titulo}</p>
                {it.etiqueta && <Badge tono={it.tono ?? "primary"}>{it.etiqueta}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{it.detalle}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={BTN_SECUNDARIO} onClick={onClose}>
          Cerrar
        </button>
        <button
          type="button"
          className={BTN_PRIMARIO}
          onClick={() => {
            onClose();
            irASeccion(onSeccion, seccion);
          }}
        >
          Ir a {etiquetaSeccion}
        </button>
      </div>
    </Modal>
  );
}

const ETIQUETA_SECCION: Partial<Record<SeccionRegistros, string>> = {
  tratamientos: "Tratamientos",
  presupuestos: "Presupuestos",
  turnos: "Turnos",
  estudios: "Estudios",
  cuenta: "Cuenta corriente",
  historia: "Historia clínica",
};

function AlertasPaciente({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const hoy = hoyISO();
  const cargos = datos.cuenta.filter((m) => m.tipo === "Cargo").reduce((a, m) => a + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((a, m) => a + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((a, m) => a + m.monto, 0);
  const saldo = cargos - pagos - creditos;
  type Alerta = {
    id: string;
    texto: string;
    detalle: string;
    seccion: SeccionRegistros;
    tono: Tono;
    icon: LucideIcon;
    items: ItemDetalle[];
  };
  const alertas: Alerta[] = [];

  const tratPend = datos.tratamientos.filter(
    (t) => t.estado === "Pendiente" || t.estado === "Planificado",
  );
  if (tratPend.length)
    alertas.push({
      id: "trat",
      texto: "Tratamiento pendiente",
      detalle: `${tratPend.length} ${tratPend.length === 1 ? "tratamiento requiere" : "tratamientos requieren"} atención`,
      seccion: "tratamientos",
      tono: "ambar",
      icon: Stethoscope,
      items: tratPend.map((t) => ({
        titulo: `${t.nombre}${t.pieza ? ` · pieza ${t.pieza}` : ""}`,
        detalle: `${t.profesional || "Sin profesional"}${t.inicio ? ` · inicio ${formatearFecha(t.inicio)}` : ""}${t.diagnostico ? ` · ${t.diagnostico}` : ""}`,
        etiqueta: t.estado,
        tono: "ambar",
      })),
    });
  const presPend = datos.presupuestos.filter(
    (p) => p.estado === "Borrador" || p.estado === "Enviado",
  );
  if (presPend.length)
    alertas.push({
      id: "pres",
      texto: "Presupuesto pendiente",
      detalle: `${presPend.length} sin aprobación final`,
      seccion: "presupuestos",
      tono: "ambar",
      icon: ReceiptText,
      items: presPend.map((p) => ({
        titulo: `${p.numero} · ${formatearMonto(p.lineas.reduce((a, l) => a + l.cantidad * l.precio, 0))}`,
        detalle: `${formatearFecha(p.fecha)} · ${p.lineas.map((l) => l.descripcion).join(", ")}`,
        etiqueta: p.estado,
        tono: "ambar",
      })),
    });
  const turnosAtrasados = datos.turnos.filter((t) => t.fecha < hoy && t.estado === "Pendiente");
  const controlesVencidos = datos.notasClinicas.filter(
    (n) => n.proximoControl && n.proximoControl < hoy,
  );
  if (turnosAtrasados.length + controlesVencidos.length)
    alertas.push({
      id: "control",
      texto: "Control atrasado",
      detalle: `${turnosAtrasados.length + controlesVencidos.length} seguimiento(s) para revisar`,
      seccion: "turnos",
      tono: "rojo",
      icon: Clock3,
      items: [
        ...turnosAtrasados.map((t) => ({
          titulo: `Turno del ${formatearFecha(t.fecha)} ${t.hora}`,
          detalle: `${t.motivo} · quedó sin confirmar ni atender`,
          etiqueta: "Atrasado",
          tono: "rojo" as Tono,
        })),
        ...controlesVencidos.map((n) => ({
          titulo: `Control indicado para el ${formatearFecha(n.proximoControl)}`,
          detalle: `${n.motivoConsulta}${n.piezas ? ` · piezas ${n.piezas}` : ""} · ${n.profesional}`,
          etiqueta: "Vencido",
          tono: "rojo" as Tono,
        })),
      ],
    });
  const estPend = datos.estudios.filter((e) => e.estadoInforme === "Sin informar");
  if (estPend.length)
    alertas.push({
      id: "est",
      texto: "Estudio sin informe",
      detalle: `${estPend.length} ${estPend.length === 1 ? "estudio espera" : "estudios esperan"} informe`,
      seccion: "estudios",
      tono: "ambar",
      icon: Images,
      items: estPend.map((e) => ({
        titulo: `${e.tipo}${e.pieza ? ` · pieza ${e.pieza}` : ""}`,
        detalle: `${formatearFecha(e.fecha)} · solicitó ${e.solicitante || e.profesional || "—"}${e.diagnostico ? ` · ${e.diagnostico}` : ""}`,
        etiqueta: "Sin informar",
        tono: "ambar",
      })),
    });
  if (saldo > 0)
    alertas.push({
      id: "pago",
      texto: "Pago pendiente",
      detalle: `Saldo ${formatearMonto(saldo)}`,
      seccion: "cuenta",
      tono: "rojo",
      icon: Wallet,
      items: [...datos.cuenta]
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map((m) => ({
          titulo: `${m.concepto} · ${formatearMonto(m.monto)}`,
          detalle: `${formatearFecha(m.fecha)}${m.medio ? ` · ${m.medio}` : ""}`,
          etiqueta: m.tipo,
          tono: (m.tipo === "Cargo" ? "gris" : "verde") as Tono,
        })),
    });
  const haySeguimientoReciente = [
    ...datos.notasClinicas.map((n) => n.fecha),
    ...datos.historia.map((h) => h.fecha),
    ...datos.turnos.map((t) => t.fecha),
  ].some((f) => f >= new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10));
  if (!haySeguimientoReciente)
    alertas.push({
      id: "seg",
      texto: "Sin seguimiento reciente",
      detalle: "Sin actividad clínica en 60 días",
      seccion: "historia",
      tono: "rojo",
      icon: Activity,
      items: [
        {
          titulo: "No hay consultas, notas ni turnos en los últimos 60 días",
          detalle: "Conviene contactar al paciente para un control.",
        },
      ],
    });

  const ICONO_TONO: Record<Tono, string> = {
    primary: "bg-primary/10 text-primary",
    verde: "bg-emerald-100 text-emerald-600",
    ambar: "bg-amber-100 text-amber-600",
    rojo: "bg-destructive/10 text-destructive",
    gris: "bg-muted text-muted-foreground",
  };
  const actual = alertas.find((x) => x.id === abierta);

  return (
    <div className="card-grad h-full p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`${CIRCULO_ICONO} size-9`}>
            <Bell className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Seguimiento y alertas</p>
            <p className="text-xs text-muted-foreground">Lo que requiere atención en esta ficha.</p>
          </div>
        </div>
        {alertas.length > 0 && (
          <Badge tono={alertas.some((x) => x.tono === "rojo") ? "rojo" : "ambar"}>
            {alertas.length}
          </Badge>
        )}
      </div>
      {alertas.length === 0 ? (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white px-3 py-2.5 text-xs text-emerald-700">
          <span className="font-semibold">Sin alertas activas.</span> El seguimiento está al día.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-1 @6xl:grid-cols-2">
          {alertas.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setAbierta(x.id)}
              className="group flex items-center gap-2.5 rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.06] p-2.5 text-left shadow-[0_6px_16px_-14px_rgba(124,58,237,0.5)] transition-all hover:-translate-y-0.5 hover:border-primary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${ICONO_TONO[x.tono]}`}
              >
                <x.icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold leading-snug">{x.texto}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">
                  {x.detalle}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                Ver
              </span>
            </button>
          ))}
        </div>
      )}
      {actual && (
        <DetalleModal
          titulo={actual.texto}
          items={actual.items}
          seccion={actual.seccion}
          etiquetaSeccion={ETIQUETA_SECCION[actual.seccion] ?? "la sección"}
          onSeccion={onSeccion}
          onClose={() => setAbierta(null)}
        />
      )}
    </div>
  );
}

function PiezaContexto({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  const piezas = Array.from(
    new Set(
      [
        ...datos.diagnosticos.map((d) => d.pieza),
        ...datos.tratamientos.map((t) => t.pieza),
        ...datos.historia.map((h) => h.pieza),
        ...(datos.estudios.map((e) => e.pieza || e.zona).filter(Boolean) as string[]),
        ...datos.fotografias.map((f) => f.pieza),
        ...datos.notasClinicas.map((n) => n.piezas),
      ].flatMap((p) => p.split(/[,;\s]+/).filter((x) => /^\d{1,2}$/.test(x))),
    ),
  ).sort();
  const [pieza, setPieza] = useState(piezas[0] ?? "");
  const [abierto, setAbierto] = useState<string | null>(null);
  const incluye = (texto: string) => texto.split(/[,;\s]+/).includes(pieza);
  const diagnosticos = datos.diagnosticos.filter((d) => incluye(d.pieza));
  const tratamientos = datos.tratamientos.filter((t) => incluye(t.pieza));
  const notas = datos.notasClinicas.filter((n) => incluye(n.piezas));
  const estudios = datos.estudios.filter((e) => incluye(e.pieza || e.zona));
  const fotos = datos.fotografias.filter((f) => f.pieza === pieza);
  if (piezas.length === 0) return null;

  const grupos: {
    id: string;
    label: string;
    valor: number;
    icon: LucideIcon;
    seccion: SeccionRegistros;
    items: ItemDetalle[];
  }[] = [
    {
      id: "diag",
      label: "Diagnósticos",
      valor: diagnosticos.length,
      icon: Activity,
      seccion: "estudios",
      items: diagnosticos.map((d) => ({
        titulo: d.titulo,
        detalle: `${formatearFecha(d.fecha)}${d.descripcion ? ` · ${d.descripcion}` : ""}`,
        etiqueta: d.estado,
        tono: TONO_DIAGNOSTICO[d.estado],
      })),
    },
    {
      id: "trat",
      label: "Tratamientos",
      valor: tratamientos.length,
      icon: Stethoscope,
      seccion: "tratamientos",
      items: tratamientos.map((t) => ({
        titulo: t.nombre,
        detalle: `${t.profesional}${t.inicio ? ` · inicio ${formatearFecha(t.inicio)}` : ""}`,
        etiqueta: t.estado,
        tono: TONO_TRATAMIENTO[t.estado],
      })),
    },
    {
      id: "notas",
      label: "Notas clínicas",
      valor: notas.length,
      icon: ClipboardList,
      seccion: "historia",
      items: notas.map((n) => ({
        titulo: n.motivoConsulta,
        detalle: `${formatearFecha(n.fecha)} · ${n.profesional}${n.diagnostico ? ` · ${n.diagnostico}` : ""}`,
      })),
    },
    {
      id: "img",
      label: "Imágenes y estudios",
      valor: estudios.length + fotos.length,
      icon: Images,
      seccion: "estudios",
      items: [
        ...estudios.map((e) => ({
          titulo: e.tipo,
          detalle: `${formatearFecha(e.fecha)}${e.diagnostico ? ` · ${e.diagnostico}` : ""}`,
          etiqueta: e.estadoInforme,
          tono: TONO_INFORME[e.estadoInforme],
        })),
        ...fotos.map((f) => ({
          titulo: `Fotografía · ${f.tipo}`,
          detalle: formatearFecha(f.fecha),
        })),
      ],
    },
  ];
  const actual = grupos.find((g) => g.id === abierto);
  const actividad = [
    ...datos.historia
      .filter((h) => incluye(h.pieza))
      .map((h) => ({ fecha: h.fecha, texto: `${h.motivo}: ${h.detalle}`, quien: h.profesional })),
    ...tratamientos.flatMap((t) =>
      (t.sesiones ?? []).map((ss) => ({
        fecha: ss.fecha,
        texto: `${t.nombre}: ${ss.detalle}`,
        quien: ss.profesional,
      })),
    ),
    ...estudios.map((e) => ({
      fecha: e.fecha,
      texto: `${e.tipo}${e.diagnostico ? `: ${e.diagnostico}` : ""}`,
      quien: e.profesional || e.solicitante,
    })),
  ]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .slice(0, 4);

  return (
    <div className="card-grad flex h-full flex-col p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`${CIRCULO_ICONO} size-9`}>
            <ScanLine className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Contexto clínico por pieza</p>
            <p className="text-xs text-muted-foreground">Todo lo registrado sobre cada pieza.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {piezas.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPieza(p)}
              aria-pressed={pieza === p}
              className={`grid size-8 place-items-center rounded-full text-xs font-semibold transition ${pieza === p ? "bg-primary text-primary-foreground shadow" : "border border-primary/15 bg-white hover:border-primary/40 hover:text-primary"}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {grupos.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setAbierto(g.id)}
            className="group flex min-w-0 flex-col gap-1 rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.06] p-2.5 text-left shadow-[0_6px_16px_-14px_rgba(124,58,237,0.5)] transition-all hover:-translate-y-0.5 hover:border-primary/35"
          >
            {/* Misma estructura en todas: cifra e ícono arriba, etiqueta y «Ver» abajo. */}
            <span className="flex items-center justify-between gap-2">
              <span className="text-lg font-bold leading-tight tabular-nums">{g.valor}</span>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <g.icon className="size-3.5" />
              </span>
            </span>
            <span className="flex items-end justify-between gap-2">
              <span className="min-w-0 text-[11px] leading-tight text-muted-foreground">
                {g.label}
              </span>
              <span className="hidden shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground @md:inline">
                Ver
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex-1 rounded-xl border border-primary/10 bg-white/70 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Última actividad en la pieza {pieza}
        </p>
        {actividad.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">Sin actividad registrada todavía.</p>
        ) : (
          <ol className="mt-2 space-y-2 border-l-2 border-primary/20 pl-3">
            {actividad.map((x, i) => (
              <li key={i} className="text-xs">
                <p className="line-clamp-2">{x.texto}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  {formatearFecha(x.fecha)}
                  {x.quien ? ` · ${x.quien}` : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
      {actual && (
        <DetalleModal
          titulo={`Pieza ${pieza} · ${actual.label}`}
          items={actual.items}
          seccion={actual.seccion}
          etiquetaSeccion={ETIQUETA_SECCION[actual.seccion] ?? "la sección"}
          onSeccion={onSeccion}
          onClose={() => setAbierto(null)}
        />
      )}
    </div>
  );
}

function AuditoriaSec({ datos }: { datos: Registros }) {
  const lista = [...datos.auditoria]
    .sort((a, b) => `${b.fecha}${b.hora}${b.id}`.localeCompare(`${a.fecha}${a.hora}${a.id}`))
    .slice(0, 8);
  return (
    <div className="card-grad p-3">
      <div className="flex items-center gap-2">
        <span className={`${CIRCULO_ICONO} size-8`}>
          <UserRound className="size-3.5" />
        </span>
        <div>
          <p className="text-sm font-semibold">Historial de cambios</p>
          <p className="text-xs text-muted-foreground">
            Quién hizo cada cambio en la ficha y cuándo.
          </p>
        </div>
      </div>
      {lista.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">Sin acciones registradas.</p>
      ) : (
        <div className="mt-2 divide-y divide-border">
          {lista.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
            >
              <span>
                <strong>{a.usuario}</strong> · {a.accion}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {formatearFecha(a.fecha)} · {a.hora}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ResumenPaciente({
  datos,
  contexto,
  onSeccion,
}: {
  datos: Registros;
  contexto?: ContextoPaciente | undefined;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  if (!contexto?.paciente) return null;
  const hoy = hoyISO();
  const tratamientosActivos = datos.tratamientos.filter(
    (t) => t.estado === "Pendiente" || t.estado === "Planificado" || t.estado === "En tratamiento",
  ).length;
  const proximoTurno = [...datos.turnos]
    .filter((t) => t.estado !== "Cancelado" && `${t.fecha} ${t.hora}` >= `${hoy} 00:00`)
    .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`))[0];
  const cargos = datos.cuenta
    .filter((m) => m.tipo === "Cargo")
    .reduce((acc, m) => acc + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((acc, m) => acc + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((acc, m) => acc + m.monto, 0);
  const saldo = cargos - pagos - creditos;
  const inicialesPaciente = iniciales(contexto.paciente) || "PA";
  return (
    <>
      <section className="relative mb-4 overflow-hidden rounded-[26px] border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.045] p-3 shadow-[0_16px_38px_-28px_rgba(124,58,237,0.34)] sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-primary/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-primary/[0.045] blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[oklch(0.56_0.18_292)] text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20">
              {inicialesPaciente}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary/70">
                Ficha del paciente
              </p>
              <h3 className="truncate text-lg font-semibold tracking-tight">{contexto.paciente}</h3>
              {(datos.antecedentes?.alergias.length ?? 0) > 0 && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                  <ShieldAlert className="size-3" />
                  Alergia: {datos.antecedentes.alergias.join(", ")}
                </p>
              )}
              {contexto.email && (
                <p className="truncate text-xs text-muted-foreground">{contexto.email}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.notasClinicas.length} notas clínicas
            </span>
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.estudios.length + datos.fotografias.length} imágenes
            </span>
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.diagnosticos.filter((d) => d.estado === "Activo").length} diagnósticos activos
            </span>
          </div>
        </div>
        <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 @2xl:grid-cols-3 @4xl:grid-cols-5">
          <ResumenCuenta
            etiqueta="Tratamientos activos"
            valor={String(tratamientosActivos)}
            icon={Stethoscope}
            tono="text-primary"
          />
          <ResumenCuenta
            etiqueta="Próximo turno"
            valor={
              proximoTurno
                ? `${proximoTurno.fecha.slice(8, 10)}/${proximoTurno.fecha.slice(5, 7)} · ${proximoTurno.hora}`
                : "Sin turno"
            }
            icon={CalendarDays}
          />
          <ResumenCuenta
            etiqueta={saldo > 0 ? "Saldo adeudado" : "Saldo"}
            valor={formatearMonto(Math.abs(saldo))}
            icon={Wallet}
            tono={saldo > 0 ? "text-destructive" : saldo < 0 ? "text-emerald-600" : ""}
          />
          <ResumenCuenta etiqueta="Estudios" valor={String(datos.estudios.length)} icon={Images} />
          <ResumenCuenta
            etiqueta="Fotografías"
            valor={String(datos.fotografias.length)}
            icon={Camera}
          />
        </div>
      </section>
      <div className="mb-4 grid grid-cols-1 items-stretch gap-3 @4xl:grid-cols-2">
        <AlertasPaciente datos={datos} onSeccion={onSeccion} />
        <PiezaContexto datos={datos} onSeccion={onSeccion} />
      </div>
      <div className="mb-4 grid grid-cols-1 items-start gap-3 @4xl:grid-cols-[1.25fr_.75fr]">
        <TimelinePaciente datos={datos} onSeccion={onSeccion} />
        <AuditoriaSec datos={datos} />
      </div>
    </>
  );
}

/* ───────────── Componente principal ───────────── */

export function SeccionPaciente({
  seccion,
  datos,
  cambiar,
  onToast,
  contexto,
}: {
  seccion: SeccionRegistros;
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  contexto?: ContextoPaciente | undefined;
}) {
  const [seccionActiva, setSeccionActiva] = useState<SeccionRegistros>(seccion);
  useEffect(() => setSeccionActiva(seccion), [seccion]);
  // Los turnos del paciente salen de la Agenda de la empresa (resumen, timeline, alertas y pestaña Turnos).
  const { turnos: turnosAgenda } = storeAgenda.usar();
  const datosConAgenda: Registros = {
    ...datos,
    turnos: turnosAgenda.filter((t) => t.paciente === contexto?.paciente).map(turnoDeAgenda),
  };
  const props = { datos: datosConAgenda, cambiar, onToast, contexto, onSeccion: setSeccionActiva };
  return (
    <div
      data-ficha
      className="relative isolate overflow-hidden rounded-[30px] border border-primary/10 bg-gradient-to-b from-[#fbfaff] via-background to-background p-2.5 shadow-[0_18px_50px_-34px_rgba(124,58,237,0.32)] sm:p-4"
    >
      {/* Fondo visual del módulo Paciente: suave, clínico y alineado al lenguaje violeta del SaaS. */}
      <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-primary/[0.07] blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-12 size-80 rounded-full bg-primary/[0.055] blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-10rem] left-1/2 size-96 -translate-x-1/2 rounded-full bg-primary/[0.035] blur-3xl" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(124,58,237,0.055) 1px, transparent 0)",
          backgroundSize: "24px 24px",
          maskImage: "linear-gradient(to bottom, black 0%, black 58%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 58%, transparent 100%)",
        }}
      />

      {/* @container: las grillas de la ficha se acomodan al ancho real de la ficha (que en la
          carpeta del paciente es más angosta que la pantalla), no al de la ventana. */}
      <div className="@container relative z-10">
        <Datalists />
        <ResumenPaciente datos={datosConAgenda} contexto={contexto} onSeccion={setSeccionActiva} />
        <div id="seccion-ficha" className="scroll-mt-4" />

        {seccionActiva === "historia" && <HistoriaSec {...props} />}
        {seccionActiva === "tratamientos" && <TratamientosSec {...props} />}
        {seccionActiva === "documentos" && <DocumentosSec {...props} />}
        {seccionActiva === "recetas" && <RecetasSec {...props} />}
        {seccionActiva === "estudios" && <EstudiosSec {...props} />}
        {seccionActiva === "presupuestos" && <PresupuestosSec {...props} />}
        {seccionActiva === "turnos" && <TurnosSec {...props} />}
        {seccionActiva === "cuenta" && <CuentaSec {...props} />}
        {seccionActiva === "profesionales" && <ProfesionalesSec {...props} />}
        {seccionActiva === "laboratorio" && <LaboratorioSec {...props} />}
        {seccionActiva === "periodontograma" && <PeriodontogramaSec {...props} />}
        {seccionActiva === "especialidades" && <FichasEspecialidadSec {...props} />}
      </div>
    </div>
  );
}
