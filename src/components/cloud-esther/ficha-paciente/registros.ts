/* Ubicación: src/components/cloud-esther/ficha-paciente/registros.ts

   Datos de la ficha del paciente: tipos, catálogos y el guardado por paciente (sin pantallas).
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { crearStorePorEmpresa } from "@/lib/cloud-esther/tenant-store";
import {
  SUCURSALES as SUCURSALES_AGENDA,
  TRATAMIENTOS as TRATAMIENTOS_AGENDA,
} from "@/lib/cloud-esther/agenda-store";
import { type EvaluacionPerio } from "@/components/cloud-esther/pacientes/Periodontograma";
import { type FirmaConsentimiento } from "@/components/cloud-esther/pacientes/ConsentimientoDigital";
import { type FichaEspecialidad } from "@/components/cloud-esther/pacientes/FichasEspecialidad";

/* ───────────── Catálogos ─────────────
   Sugerencias para practicar. Los profesionales salen del equipo de la empresa
   (ver Datalists). TODO backend: estos catálogos los completa la API (por clínica). */

export const SUCURSALES = SUCURSALES_AGENDA;
export const PRACTICAS = TRATAMIENTOS_AGENDA;
/* ───────────── Opciones fijas del producto ───────────── */

export const TIPOS_DOCUMENTO = [
  "Consentimiento informado",
  "Documento de identidad",
  "Carnet de obra social",
  "Receta",
  "Certificado",
  "Informe",
  "Otro",
];

