export type TeamRole = "odontologo" | "asistente" | "secretaria" | "administrador";
export type MemberStatus = "activo" | "pendiente" | "inactivo";

export interface ScheduleDay {
  day: "Lunes" | "Martes" | "Miércoles" | "Jueves" | "Viernes" | "Sábado" | "Domingo";
  active: boolean;
  start: string;
  end: string;
  breakStart?: string | undefined;
  breakEnd?: string | undefined;
}

export interface Commission {
  service: string;
  percentage: number;
}

export interface Permission {
  key: string;
  label: string;
  enabled: boolean;
}

export interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  role: TeamRole;
  specialties?: string[];
  licenseNumber?: string;
  /** Firma del profesional (imagen) y sello/cuño (imagen), cargadas una vez en su perfil.
      Se usan en sus documentos (recetas, historia clínica). Son imágenes, NO una firma
      digital certificada. */
  firmaUrl?: string | undefined;
  selloUrl?: string | undefined;
  office?: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  /** Presentación corta para pacientes (portal y reserva de turnos) */
  bioPublica?: string;
  /** Mostrarlo en el portal del paciente (por defecto, sí) */
  mostrarEnPortal?: boolean;
  status: MemberStatus;
  /** Sedes donde trabaja (vacío o sin dato = en todas). La secretaria ve solo la agenda y la
      caja de sus sedes; el profesional solo se ofrece para turnos en sus sedes. */
  sedes?: string[];
  schedule: ScheduleDay[];
  /** Trabaja los feriados con su horario de ese día de la semana (clínicas que abren todos los días) */
  trabajaFeriados?: boolean;
  assistantOf?: string[];
  assistants?: string[];
  permissions: Permission[];
  commissions?: Commission[];
  nextAppointment?: string;
  todayAppointments?: number;
}

export const ESPECIALIDADES = [
  "Odontología general",
  "Ortodoncia",
  "Implantología",
  "Endodoncia",
  "Periodoncia",
  "Odontopediatría",
  "Cirugía oral",
  "Prótesis",
];

const fullWeek = (
  start: string,
  end: string,
  breakStart?: string,
  breakEnd?: string,
): ScheduleDay[] =>
  (["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const).map((day, i) => ({
    day,
    active: i < 5,
    start,
    end,
    breakStart,
    breakEnd,
  }));

function permsFor(role: TeamRole): Permission[] {
  const base: Record<string, string> = {
    ver_pacientes: "Ver pacientes",
    editar_pacientes: "Editar pacientes",
    gestionar_turnos: "Gestionar turnos",
    gestionar_agenda: "Gestionar agenda",
    ver_historias: "Ver historias clínicas",
    crear_historias: "Crear historias clínicas",
    gestionar_facturacion: "Gestionar facturación",
    ver_reportes: "Ver reportes",
    gestionar_inventario: "Gestionar inventario",
    acceder_mensajes: "Acceder a mensajes",
    acceder_configuracion: "Acceder a configuración",
  };
  const enabledByRole: Record<TeamRole, string[]> = {
    odontologo: [
      "ver_pacientes",
      "editar_pacientes",
      "gestionar_turnos",
      "gestionar_agenda",
      "ver_historias",
      "crear_historias",
      "ver_reportes",
      "acceder_mensajes",
    ],
    asistente: ["ver_pacientes", "gestionar_turnos", "acceder_mensajes"],
    // Sin áreas sensibles por defecto (facturación, finanzas, RRHH, auditoría): las habilita el
    // propietario. Caja y cobros se asignan en «Permisos por módulo y acción».
    secretaria: ["ver_pacientes", "gestionar_turnos", "gestionar_agenda", "acceder_mensajes"],
    administrador: Object.keys(base),
  };
  return Object.entries(base).map(([key, label]) => ({
    key,
    label,
    enabled: enabledByRole[role].includes(key),
  }));
}

/* Equipo inicial vacío: cada clínica da de alta a sus propios integrantes. */
export const TEAM_MEMBERS: TeamMember[] = [];

export function emptyMember(): TeamMember {
  return {
    id: crypto.randomUUID(),
    firstName: "",
    lastName: "",
    role: "odontologo",
    specialties: [],
    licenseNumber: "",
    office: "",
    email: "",
    phone: "",
    status: "activo",
    schedule: fullWeek("09:00", "17:00"),
    permissions: permsFor("odontologo"),
    commissions: [],
  };
}

export { permsFor };
const DIAS_SEMANA_HORARIO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const minutosDe = (h?: string) => {
  const [x = 0, y = 0] = (h ?? "").split(":").map(Number);
  return x * 60 + y;
};
/** Si un turno cae fuera del horario cargado del profesional, dice por qué (o null si está dentro).
    Sin horario cargado no se marca nada (no se ocultan turnos de quien todavía no lo cargó). */
export function fueraDeHorario(m: Pick<TeamMember, "schedule">, fecha: string, hora: string, duracion: number): string | null {
  if (!m.schedule?.some((d) => d.active)) return null;
  const d = m.schedule.find((x) => x.day === DIAS_SEMANA_HORARIO[new Date(`${fecha}T12:00:00`).getDay()]);
  if (!d?.active) return `no atiende los ${(d?.day ?? DIAS_SEMANA_HORARIO[new Date(`${fecha}T12:00:00`).getDay()]!).toLowerCase()}`;
  const t0 = minutosDe(hora);
  const t1 = t0 + Math.max(1, duracion);
  if (t0 < minutosDe(d.start) || t1 > minutosDe(d.end)) return `atiende de ${d.start} a ${d.end}`;
  if (d.breakStart && d.breakEnd && t0 < minutosDe(d.breakEnd) && t1 > minutosDe(d.breakStart))
    return `tiene pausa de ${d.breakStart} a ${d.breakEnd}`;
  return null;
}

/** Sedes en las que trabaja (de las que existen); sin asignar = todas. */
export function sedesDeMiembro(m: Pick<TeamMember, "sedes"> | undefined | null, todas: string[]): string[] {
  const mias = (m?.sedes ?? []).filter((s) => todas.includes(s));
  return mias.length ? mias : todas;
}
/** ¿Atiende en esa sede? (sin sedes asignadas, en todas) */
export function trabajaEnSede(m: Pick<TeamMember, "sedes"> | undefined | null, sede: string | undefined, todas: string[]): boolean {
  if (!sede || !todas.includes(sede)) return true;
  return sedesDeMiembro(m, todas).includes(sede);
}