export const TIPOS_ESTUDIO = [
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

export const TIPOS_FOTOGRAFIA = [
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

export const TIPOS_SIMULACION = [
  "Diseño de sonrisa",
  "Carillas",
  "Blanqueamiento",
  "Coronas",
  "Restauraciones estéticas",
  "Alineación estética",
];

export const VIAS_ADMINISTRACION = ["Oral", "Tópica", "Inyectable", "Enjuague bucal", "Otra"];

export const ESTADOS_INFORME = ["Sin informar", "Informado"] as const;

export const TIPOS_MEDICION = [
  "Medición lineal",
  "Medición angular",
  "Área",
  "Densidad ósea",
  "Otro",
];

export const ESTADOS_DIAGNOSTICO = ["Activo", "Resuelto"] as const;

export const ESTADOS_TRATAMIENTO = [
  "Pendiente",
  "Planificado",
  "En tratamiento",
  "Completado",
  "Finalizado",
  "Cancelado",
] as const;
export const ESTADOS_PRESUPUESTO = ["Borrador", "Enviado", "Aprobado", "Rechazado"] as const;
export const ESTADOS_TURNO = ["Pendiente", "Confirmado", "Atendido", "Cancelado"] as const;
export const ESTADOS_RECETA = ["Borrador", "Emitida", "Dispensada", "Anulada"] as const;
export const TIPOS_MOVIMIENTO = ["Cargo", "Pago", "Nota de crédito"] as const;
export const MEDIOS_PAGO = [
  "Efectivo",
  "Transferencia",
  "Tarjeta de débito",
  "Tarjeta de crédito",
  "Obra social",
];
export const ROLES_PROFESIONAL = ["Principal", "Interconsulta", "Derivación"] as const;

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

export const MATERIALES_LAB = [
  "Zirconio",
  "Disilicato de litio (e.max)",
  "Metal-porcelana",
  "Acrílico",
  "Resina",
  "Flexible",
  "Otro",
];

export const ESTADOS_LABORATORIO = [
  "Enviado",
  "En proceso",
  "Listo para retirar",
  "Entregado",
] as const;
export const COLORES_VITA = [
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

export type EstadoTratamiento = (typeof ESTADOS_TRATAMIENTO)[number];
export type EstadoPresupuesto = (typeof ESTADOS_PRESUPUESTO)[number];
export type EstadoTurnoPaciente = (typeof ESTADOS_TURNO)[number];
export type EstadoReceta = (typeof ESTADOS_RECETA)[number];
export type EstadoInforme = (typeof ESTADOS_INFORME)[number];
export type EstadoDiagnostico = (typeof ESTADOS_DIAGNOSTICO)[number];
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];
export type RolProfesional = (typeof ROLES_PROFESIONAL)[number];
export type EstadoLaboratorio = (typeof ESTADOS_LABORATORIO)[number];
export type EstadoSimulacion = "Preparada" | "En revisión" | "Guardada";

export type Evolucion = {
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
export type Correccion = { fecha: string; autor: string; texto: string };
export type ProteccionLegal = {
  /** Cuándo se cargó (ISO). Los registros viejos sin esta fecha ya están protegidos. */
  creada?: string;
  autor?: string;
  correcciones?: Correccion[];
  anulada?: { fecha: string; autor: string; motivo: string };
};
export const HORAS_EDICION = 24;
export function protegido(r: ProteccionLegal) {
  if (!r.creada) return true;
  return Date.now() - new Date(r.creada).getTime() > HORAS_EDICION * 3_600_000;
}
export function horasRestantes(r: ProteccionLegal) {
  if (!r.creada) return 0;
  return Math.max(
    0,
    Math.ceil(HORAS_EDICION - (Date.now() - new Date(r.creada).getTime()) / 3_600_000),
  );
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

export const ETAPAS_PLAN = [
  "Urgencia",
  "Saneamiento",
  "Rehabilitación",
  "Estética",
  "Mantenimiento",
];

/** Días sin venir (ni turno agendado) para considerar un tratamiento «sin terminar». */
export const DIAS_TRATAMIENTO_INCONCLUSO = 30;
/** Última actividad del tratamiento: inicio, sesiones o la última visita atendida del paciente. */
export function ultimaActividadTratamiento(t: TratamientoPaciente, ultimaVisita = "") {
  return (
    [t.inicio, ...(t.sesiones ?? []).map((s) => s.fecha), ultimaVisita]
      .filter(Boolean)
      .sort()
      .pop() ?? ""
  );
}
/** Días entre una fecha ISO y hoy. */
export const diasDesdeFecha = (f: string) =>
  f
    ? Math.floor(
        (new Date(`${hoyISO()}T12:00:00`).getTime() - new Date(`${f}T12:00:00`).getTime()) /
          86_400_000,
      )
    : 0;

export type PrioridadTratamiento = "Alta" | "Media" | "Baja";
export type SesionTratamiento = { id: number; fecha: string; profesional: string; detalle: string };

export type DocumentoPaciente = {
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

export type EstudioPaciente = {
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

export type NotaClinica = {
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

export type NotaVoz = {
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

export type NotaRapida = {
  id: number;
  fecha: string;
  hora: string;
  profesional: string;
  tipo: "Observación" | "Indicación" | "Seguimiento" | "Recordatorio interno";
  texto: string;
};

export type FotografiaClinica = {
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

export type SimulacionEstetica = {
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

export type AuditoriaPaciente = {
  id: number;
  usuario: string;
  accion: string;
  fecha: string;
  hora: string;
};

export type Anotacion = {
  id: number;
  estudioId: number | null;
  estudioNombre: string;
  tipoMedicion: string;
  valor: string;
  observacion: string;
  fecha: string;
  profesional: string;
};

export type DiagnosticoPaciente = {
  id: number;
  titulo: string;
  descripcion: string;
  pieza: string;
  profesional: string;
  observacion: string;
  estado: EstadoDiagnostico;
  fecha: string;
};

export type MedicamentoReceta = {
  nombre: string;
  presentacion: string;
  via: string;
  cantidad: number;
  posologia: string;
};

export type RecetaPaciente = {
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
  respuestaPaciente?: {
    tipo: string;
    fecha: string;
    via?: string;
    avisada?: boolean;
    motivo?: string;
  };
};

export type TurnoPaciente = {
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

export type ProfesionalPaciente = {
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
export const CATEGORIAS_ARCHIVO_LAB = [
  "Foto del color",
  "Escaneo intraoral",
  "Impresión / modelo",
  "Radiografía",
  "Otro",
];
/** ¿Es una imagen que se puede mostrar en miniatura? */
export const esImagenLab = (a: ArchivoLaboratorio) =>
  /^data:image\//.test(a.url) ||
  /\.(jpe?g|png|webp|heic|gif)$/i.test(a.url.split("?")[0] ?? "") ||
  /\.(jpe?g|png|webp|heic|gif)$/i.test(a.nombre);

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
export const laboratorioLlego = (t: TrabajoLaboratorio) =>
  t.estado === "Listo para retirar" || t.estado === "Entregado";

/** Mensaje para avisarle al paciente que su trabajo llegó y coordinar el turno de colocación. */
export function textoAvisoLaboratorio(t: TrabajoLaboratorio, paciente: string, clinica?: string) {
  const nombre = paciente.trim().split(" ")[0] || "";
  const turno = t.colocacion
    ? `Te esperamos el ${t.colocacion.fecha.split("-").reverse().join("/")} a las ${t.colocacion.hora} para colocarlo.`
    : "Respondé este mensaje y coordinamos el turno para colocarlo.";
  return `Hola${nombre ? ` ${nombre}` : ""} 👋 Ya tenemos tu ${t.tipo.toLowerCase()}${t.pieza ? ` (pieza ${t.pieza})` : ""} del laboratorio. ${turno}${clinica ? `\n\n${clinica}` : ""}`;
}

/** Mensaje para reclamarle al laboratorio un trabajo atrasado. */
export function textoReclamoLaboratorio(
  t: TrabajoLaboratorio,
  paciente: string,
  contacto?: string,
) {
  const entrega = t.fechaEntregaEstimada
    ? t.fechaEntregaEstimada.split("-").reverse().join("/")
    : "";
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

export const ANTECEDENTES_VACIOS: Antecedentes = {
  alergias: [],
  enfermedades: [],
  medicacion: "",
  habitos: [],
  grupoSanguineo: "",
  observaciones: "",
  actualizado: "",
};

export const ENFERMEDADES_COMUNES = [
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
export const HABITOS_COMUNES = [
  "Fumador/a",
  "Bruxismo",
  "Onicofagia (se come las uñas)",
  "Respiración bucal",
  "Consumo de alcohol",
];
export const ALERGIAS_SUGERIDAS = [
  "Penicilina",
  "AINES (ibuprofeno, diclofenac)",
  "Látex",
  "Anestesia local",
  "Yodo",
  "Sulfas",
];
export const GRUPOS_SANGUINEOS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "0+", "0-"];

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

export const VACIO: Registros = {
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
export function haceDias(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Presupuestos de ejemplo de otros pacientes (para practicar el módulo de Presupuestos). */
export function presupuestosDeEjemplo(): Record<number, Registros> {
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
export const sitioPerio = (ps: number | null, mg = 0, sangrado = false, placa = false) => ({
  ps,
  mg,
  sangrado,
  placa,
});
export const piezaPerio = (
  v: [ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>],
  p: [ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>, ReturnType<typeof sitioPerio>],
  extra: { movilidad?: number; furca?: number; ausente?: boolean; implante?: boolean } = {},
) => ({ ausente: false, implante: false, movilidad: 0, furca: 0, v, p, ...extra });

export const PERIODONTOGRAMA_EJEMPLO: EvaluacionPerio[] = [
  {
    id: 1726660000000,
    fecha: "2026-09-18",
    profesional: "Dra. Mireya Becerra",
    notas:
      "Periodontitis localizada leve-moderada (bolsa en 36). Refuerzo de higiene y control en 3 meses.",
    piezas: {
      "16": piezaPerio(
        [sitioPerio(4, 0, false, true), sitioPerio(3), sitioPerio(3)],
        [sitioPerio(3), sitioPerio(3), sitioPerio(4, 0, true)],
      ),
      "11": piezaPerio(
        [sitioPerio(3, -1), sitioPerio(2, -1), sitioPerio(2)],
        [sitioPerio(2), sitioPerio(2), sitioPerio(2)],
      ),
      "21": piezaPerio(
        [sitioPerio(3, -1, false, true), sitioPerio(3), sitioPerio(2)],
        [sitioPerio(2), sitioPerio(2), sitioPerio(3)],
      ),
      "26": piezaPerio(
        [sitioPerio(3), sitioPerio(2), sitioPerio(3)],
        [sitioPerio(3), sitioPerio(3), sitioPerio(3)],
      ),
      "36": piezaPerio(
        [sitioPerio(6, -1, true, true), sitioPerio(4, 0, true), sitioPerio(3)],
        [sitioPerio(5, 0, true), sitioPerio(4), sitioPerio(3)],
        { movilidad: 1, furca: 1 },
      ),
      "46": piezaPerio(
        [sitioPerio(3), sitioPerio(3), sitioPerio(4, 0, true)],
        [sitioPerio(3), sitioPerio(3), sitioPerio(3)],
      ),
      "41": piezaPerio(
        [sitioPerio(3, -1), sitioPerio(2), sitioPerio(2)],
        [sitioPerio(2), sitioPerio(2), sitioPerio(2, 0, true)],
      ),
    },
  },
];

export const REGISTROS_INICIALES: Record<number, Registros> = {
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
export const storeRegistros = crearStorePorEmpresa<Record<number, Registros>>(
  () => REGISTROS_INICIALES,
  {
    persistir: "registros",
  },
);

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
      const juntar = (p: string[] = [], q: string[] = []) =>
        Array.from(new Set([...p, ...q].filter(Boolean)));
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
    } else if (
      va === undefined ||
      va === null ||
      (typeof va === "object" && !Array.isArray(va) && !Object.keys(va as object).length)
    )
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
  const de = (id: number): Registros =>
    porPaciente[id] ? ({ ...VACIO, ...porPaciente[id] } as Registros) : VACIO;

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

export function hoyISO() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export function formatearFecha(iso: string) {
  return iso ? iso.split("-").reverse().join("/") : "";
}

export function formatearMonto(n: number) {
  return `$\u00a0${n.toLocaleString("es-AR")}`;
}

export function formatearTamano(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

export function esImagen(nombre: string) {
  return /\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(nombre);
}

export function escapar(t: string) {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
