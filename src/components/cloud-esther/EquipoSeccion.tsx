import { capitalizarNombre } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  KeyRound,
  Lightbulb,
  Pencil,
  Plus,
  RotateCcw,
  Stethoscope,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  permsFor,
  type ScheduleDay,
  type TeamMember,
  type TeamRole,
} from "@/lib/cloud-esther/equipo-profesional-data";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { useClinicSettings } from "@/lib/cloud-esther/settings-store";
import { useCloudEsther } from "@/lib/cloud-esther/data";
import { fueraDeHorario } from "@/lib/cloud-esther/equipo-profesional-data";
import { tiemposAgenda } from "@/lib/cloud-esther/agenda-store";
import { pedirAbrir } from "@/lib/clinica/chat";
import { storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { SLUG_DEMO } from "@/lib/clinica/demo-admin";
import { verEquipo, type PersonaEquipo, type RolClinica } from "@/lib/clinica/api";
import { leerSesionActual } from "@/lib/cloud-esther/auth-store";
import { registrarEventoAuditoria } from "@/lib/cloud-esther/auditoria-store";
import { PermisosPortalEditor } from "@/components/cloud-esther/portales/PermisosPortalEditor";
import { Seleccion } from "@/components/ui/seleccion";

/** Los cambios de permisos quedan siempre en la auditoría de la clínica. */
function auditarPermiso(accion: string) {
  const s = leerSesionActual();
  if (!s) return;
  registrarEventoAuditoria(s.clinica.id, {
    usuario: s.usuario.nombre,
    email: s.usuario.email,
    rol: "Propietario",
    tipo: "Permisos",
    accion,
    modulo: "Equipo",
  });
}

/* ───────────── Secciones de Equipo profesional ─────────────
   Especialidades, Agendas y horarios, Permisos y accesos. Usan el mismo equipo que
   "Integrantes" (useEquipo), separado por empresa. Los cambios se ven al instante en
   todas las secciones; al conectar el backend se guardarán en la API. */

export type EquipoSeccionId = "especialidades" | "agendas" | "permisos";

const INFO: Record<EquipoSeccionId, { titulo: string; descripcion: string }> = {
  especialidades: {
    titulo: "Especialidades",
    descripcion:
      "Especialidades odontológicas que ofrece tu clínica y los profesionales asignados a cada una.",
  },
  agendas: {
    titulo: "Agendas y horarios",
    descripcion: "Jornada semanal, descansos y consultorio de cada integrante del equipo.",
  },
  permisos: {
    titulo: "Permisos y accesos",
    descripcion: "Qué puede ver y hacer cada integrante dentro de Cloud Esther.",
  },
};

const ROLE_LABEL: Record<TeamRole, string> = {
  odontologo: "Odontólogo/a",
  asistente: "Asistente dental",
  secretaria: "Secretaria",
  administrador: "Administrador/a",
};

const CARD = "card-grad p-4";
const INPUT =
  "h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none transition-colors focus:border-primary/50 focus:ring-2 focus:ring-primary/15";
const INPUT_HORA =
  "h-8 rounded-lg border border-border bg-background px-2 text-xs outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 disabled:opacity-40";

const nombre = (m: TeamMember) => `${m.firstName} ${m.lastName}`.trim();
const iniciales = (m: TeamMember) => `${m.firstName[0] ?? ""}${m.lastName[0] ?? ""}`.toUpperCase();

function useToast() {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const mostrar = (texto: string) => {
    setMensaje(texto);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMensaje(null), 2400);
  };
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  return { mensaje, mostrar };
}

/** Estado vacío guiado: el demo arranca sin equipo (igual que una clínica nueva real), así que
    estas pantallas explican en 3 pasos cómo cargarlo y llevan de un clic a «Integrantes». */
function VacioEquipo({ accion }: { accion: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-primary/25 bg-gradient-to-br from-card to-primary/[0.04] px-6 py-10 text-center shadow-[0_14px_36px_-30px_rgba(124,58,237,0.6)]">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_14px_30px_-14px_rgba(124,58,237,0.9)]">
        <UserPlus className="size-6" />
      </span>
      <p className="mt-3 font-display text-base font-bold">Todavía no cargaste tu equipo</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
        Tu clínica arranca vacía, como una clínica nueva. En cuanto sumes a tu equipo vas a poder {accion}.
      </p>
      <ol className="mx-auto mt-4 grid max-w-md gap-2 text-left">
        {[
          "Entrá a Equipo → Integrantes.",
          "Sumá a los odontólogos, la secretaría y los asistentes.",
          "Volvé acá para cargar sus días, horarios y permisos.",
        ].map((paso, i) => (
          <li key={i} className="flex items-start gap-2.5 rounded-xl border border-primary/10 bg-background/70 px-3 py-2 text-[13px]">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 text-[11px] font-bold text-primary">
              {i + 1}
            </span>
            <span>{paso}</span>
          </li>
        ))}
      </ol>
      <Link
        to={"/demo/equipo-profesional" as never}
        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_10px_24px_-12px_rgba(124,58,237,0.9)] transition hover:brightness-110"
      >
        <UserPlus className="size-4" />
        Agregar integrantes
        <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

/** `embebido`: dentro del portal de Administración (el portal ya muestra el título). */
export function EquipoSeccion({ seccion, embebido = false }: { seccion: EquipoSeccionId; embebido?: boolean }) {
  const data = INFO[seccion];
  const { mensaje, mostrar } = useToast();

  return (
    <div className={embebido ? "relative" : "relative min-h-full overflow-hidden bg-[#faf9ff]"}>
      {!embebido && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_5%,rgba(124,58,237,0.15),transparent_28%),radial-gradient(circle_at_92%_12%,rgba(56,189,248,0.10),transparent_27%),linear-gradient(135deg,#f8f6ff_0%,#f3effd_48%,#faf8ff_100%)]"
        />
      )}
      <div className={embebido ? "relative w-full" : "relative mx-auto w-full max-w-[1420px] px-4 py-6 md:px-6 lg:px-8"}>
        {!embebido && (
        <section className="relative overflow-hidden rounded-[30px] border border-primary/15 bg-gradient-to-br from-white via-white/96 to-primary/[0.045] p-5 shadow-[0_20px_55px_-38px_rgba(76,29,149,0.55)] md:p-7">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary/55 via-primary to-sky-400/55" />
          <Link
            to={"/demo/equipo-profesional" as never}
            className="relative inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-primary/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary transition-colors hover:bg-primary/15"
          >
            <ArrowLeft className="size-3.5" />
            Equipo profesional
          </Link>
          <h1 className="relative mt-4 text-[30px] font-bold tracking-[-0.035em] md:text-[38px]">
            {data.titulo}
          </h1>
          <p className="relative mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground md:text-sm">
            {data.descripcion}
          </p>
        </section>
        )}

        <div className={embebido ? "" : "mt-5"}>
          {seccion === "especialidades" && <Especialidades onToast={mostrar} />}
          {seccion === "agendas" && <Agendas onToast={mostrar} />}
          {seccion === "permisos" && <Permisos onToast={mostrar} />}
        </div>

        {mensaje && (
          <div
            className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-xs font-medium text-background shadow-xl"
            role="status"
          >
            {mensaje}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────── Especialidades ───────────── */

function Especialidades({ onToast }: { onToast: (m: string) => void }) {
  const {
    miembros,
    especialidades,
    setEspecialidades,
    setMiembros,
    avisoEspecialidadesVisto,
    ocultarAvisoEspecialidades,
  } = useEquipo();
  const [nueva, setNueva] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState("");
  const profesionales = miembros.filter((m) => m.role === "odontologo");

  const agregar = () => {
    const n = nueva.trim();
    if (!n) return;
    if (especialidades.some((e) => e.toLowerCase() === n.toLowerCase())) {
      onToast("Esa especialidad ya existe");
      return;
    }
    setEspecialidades((prev) => [...prev, n]);
    setNueva("");
    onToast(`Especialidad "${n}" creada`);
  };

  const renombrar = (anterior: string) => {
    const n = textoEdicion.trim();
    setEditando(null);
    if (!n || n === anterior) return;
    setEspecialidades((prev) => prev.map((e) => (e === anterior ? n : e)));
    setMiembros((prev) =>
      prev.map((m) => ({
        ...m,
        specialties: (m.specialties ?? []).map((e) => (e === anterior ? n : e)),
      })),
    );
    onToast("Especialidad renombrada");
  };

  const borrar = (esp: string) => {
    setEspecialidades((prev) => prev.filter((e) => e !== esp));
    setMiembros((prev) =>
      prev.map((m) => ({ ...m, specialties: (m.specialties ?? []).filter((e) => e !== esp) })),
    );
    onToast(`Especialidad "${esp}" eliminada`);
  };

  const alternar = (esp: string, id: string) =>
    setMiembros((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const actuales = m.specialties ?? [];
        return {
          ...m,
          specialties: actuales.includes(esp)
            ? actuales.filter((e) => e !== esp)
            : [...actuales, esp],
        };
      }),
    );

  return (
    <div className="space-y-4">
      {!avisoEspecialidadesVisto && (
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Lightbulb className="size-4" />
          </span>
          <p className="min-w-0 flex-1 text-muted-foreground">
            Estas son <strong className="font-semibold text-foreground">especialidades sugeridas</strong> para
            empezar. Borrá las que no uses, renombralas o agregá las tuyas con el campo de abajo. Son solo un
            punto de partida: podés dejar únicamente las que atiende tu clínica.
          </p>
          <button
            type="button"
            aria-label="Entendido, no volver a mostrar"
            onClick={ocultarAvisoEspecialidades}
            className="shrink-0 rounded-lg p-1 text-muted-foreground transition hover:bg-primary/10 hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          agregar();
        }}
        className={`${CARD} flex flex-wrap items-center gap-2`}
      >
        <input
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          placeholder="Nueva especialidad (ej: Estética dental)"
          className={`${INPUT} min-w-56 flex-1`}
        />
        <button type="submit" className="btn-ce" disabled={!nueva.trim()}>
          <Plus />
          Agregar especialidad
        </button>
      </form>

      {especialidades.length === 0 && (
        <p className="text-sm text-muted-foreground">Todavía no hay especialidades cargadas.</p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {especialidades.map((esp) => {
          const asignados = profesionales.filter((m) => m.specialties?.includes(esp));
          return (
            <div key={esp} className={CARD}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Stethoscope className="size-4" />
                  </span>
                  {editando === esp ? (
                    <input
                      autoFocus
                      value={textoEdicion}
                      onChange={(e) => setTextoEdicion(e.target.value)}
                      onBlur={() => renombrar(esp)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") renombrar(esp);
                        if (e.key === "Escape") setEditando(null);
                      }}
                      className={INPUT}
                    />
                  ) : (
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{esp}</p>
                      <p className="text-xs text-muted-foreground">
                        {asignados.length === 0
                          ? "Sin profesionales asignados"
                          : `${asignados.length} profesional${asignados.length === 1 ? "" : "es"}`}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    aria-label={`Renombrar ${esp}`}
                    onClick={() => {
                      setEditando(esp);
                      setTextoEdicion(esp);
                    }}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${esp}`}
                    onClick={() => borrar(esp)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Asignar profesionales
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {profesionales.length === 0 && (
                  <span className="text-xs text-muted-foreground">
                    No hay odontólogos en el equipo.
                  </span>
                )}
                {profesionales.map((m) => {
                  const activo = m.specialties?.includes(esp) ?? false;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => alternar(esp, m.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        activo
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                      }`}
                    >
                      {activo && <Check className="size-3" />}
                      {nombre(m)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────── Agendas y horarios ───────────── */

const DIA_CORTO: Record<ScheduleDay["day"], string> = {
  Lunes: "Lun",
  Martes: "Mar",
  Miércoles: "Mié",
  Jueves: "Jue",
  Viernes: "Vie",
  Sábado: "Sáb",
  Domingo: "Dom",
};

/** La semana completa (de lunes a domingo): los días que falten se muestran como «no trabaja». */
const SEMANA: ScheduleDay["day"][] = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const semanaCompleta = (schedule: ScheduleDay[]): ScheduleDay[] =>
  SEMANA.map((day) => schedule.find((d) => d.day === day) ?? { day, active: false, start: "09:00", end: "18:00" });

const ROL_CORTO: Record<string, string> = {
  odontologo: "Odontólogo/a",
  asistente: "Asistente",
  secretaria: "Secretaría",
  administrador: "Administrador",
};

function resumenHorario(schedule: ScheduleDay[]) {
  const activos = schedule.filter((d) => d.active);
  if (activos.length === 0) return "Sin días de atención";
  const primero = activos[0]!;
  const mismosHorarios = activos.every((d) => d.start === primero.start && d.end === primero.end);
  const dias = activos.map((d) => DIA_CORTO[d.day]).join(", ");
  return mismosHorarios
    ? `${dias} · ${primero.start} – ${primero.end}`
    : `${dias} · horarios variables`;
}

/** Minutos trabajados en el día (descontando la pausa). */
function minutosDia(d: ScheduleDay) {
  if (!d.active) return 0;
  const m = (h?: string) => {
    const [a = 0, b = 0] = (h ?? "").split(":").map(Number);
    return a * 60 + b;
  };
  const pausa = d.breakStart && d.breakEnd ? Math.max(0, m(d.breakEnd) - m(d.breakStart)) : 0;
  return Math.max(0, m(d.end) - m(d.start) - pausa);
}

const horasTexto = (min: number) => {
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
};

/* Convierte a una persona de «Accesos del equipo» en integrante clínico, con un horario
   por defecto editable. Así, quien se cargó en Accesos también aparece en Agendas. */
const DIAS_SEMANA: ScheduleDay["day"][] = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const horarioPorDefecto = (): ScheduleDay[] =>
  DIAS_SEMANA.map((day, i) => ({ day, active: i < 5, start: "09:00", end: "18:00" }));
const ROL_ACCESO_A_CLINICO: Record<RolClinica, TeamRole> = {
  admin: "administrador",
  odontologo: "odontologo",
  secretaria: "secretaria",
  asistente: "asistente",
};
function integranteDesdeAcceso(p: PersonaEquipo): TeamMember {
  const partes = capitalizarNombre(p.nombre).split(/\s+/);
  return {
    id: p.id,
    firstName: partes[0] ?? p.nombre,
    lastName: partes.slice(1).join(" "),
    role: ROL_ACCESO_A_CLINICO[p.rol] ?? "asistente",
    email: p.email,
    phone: "",
    status: p.estado === "desactivada" ? "inactivo" : "activo",
    schedule: horarioPorDefecto(),
    permissions: [],
    specialties: [],
  };
}

function Agendas({ onToast }: { onToast: (m: string) => void }) {
  const { miembros, actualizarMiembro, setMiembros } = useEquipo();
  // Trae a la gente de «Accesos del equipo» y la suma al equipo clínico (sin duplicar, por
  // correo, y nunca al Administrador). Corre al abrir Agendas, así agarra a los recién
  // invitados. Funciona en demo (vía pedidoDemo) y en clínica real.
  const real = useClinicaReal();
  const slugEquipo = real?.slug ?? SLUG_DEMO;
  useEffect(() => {
    let vivo = true;
    verEquipo(slugEquipo)
      .then((e) => {
        if (!vivo) return;
        const nuevos = e.personas
          .filter((p) => p.email && p.rol !== "admin")
          .map(integranteDesdeAcceso);
        if (!nuevos.length) return;
        setMiembros((prev) => {
          const ya = new Set(prev.map((m) => (m.email ?? "").toLowerCase()).filter(Boolean));
          const faltan = nuevos.filter((n) => !ya.has((n.email ?? "").toLowerCase()));
          return faltan.length ? [...prev, ...faltan] : prev;
        });
      })
      .catch(() => {
        /* si no se puede traer Accesos, se muestran solo los que ya están */
      });
    return () => {
      vivo = false;
    };
    // setMiembros viene del store (estable en la práctica); solo re-ejecutar si cambia la clínica.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugEquipo]);
  const [seleccionado, setSeleccionado] = useState<string | null>(miembros[0]?.id ?? null);
  const miembro = miembros.find((m) => m.id === seleccionado) ?? miembros[0];

  const cambiarDia = (dia: ScheduleDay["day"], cambios: Partial<ScheduleDay>) => {
    if (!miembro) return;
    actualizarMiembro(miembro.id, (m) => ({
      ...m,
      schedule: semanaCompleta(m.schedule).map((d) => (d.day === dia ? { ...d, ...cambios } : d)),
    }));
  };

  // Guarda el día SIN pausa (quita las claves del almuerzo del todo)
  const sinAlmuerzo = (dia: ScheduleDay["day"]) => {
    if (!miembro) return;
    actualizarMiembro(miembro.id, (m) => ({
      ...m,
      schedule: semanaCompleta(m.schedule).map((d) => {
        if (d.day !== dia) return d;
        const { breakStart: _a, breakEnd: _b, ...resto } = d;
        return resto;
      }),
    }));
  };

  if (!miembro) return <VacioEquipo accion="cargar acá sus días y horarios" />;

  const totalSemana = miembro.schedule.reduce((t, d) => t + minutosDia(d), 0);

  return (
    <div className="space-y-4">
      {/* Cómo funciona, en una línea */}
      <div className={`${CARD} flex items-start gap-3 bg-gradient-to-br from-card via-card to-primary/[0.05]`}>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Clock className="size-4.5" />
        </span>
        <div className="text-sm">
          <p className="font-semibold text-foreground">Los horarios de atención de tu equipo</p>
          <p className="mt-0.5 text-muted-foreground">
            Elegí a la persona, marcá qué días trabaja, a qué hora entra y sale y, si corta para almorzar, de qué hora a qué
            hora. La Agenda y tu página de turnos solo ofrecen turnos en ese horario.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className={`${CARD} h-fit p-2`}>
          <p className="px-2.5 pb-1 pt-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            1 · Elegí a la persona
          </p>
          <ul className="space-y-1">
            {miembros.map((m) => {
              const horas = m.schedule.reduce((t, d) => t + minutosDia(d), 0);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setSeleccionado(m.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      m.id === miembro.id ? "bg-primary/10 ring-1 ring-primary/25" : "hover:bg-muted/60"
                    }`}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                      {iniciales(m)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{nombre(m)}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {ROLE_LABEL[m.role]} · {horas ? `${horasTexto(horas)} por semana` : "Sin horario"}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold">Horario de {nombre(miembro)}</p>
              <p className="text-xs text-muted-foreground">
                {ROLE_LABEL[miembro.role]} · {resumenHorario(miembro.schedule)}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Trabaja {horasTexto(totalSemana)} por semana
            </span>
          </div>

          <ArmarSemana miembro={miembro} onAplicar={(schedule, trabajaFeriados) => {
            actualizarMiembro(miembro.id, (m) => ({ ...m, schedule, trabajaFeriados }));
            onToast(`Listo: horario de ${nombre(miembro)} guardado`);
          }} />

          <p className="mt-5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            3 · ¿Algún día es distinto? Cambialo acá
          </p>
          <div className="mt-2 space-y-2">
            {miembro.schedule.length === 0 && (
              <p className="rounded-xl border border-dashed border-primary/25 bg-primary/[0.03] p-3 text-xs text-muted-foreground">
                Todavía no tiene días cargados: usá «Armá su semana» de arriba.
              </p>
            )}
            {semanaCompleta(miembro.schedule).map((d) => {
              const problema = problemaDelDia(d);
              const conAlmuerzo = !!(d.breakStart || d.breakEnd);
              return (
                <div
                  key={d.day}
                  className={`rounded-xl border p-3 text-xs ${
                    problema
                      ? "border-rose-300 bg-rose-50/60"
                      : d.active
                        ? "border-primary/20 bg-primary/[0.03]"
                        : "border-border/60 bg-muted/20"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <label className="flex w-[118px] shrink-0 cursor-pointer items-center gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={d.active}
                        aria-label={`${d.day}: ${d.active ? "trabaja" : "no trabaja"}`}
                        onClick={() => cambiarDia(d.day, { active: !d.active })}
                        className={`relative h-5 w-9 shrink-0 rounded-full transition ${d.active ? "bg-primary" : "bg-muted-foreground/30"}`}
                      >
                        <span
                          className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${d.active ? "left-[18px]" : "left-0.5"}`}
                        />
                      </button>
                      <span className="text-sm font-semibold">{d.day}</span>
                    </label>
                    {d.active ? (
                      <>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-muted-foreground">De</span>
                          <input
                            type="time"
                            value={d.start}
                            onChange={(e) => cambiarDia(d.day, { start: e.target.value })}
                            className={INPUT_HORA}
                            aria-label={`Entrada del ${d.day}`}
                          />
                          <span className="text-muted-foreground">a</span>
                          <input
                            type="time"
                            value={d.end}
                            onChange={(e) => cambiarDia(d.day, { end: e.target.value })}
                            className={INPUT_HORA}
                            aria-label={`Salida del ${d.day}`}
                          />
                        </span>
                        {conAlmuerzo ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 ring-1 ring-amber-200">
                            <span className="font-medium text-amber-900">Almuerzo</span>
                            <input
                              type="time"
                              value={d.breakStart ?? ""}
                              onChange={(e) => cambiarDia(d.day, { breakStart: e.target.value })}
                              className={INPUT_HORA}
                              aria-label={`Empieza el almuerzo del ${d.day}`}
                            />
                            <span className="text-amber-900/70">a</span>
                            <input
                              type="time"
                              value={d.breakEnd ?? ""}
                              onChange={(e) => cambiarDia(d.day, { breakEnd: e.target.value })}
                              className={INPUT_HORA}
                              aria-label={`Termina el almuerzo del ${d.day}`}
                            />
                            <button
                              type="button"
                              onClick={() => sinAlmuerzo(d.day)}
                              className="grid size-6 place-items-center rounded-md text-amber-900/70 hover:bg-amber-100"
                              aria-label={`Quitar el almuerzo del ${d.day}`}
                              title="Quitar el almuerzo"
                            >
                              <X className="size-3.5" />
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => cambiarDia(d.day, almuerzoSugerido(d))}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-primary hover:bg-primary/10"
                          >
                            <Plus className="size-3.5" /> Agregar almuerzo
                          </button>
                        )}
                        <span className="ml-auto text-xs font-semibold tabular-nums">{horasTexto(minutosDia(d))}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">No trabaja: ese día no se dan turnos con {miembro.firstName}.</span>
                    )}
                  </div>
                  {d.active && <BarraDelDia d={d} />}
                  {problema && <p className="mt-1.5 font-medium text-rose-700">{problema}</p>}
                </div>
              );
            })}
          </div>

          {/* Feriados: hay clínicas que abren todos los días */}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 text-xs">
            <label className="flex w-[118px] shrink-0 cursor-pointer items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={!!miembro.trabajaFeriados}
                aria-label={`Feriados: ${miembro.trabajaFeriados ? "trabaja" : "no trabaja"}`}
                onClick={() => actualizarMiembro(miembro.id, (m) => ({ ...m, trabajaFeriados: !m.trabajaFeriados }))}
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${miembro.trabajaFeriados ? "bg-primary" : "bg-muted-foreground/30"}`}
              >
                <span
                  className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${miembro.trabajaFeriados ? "left-[18px]" : "left-0.5"}`}
                />
              </button>
              <span className="text-sm font-semibold">Feriados</span>
            </label>
            <span className="text-muted-foreground">
              {miembro.trabajaFeriados
                ? `Trabaja los feriados, con su horario de ese día (si un feriado cae lunes, atiende como un lunes).`
                : `No trabaja los feriados: esos días no se dan turnos con ${miembro.firstName}.`}
            </span>
          </div>

          <SedesDelMiembro miembro={miembro} onToast={onToast} />

          <label className="mt-4 block max-w-xs">
            <span className="text-xs font-semibold text-muted-foreground">Consultorio o box donde atiende (opcional)</span>
            <input
              value={miembro.office ?? ""}
              onChange={(e) => actualizarMiembro(miembro.id, (m) => ({ ...m, office: e.target.value }))}
              placeholder="Ej: Consultorio 1"
              className={`${INPUT} mt-1`}
            />
          </label>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Check className="size-3.5 text-emerald-600" />
            Se guarda solo: la Agenda y tu página de turnos lo usan al momento.
          </p>
          <TurnosFueraDeHorario miembro={miembro} />
        </div>
      </div>

      {/* Para mirar todo el equipo junto (no hace falta para cargar horarios) */}
      <details className={`${CARD} group`}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
          <span>Ver los horarios de todo el equipo y qué horas quedan cubiertas</span>
          <ArrowRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
        </summary>
        <div className="mt-3 space-y-4">
          <HorariosDeTodos miembros={miembros} />
          <CoberturaSemanal miembros={miembros} />
        </div>
      </details>
    </div>
  );
}

/* ---------- ayudas del horario ---------- */
const aMinutosHora = (h?: string) => {
  const [a = 0, b = 0] = (h ?? "").split(":").map(Number);
  return a * 60 + b;
};
const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Almuerzo de 1 hora en el medio de la jornada (redondeado a la hora). */
function almuerzoSugerido(d: ScheduleDay): Pick<ScheduleDay, "breakStart" | "breakEnd"> {
  const ini = aMinutosHora(d.start);
  const fin = aMinutosHora(d.end);
  const medio = Math.max(ini, Math.min(fin - 60, Math.round((ini + fin) / 2 / 60) * 60 - 60));
  const desde = fin - ini >= 240 ? Math.max(ini + 60, Math.min(13 * 60, medio)) : medio;
  return { breakStart: aHora(desde), breakEnd: aHora(desde + 60) };
}

/** Qué está mal en el día (en palabras simples), o null si está bien. */
function problemaDelDia(d: ScheduleDay): string | null {
  if (!d.active) return null;
  if (!d.start || !d.end) return "Falta la hora de entrada o de salida.";
  if (aMinutosHora(d.end) <= aMinutosHora(d.start)) return "La hora de salida tiene que ser después de la de entrada.";
  if (d.breakStart || d.breakEnd) {
    if (!d.breakStart || !d.breakEnd) return "Completá de qué hora a qué hora es el almuerzo (o quitalo con la ✕).";
    const bi = aMinutosHora(d.breakStart);
    const bf = aMinutosHora(d.breakEnd);
    if (bf <= bi) return "El almuerzo tiene que terminar después de empezar.";
    if (bi < aMinutosHora(d.start) || bf > aMinutosHora(d.end))
      return `El almuerzo tiene que estar dentro del horario (de ${d.start} a ${d.end}).`;
  }
  return null;
}

/** Dibujo del día: cuándo atiende (violeta) y cuándo almuerza (ámbar). */
function BarraDelDia({ d }: { d: ScheduleDay }) {
  const desde = 6 * 60;
  const hasta = 23 * 60;
  const pct = (min: number) => `${(Math.min(Math.max(min, desde), hasta) - desde) / ((hasta - desde) / 100)}%`;
  const ini = aMinutosHora(d.start);
  const fin = aMinutosHora(d.end);
  if (fin <= ini) return null;
  const bi = d.breakStart && d.breakEnd ? aMinutosHora(d.breakStart) : null;
  const bf = d.breakStart && d.breakEnd ? aMinutosHora(d.breakEnd) : null;
  const tramos: { de: number; a: number }[] =
    bi !== null && bf !== null && bf > bi && bi >= ini && bf <= fin
      ? [
          { de: ini, a: bi },
          { de: bf, a: fin },
        ]
      : [{ de: ini, a: fin }];
  return (
    <div className="mt-2">
      <div className="relative h-2.5 overflow-hidden rounded-full bg-muted/70" aria-hidden>
        {tramos.map((t, i) => (
          <span
            key={i}
            className="absolute inset-y-0 rounded-full bg-primary/70"
            style={{ left: pct(t.de), width: `calc(${pct(t.a)} - ${pct(t.de)})` }}
          />
        ))}
        {tramos.length === 2 && (
          <span
            className="absolute inset-y-0 bg-amber-300"
            style={{ left: pct(bi ?? 0), width: `calc(${pct(bf ?? 0)} - ${pct(bi ?? 0)})` }}
          />
        )}
      </div>
      <p className="mt-1 text-[10.5px] text-muted-foreground">
        {tramos.length === 2
          ? `Atiende de ${d.start} a ${d.breakStart}, almuerza de ${d.breakStart} a ${d.breakEnd} y vuelve hasta las ${d.end}.`
          : `Atiende de corrido de ${d.start} a ${d.end}.`}
      </p>
    </div>
  );
}

const TODOS_LOS_DIAS = SEMANA;

/** Paso 2: armar toda la semana de una vez (días + horario + almuerzo) */
function ArmarSemana({
  miembro,
  onAplicar,
}: {
  miembro: TeamMember;
  onAplicar: (s: ScheduleDay[], trabajaFeriados: boolean) => void;
}) {
  const base = miembro.schedule.find((d) => d.active) ?? { start: "09:00", end: "18:00" };
  const [dias, setDias] = useState<Set<ScheduleDay["day"]>>(
    () => new Set(miembro.schedule.filter((d) => d.active).map((d) => d.day)),
  );
  const [entra, setEntra] = useState(base.start || "09:00");
  const [sale, setSale] = useState(base.end || "18:00");
  const tieneAlm = "breakStart" in base && !!base.breakStart;
  const [almuerza, setAlmuerza] = useState(tieneAlm);
  const [almDe, setAlmDe] = useState(("breakStart" in base && base.breakStart) || "13:00");
  const [almA, setAlmA] = useState(("breakEnd" in base && base.breakEnd) || "14:00");
  const [feriados, setFeriados] = useState(!!miembro.trabajaFeriados);
  // Al cambiar de persona, arranca con lo de esa persona
  useEffect(() => {
    const b = miembro.schedule.find((d) => d.active);
    setDias(new Set(miembro.schedule.filter((d) => d.active).map((d) => d.day)));
    setEntra(b?.start || "09:00");
    setSale(b?.end || "18:00");
    setAlmuerza(!!b?.breakStart);
    setAlmDe(b?.breakStart || "13:00");
    setAlmA(b?.breakEnd || "14:00");
    setFeriados(!!miembro.trabajaFeriados);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [miembro.id]);

  const prueba: ScheduleDay = {
    day: "Lunes",
    active: true,
    start: entra,
    end: sale,
    ...(almuerza ? { breakStart: almDe, breakEnd: almA } : {}),
  };
  const problema = dias.size ? problemaDelDia(prueba) : "Marcá al menos un día.";

  const aplicar = () => {
    if (problema) return;
    onAplicar(
      TODOS_LOS_DIAS.map((day) =>
        dias.has(day)
          ? { day, active: true, start: entra, end: sale, ...(almuerza ? { breakStart: almDe, breakEnd: almA } : {}) }
          : { day, active: false, start: entra, end: sale },
      ),
      feriados,
    );
  };

  return (
    <div className="mt-4 rounded-2xl border border-primary/20 bg-primary/[0.04] p-3.5">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">2 · Armá su semana</p>
      <p className="mt-2 text-xs font-semibold text-foreground">¿Qué días trabaja?</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {TODOS_LOS_DIAS.map((day) => {
          const on = dias.has(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setDias((prev) => {
                  const n = new Set(prev);
                  if (on) n.delete(day);
                  else n.add(day);
                  return n;
                })
              }
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                on ? "bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground ring-1 ring-border hover:ring-primary/30"
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="font-semibold text-foreground">Entra</span>
          <input type="time" value={entra} onChange={(e) => setEntra(e.target.value)} className={INPUT_HORA} aria-label="Hora de entrada" />
          <span className="font-semibold text-foreground">y sale</span>
          <input type="time" value={sale} onChange={(e) => setSale(e.target.value)} className={INPUT_HORA} aria-label="Hora de salida" />
        </span>
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">¿Corta para almorzar?</span>
          {[
            { v: false, t: "No, de corrido" },
            { v: true, t: "Sí" },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={almuerza === o.v}
              onClick={() => setAlmuerza(o.v)}
              className={`rounded-full px-2.5 py-1 font-semibold transition-colors ${
                almuerza === o.v ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground ring-1 ring-border"
              }`}
            >
              {o.t}
            </button>
          ))}
          {almuerza && (
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">de</span>
              <input type="time" value={almDe} onChange={(e) => setAlmDe(e.target.value)} className={INPUT_HORA} aria-label="Empieza el almuerzo" />
              <span className="text-muted-foreground">a</span>
              <input type="time" value={almA} onChange={(e) => setAlmA(e.target.value)} className={INPUT_HORA} aria-label="Termina el almuerzo" />
            </span>
          )}
        </span>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-semibold text-foreground">¿Trabaja los feriados?</span>
        {[
          { v: false, t: "No" },
          { v: true, t: "Sí, con su horario de ese día" },
        ].map((o) => (
          <button
            key={String(o.v)}
            type="button"
            aria-pressed={feriados === o.v}
            onClick={() => setFeriados(o.v)}
            className={`rounded-full px-2.5 py-1 font-semibold transition-colors ${
              feriados === o.v ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground ring-1 ring-border"
            }`}
          >
            {o.t}
          </button>
        ))}
      </div>
      {!problema && <BarraDelDia d={prueba} />}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs ${problema ? "font-medium text-rose-700" : "text-muted-foreground"}`}>
          {problema ??
            `Se aplica a ${dias.size === 7 ? "toda la semana, de lunes a domingo" : TODOS_LOS_DIAS.filter((d) => dias.has(d)).join(", ")}${feriados ? ", y también los feriados" : ""}.`}
        </p>
        <button type="button" onClick={aplicar} disabled={!!problema} className="btn-ce disabled:opacity-50">
          <Check /> Guardar horario
        </button>
      </div>
    </div>
  );
}

/** Los horarios de todos, para mirar (antes «Buscador de horarios») */
function HorariosDeTodos({ miembros }: { miembros: TeamMember[] }) {
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const encontrados = miembros
    .filter((m) => m.status !== "inactivo")
    .filter((m) =>
      !q ? true : `${m.firstName} ${m.lastName} ${(m.specialties ?? []).join(" ")} ${m.office ?? ""}`.toLowerCase().includes(q),
    );
  return (
    <div>
      <input
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por nombre, especialidad o sede…"
        className="h-9 w-full rounded-xl border border-primary/15 bg-card px-3 text-sm sm:w-72"
        aria-label="Buscar horarios"
      />
      <div className="mt-3 space-y-2.5">
        {encontrados.length === 0 && (
          <p className="rounded-xl bg-muted/40 px-3 py-4 text-center text-sm text-muted-foreground">Nadie coincide con «{busqueda}».</p>
        )}
        {encontrados.map((m) => {
          const activos = m.schedule.filter((d) => d.active);
          const tot = m.schedule.reduce((t, d) => t + minutosDia(d), 0);
          return (
            <div key={m.id} className="rounded-2xl border border-primary/10 bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {m.firstName} {m.lastName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {ROL_CORTO[m.role] ?? m.role}
                    {m.office ? ` · ${m.office}` : ""}
                    {m.specialties?.length ? ` · ${m.specialties.join(", ")}` : ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                  {activos.length ? `${horasTexto(tot)} / semana` : "Sin días cargados"}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                {semanaCompleta(m.schedule).map((d) => (
                  <div key={d.day} className={`rounded-lg px-2 py-1.5 text-center ${d.active ? "bg-primary/[0.06]" : "bg-muted/40"}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{DIA_CORTO[d.day]}</p>
                    {d.active ? (
                      <>
                        <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
                          {d.start}–{d.end}
                        </p>
                        {d.breakStart && d.breakEnd && (
                          <p className="text-[9px] text-muted-foreground tabular-nums">
                            almuerzo {d.breakStart}–{d.breakEnd}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">Libre</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* Cobertura semanal: en cada hora de la semana, cuántos odontólogos están en horario, cuántos
   ya tienen un paciente agendado (Agenda) y cuántos quedan libres para dar turnos.
   El color indica la disponibilidad (libres sobre el total de odontólogos activos):
   verde = alta, ámbar = media, rojo = baja o completo, gris rayado = nadie atiende. */
type NivelCobertura = "alta" | "media" | "baja" | "cerrado";

const NIVELES_COBERTURA: Record<
  NivelCobertura,
  { titulo: string; celda: string; chip: string; punto: string }
> = {
  alta: {
    titulo: "Alta disponibilidad",
    celda:
      "bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-100 dark:ring-emerald-500/40",
    chip: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100",
    punto: "bg-emerald-500",
  },
  media: {
    titulo: "Disponibilidad media",
    celda:
      "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-500/20 dark:text-amber-100 dark:ring-amber-500/40",
    chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100",
    punto: "bg-amber-500",
  },
  baja: {
    titulo: "Baja disponibilidad o completo",
    celda:
      "bg-rose-100 text-rose-900 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-100 dark:ring-rose-500/40",
    chip: "bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100",
    punto: "bg-rose-500",
  },
  cerrado: {
    titulo: "Nadie atiende",
    celda:
      "bg-[repeating-linear-gradient(135deg,transparent_0_5px,rgba(100,116,139,0.12)_5px_7px)] bg-muted/40 text-muted-foreground ring-border",
    chip: "bg-muted text-muted-foreground",
    punto: "bg-slate-400",
  },
};

function CoberturaSemanal({ miembros }: { miembros: TeamMember[] }) {
  const DIAS: ScheduleDay["day"][] = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];
  const HORAS = Array.from({ length: 13 }, (_, i) => 8 + i); // 08 a 20
  const { turnos } = storeAgenda.usar();
  const odontologos = miembros.filter((m) => m.role === "odontologo" && m.status !== "inactivo");
  const total = odontologos.length;

  // Fechas de la semana en curso (lunes a sábado); el domingo muestra la semana que empieza.
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => setHoy(new Date()), []);
  const lunes = (() => {
    const d = hoy ? new Date(hoy) : new Date(2026, 0, 5);
    const dia = d.getDay();
    d.setDate(d.getDate() + (dia === 0 ? 1 : 1 - dia));
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const fechas = DIAS.map((_, i) => {
    const d = new Date(lunes);
    d.setDate(lunes.getDate() + i);
    return d;
  });
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const hoyIdx = hoy ? fechas.findIndex((f) => iso(f) === iso(hoy)) : -1;
  const horaActual = hoy?.getHours() ?? -1;

  const aMin = (h?: string) => {
    const [a = 0, b = 0] = (h ?? "").split(":").map(Number);
    return a * 60 + b;
  };

  const celda = (di: number, hora: number) => {
    const dia = DIAS[di] as ScheduleDay["day"];
    const fecha = iso(fechas[di] as Date);
    const t = hora * 60 + 30;
    const enHorario: TeamMember[] = [];
    const enPausa: TeamMember[] = [];
    for (const m of odontologos) {
      const d = m.schedule.find((x) => x.day === dia);
      if (!d?.active || t < aMin(d.start) || t >= aMin(d.end)) continue;
      if (d.breakStart && d.breakEnd && t >= aMin(d.breakStart) && t < aMin(d.breakEnd))
        enPausa.push(m);
      else enHorario.push(m);
    }
    const turnosHora = turnos.filter(
      (x) => x.fecha === fecha && x.estado !== "Cancelada" && Number(x.hora.slice(0, 2)) === hora,
    );
    const atendiendo = enHorario.filter((m) => turnosHora.some((x) => x.odontologo === nombre(m)));
    const libres = enHorario.filter((m) => !atendiendo.includes(m));
    const r = total ? libres.length / total : 0;
    const nivel: NivelCobertura =
      enHorario.length === 0 ? "cerrado" : r >= 0.6 ? "alta" : r >= 0.3 ? "media" : "baja";
    return { dia, fecha, hora, enHorario, enPausa, atendiendo, libres, turnosHora, nivel };
  };

  const [sel, setSel] = useState<{ di: number; hora: number } | null>(null);
  const elegido = sel ?? { di: Math.max(0, hoyIdx), hora: Math.min(20, Math.max(9, horaActual)) };
  const det = celda(elegido.di, elegido.hora);
  const fueraDeHorario = odontologos.filter(
    (m) => !det.enHorario.includes(m) && !det.enPausa.includes(m),
  );

  const huecos = DIAS.flatMap((d, di) =>
    HORAS.filter((h) => h >= 9 && h < 19 && celda(di, h).nivel === "cerrado").map(
      (h) => `${d.slice(0, 3)} ${h}h`,
    ),
  );
  const fechaCorta = (d: Date) => d.toLocaleDateString("es-AR", { day: "numeric", month: "short" });
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  // Mismos cortes que el color de cada casillero (60 % y 30 % del equipo libre).
  const limiteAlta = Math.max(1, Math.ceil(total * 0.6));
  const limiteMedia = Math.max(1, Math.ceil(total * 0.3));
  const rango = (desde: number, hasta: number) =>
    hasta <= desde ? `${desde} libre${desde === 1 ? "" : "s"}` : `${desde} a ${hasta} libres`;

  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-semibold">Disponibilidad de odontólogos por horario</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Semana del {fechaCorta(fechas[0] as Date)} al {fechaCorta(fechas[5] as Date)} · {total}{" "}
            odontólogo{total === 1 ? "" : "s"} activo{total === 1 ? "" : "s"}. Tocá un casillero
            para ver quién atiende.
          </p>
        </div>
      </div>

      {/* Qué significa cada casillero y cada color */}
      <div className="mt-3 grid gap-2 rounded-2xl bg-muted/30 p-3 text-[11px] ring-1 ring-border/60">
        <div className="flex items-center gap-2.5">
          <span className="grid h-11 w-12 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-100">
            <span className="text-center leading-none">
              <span className="block text-sm font-bold">2</span>
              <span className="mt-1 flex justify-center gap-0.5">
                <span className="size-1.5 rounded-full bg-emerald-600" />
                <span className="size-1.5 rounded-full bg-emerald-600" />
                <span className="size-1.5 rounded-full bg-primary" />
              </span>
            </span>
          </span>
          <p className="leading-snug text-muted-foreground">
            <b className="text-foreground">Número</b> = odontólogos libres para dar turnos en esa
            hora.{" "}
            <span className="whitespace-nowrap">
              <span className="inline-block size-2 rounded-full bg-emerald-600 align-middle" />{" "}
              libre
            </span>{" "}
            ·{" "}
            <span className="whitespace-nowrap">
              <span className="inline-block size-2 rounded-full bg-primary align-middle" />{" "}
              atendiendo un turno
            </span>
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" data-movil="1col">
          {(
            [
              ["alta", `${limiteAlta} o más libres`],
              ["media", rango(limiteMedia, limiteAlta - 1)],
              ["baja", limiteMedia > 1 ? rango(0, limiteMedia - 1) : "0 libres (completo)"],
              ["cerrado", "fuera de horario"],
            ] as const
          ).map(([n, d]) => (
            <li
              key={n}
              className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold ${NIVELES_COBERTURA[n].chip}`}
            >
              <span className={`size-2.5 shrink-0 rounded-full ${NIVELES_COBERTURA[n].punto}`} />
              <span className="min-w-0 leading-tight">
                {NIVELES_COBERTURA[n].titulo.replace(" o completo", "")}
                <span className="block text-[10px] font-medium opacity-75">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1fr_300px]">
        <table className="w-full table-fixed border-separate border-spacing-[3px] text-[11px]">
          <thead>
            <tr>
              <th className="w-11 sm:w-14" />
              {DIAS.map((d, i) => (
                <th
                  key={d}
                  className={`pb-1 text-center font-semibold ${i === hoyIdx ? "text-primary" : "text-muted-foreground"}`}
                >
                  <span className="block text-[11px] sm:text-xs">{d.slice(0, 3)}</span>
                  <span className="block text-[10px] font-medium opacity-80">
                    {(fechas[i] as Date).getDate()}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HORAS.map((h) => (
              <tr key={h}>
                <th
                  scope="row"
                  className={`pr-1 text-right text-[10px] font-semibold tabular-nums sm:text-[11px] ${h === horaActual ? "text-primary" : "text-muted-foreground"}`}
                >
                  {hh(h)}
                </th>
                {DIAS.map((d, di) => {
                  const c = celda(di, h);
                  const activo = elegido.di === di && elegido.hora === h;
                  const etiqueta =
                    c.nivel === "cerrado"
                      ? `${d} ${hh(h)}: nadie atiende`
                      : `${d} ${hh(h)}: ${c.libres.length} libre${c.libres.length === 1 ? "" : "s"}, ${c.atendiendo.length} atendiendo, de ${total} odontólogos. ${NIVELES_COBERTURA[c.nivel].titulo}`;
                  return (
                    <td key={d} className="p-0">
                      <button
                        type="button"
                        onClick={() => setSel({ di, hora: h })}
                        aria-label={etiqueta}
                        aria-pressed={activo}
                        title={etiqueta}
                        className={`flex h-10 w-full flex-col items-center justify-center rounded-lg ring-1 transition sm:h-11 ${NIVELES_COBERTURA[c.nivel].celda} ${activo ? "outline outline-2 outline-offset-1 outline-primary" : ""}`}
                      >
                        {c.nivel === "cerrado" ? (
                          <span className="text-xs opacity-60">—</span>
                        ) : (
                          <>
                            <span className="text-[13px] font-bold leading-none sm:text-sm">
                              {c.libres.length}
                            </span>
                            <span className="mt-1 flex max-w-full justify-center gap-[3px] overflow-hidden px-0.5">
                              {c.libres.map((m) => (
                                <span
                                  key={m.id}
                                  className="size-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-300"
                                />
                              ))}
                              {c.atendiendo.map((m) => (
                                <span
                                  key={m.id}
                                  className="size-1.5 shrink-0 rounded-full bg-primary"
                                />
                              ))}
                            </span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Detalle del casillero elegido */}
        <div
          className="h-fit rounded-2xl bg-background/70 p-3.5 ring-1 ring-primary/15"
          aria-live="polite"
        >
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            {det.dia} {(fechas[elegido.di] as Date).getDate()} · {hh(det.hora)} a {hh(det.hora + 1)}
          </p>
          <p
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${NIVELES_COBERTURA[det.nivel].chip}`}
          >
            <span className={`size-2 rounded-full ${NIVELES_COBERTURA[det.nivel].punto}`} />
            {det.nivel === "cerrado"
              ? "Nadie atiende: la Agenda no ofrece turnos"
              : det.libres.length === 0
                ? "Completo: todos atendiendo"
                : NIVELES_COBERTURA[det.nivel].titulo.replace(" o completo", "")}
          </p>
          <dl className="mt-3 space-y-2.5 text-xs">
            <GrupoCobertura
              titulo={`Libres para turnos (${det.libres.length})`}
              punto="bg-emerald-600"
              nombres={det.libres.map(nombre)}
            />
            <GrupoCobertura
              titulo={`Atendiendo (${det.atendiendo.length})`}
              punto="bg-primary"
              nombres={det.atendiendo.map((m) => {
                const t = det.turnosHora.find((x) => x.odontologo === nombre(m));
                return t ? `${nombre(m)} · ${t.hora} ${t.paciente}` : nombre(m);
              })}
            />
            {det.enPausa.length > 0 && (
              <GrupoCobertura
                titulo={`En pausa (${det.enPausa.length})`}
                punto="bg-amber-500"
                nombres={det.enPausa.map(nombre)}
              />
            )}
            <GrupoCobertura
              titulo={`No atiende a esa hora (${fueraDeHorario.length})`}
              punto="bg-slate-400"
              nombres={fueraDeHorario.map(nombre)}
            />
          </dl>
          <Link
            to={"/demo/agenda" as never}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <Clock className="size-3.5" /> Ver la Agenda
          </Link>
        </div>
      </div>

      {huecos.length > 0 && (
        <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 ring-1 ring-amber-500/25 dark:text-amber-200">
          Franjas sin odontólogo entre 9 y 19 h: {huecos.slice(0, 8).join(", ")}
          {huecos.length > 8 ? ` y ${huecos.length - 8} más` : ""}.
        </p>
      )}
    </div>
  );
}

function GrupoCobertura({
  titulo,
  punto,
  nombres,
}: {
  titulo: string;
  punto: string;
  nombres: string[];
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 font-semibold text-foreground">
        <span className={`size-2 rounded-full ${punto}`} />
        {titulo}
      </dt>
      <dd className="mt-0.5 pl-3.5 text-muted-foreground">
        {nombres.length ? nombres.join(" · ") : "—"}
      </dd>
    </div>
  );
}

/* ───────────── Permisos y accesos ───────────── */

function Permisos({ onToast }: { onToast: (m: string) => void }) {
  const { miembros, actualizarMiembro } = useEquipo();
  const [seleccionado, setSeleccionado] = useState<string | null>(miembros[0]?.id ?? null);
  const miembro = miembros.find((m) => m.id === seleccionado) ?? miembros[0];

  if (!miembro) return <VacioEquipo accion="gestionar sus permisos y accesos" />;

  const activos = miembro.permissions.filter((p) => p.enabled).length;

  const alternar = (key: string) => {
    const permiso = miembro.permissions.find((p) => p.key === key);
    actualizarMiembro(miembro.id, (m) => ({
      ...m,
      permissions: m.permissions.map((p) => (p.key === key ? { ...p, enabled: !p.enabled } : p)),
    }));
    auditarPermiso(
      `${permiso?.enabled ? "Quitó" : "Dio"} el permiso «${permiso?.label ?? key}» a ${nombre(miembro)}`,
    );
  };

  const cambiarRol = (rol: TeamRole) => {
    actualizarMiembro(miembro.id, (m) => ({ ...m, role: rol, permissions: permsFor(rol) }));
    auditarPermiso(`Cambió el rol de ${nombre(miembro)} a ${ROLE_LABEL[rol]}`);
    onToast(`${nombre(miembro)} ahora es ${ROLE_LABEL[rol]} (permisos del rol aplicados)`);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <ul className={`${CARD} h-fit space-y-1 p-2`}>
          {miembros.map((m) => {
            const n = m.permissions.filter((p) => p.enabled).length;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setSeleccionado(m.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    m.id === miembro.id ? "bg-primary/10" : "hover:bg-muted/60"
                  }`}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                    {iniciales(m)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{nombre(m)}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {ROLE_LABEL[m.role]}
                    </span>
                  </span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    {n === m.permissions.length ? "Total" : `${n}/${m.permissions.length}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className={CARD}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-base font-semibold">{nombre(miembro)}</p>
              <p className="text-xs text-muted-foreground">
                {activos} de {miembro.permissions.length} permisos activos
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="text-xs font-semibold text-muted-foreground">Rol</span>
                <Seleccion
                  value={miembro.role}
                  onChange={(e) => cambiarRol(e.target.value as TeamRole)}
                  className={`${INPUT} mt-1 w-48`}
                >
                  {(Object.keys(ROLE_LABEL) as TeamRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </Seleccion>
              </label>
              <button
                type="button"
                onClick={() => {
                  actualizarMiembro(miembro.id, (m) => ({ ...m, permissions: permsFor(m.role) }));
                  onToast("Permisos restablecidos según el rol");
                }}
                className="btn-ce-outline"
              >
                <RotateCcw />
                Restablecer rol
              </button>
            </div>
          </div>

          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {miembro.permissions.map((p) => (
              <li key={p.key}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={p.enabled}
                  onClick={() => alternar(p.key)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                    p.enabled ? "border-primary/30 bg-primary/5" : "border-border hover:bg-muted/50"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <KeyRound
                      className={`size-3.5 ${p.enabled ? "text-primary" : "text-muted-foreground"}`}
                    />
                    {p.label}
                  </span>
                  <span
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                      p.enabled ? "bg-primary" : "bg-muted-foreground/30"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 grid size-4 place-items-center rounded-full bg-white shadow transition-all ${
                        p.enabled ? "left-[18px]" : "left-0.5"
                      }`}
                    >
                      {p.enabled ? (
                        <Check className="size-2.5 text-primary" />
                      ) : (
                        <X className="size-2.5 text-muted-foreground" />
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <PermisosPortalEditor miembro={miembro} onCambio={auditarPermiso} />
      <MatrizAccesos miembros={miembros} seleccionado={miembro.id} onElegir={setSeleccionado} />
    </div>
  );
}

/* Vista general: qué tiene habilitado cada integrante. */
function MatrizAccesos({
  miembros,
  seleccionado,
  onElegir,
}: {
  miembros: TeamMember[];
  seleccionado: string;
  onElegir: (id: string) => void;
}) {
  const permisos = miembros[0]?.permissions ?? [];
  return (
    <div className={CARD}>
      <p className="text-sm font-semibold">Resumen de accesos del equipo</p>
      <p className="text-xs text-muted-foreground">Tocá un integrante para editar sus permisos.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.06em] text-muted-foreground">
              <th className="py-2 pr-3 font-semibold">Integrante</th>
              {permisos.map((p) => (
                <th key={p.key} className="px-1 py-2 text-center font-semibold" title={p.label}>
                  {p.label
                    .replace("Gestionar ", "")
                    .replace("Ver ", "")
                    .replace("Acceder a ", "")
                    .replace("Crear ", "Crear ")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-primary/[0.07]">
            {miembros.map((m) => (
              <tr
                key={m.id}
                onClick={() => onElegir(m.id)}
                className={`cursor-pointer transition-colors ${m.id === seleccionado ? "bg-primary/[0.07]" : "hover:bg-primary/[0.03]"}`}
              >
                <td className="py-2 pr-3">
                  <p className="font-semibold">{nombre(m)}</p>
                  <p className="text-[10px] text-muted-foreground">{ROLE_LABEL[m.role]}</p>
                </td>
                {permisos.map((p) => {
                  const on = m.permissions.find((x) => x.key === p.key)?.enabled;
                  return (
                    <td key={p.key} className="px-1 py-2 text-center">
                      {on ? (
                        <span className="inline-grid size-5 place-items-center rounded-full bg-primary/15 text-primary">
                          <Check className="size-3" />
                        </span>
                      ) : (
                        <span className="inline-block size-1.5 rounded-full bg-muted-foreground/25" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* Turnos ya dados que, con el horario actual, quedan afuera (cambió el horario o el día libre).
   Se ven al momento y cada uno se pasa desde la Agenda. */
function TurnosFueraDeHorario({ miembro }: { miembro: TeamMember }) {
  const { turnos, ajustes } = storeAgenda.usar();
  const navigate = useNavigate();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (!montado) return null;
  const n = `${miembro.firstName} ${miembro.lastName}`.trim();
  const { duracion } = tiemposAgenda(ajustes);
  const d = new Date();
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const lista = turnos
    .filter((t) => t.odontologo === n && t.fecha >= hoy && !["Cancelada", "Atendida", "Ausente"].includes(t.estado))
    .map((t) => ({ t, motivo: fueraDeHorario(miembro, t.fecha, t.hora, t.duracion ?? duracion) }))
    .filter((x): x is { t: (typeof turnos)[number]; motivo: string } => !!x.motivo)
    .sort((a, b) => `${a.t.fecha}${a.t.hora}`.localeCompare(`${b.t.fecha}${b.t.hora}`));
  if (!lista.length) return null;
  const fecha = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
  return (
    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
      <p className="text-sm font-semibold text-amber-900">
        {lista.length === 1 ? "1 turno ya dado queda" : `${lista.length} turnos ya dados quedan`} fuera de este horario
      </p>
      <p className="text-[11px] text-amber-800/80">Pasalos a otro horario o a otro profesional, y avisale al paciente.</p>
      <ul className="mt-2 space-y-1.5">
        {lista.slice(0, 8).map(({ t, motivo }) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/85 px-3 py-2 text-xs ring-1 ring-amber-100">
            <span className="min-w-0">
              <b>{fecha(t.fecha)} {t.hora}</b> · {t.paciente}
              <span className="block text-[11px] text-muted-foreground">{motivo.charAt(0).toUpperCase() + motivo.slice(1)}</span>
            </span>
            <button
              type="button"
              className="rounded-full border border-primary/20 bg-white px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/[0.05]"
              onClick={() => {
                pedirAbrir({ tipo: "turno", id: t.id, nombre: t.paciente, detalle: "" });
                try {
                  sessionStorage.setItem("cloud-esther:abrir-turno-editar", "1");
                } catch {
                  /* sin almacenamiento */
                }
                void navigate({ to: "/demo/agenda" });
              }}
            >
              Pasarlo
            </button>
          </li>
        ))}
      </ul>
      {lista.length > 8 && <p className="mt-1 text-[11px] text-amber-800/80">Y {lista.length - 8} más.</p>}
    </div>
  );
}

/* En qué sedes trabaja cada persona (solo si la clínica tiene más de una sede).
   Sin ninguna marcada = trabaja en todas. */
function SedesDelMiembro({ miembro, onToast }: { miembro: TeamMember; onToast: (m: string) => void }) {
  const { clinic } = useCloudEsther();
  const { sucursales } = useClinicSettings(clinic);
  const { actualizarMiembro } = useEquipo();
  if (sucursales.length < 2) return null;
  const mias = (miembro.sedes ?? []).filter((x) => sucursales.includes(x));
  const todas = mias.length === 0;
  const cambiar = (sede: string) => {
    const base = todas ? [] : mias;
    const next = base.includes(sede) ? base.filter((x) => x !== sede) : [...base, sede];
    const final = next.length === sucursales.length ? [] : next;
    actualizarMiembro(miembro.id, (m) => ({ ...m, sedes: final }));
    onToast(final.length ? `${miembro.firstName} trabaja en: ${final.join(", ")}` : `${miembro.firstName} trabaja en todas las sedes`);
  };
  const esAdmin = miembro.role === "administrador";
  return (
    <div className="mt-4 rounded-xl border border-primary/15 bg-primary/[0.03] p-3">
      <p className="text-xs font-semibold">Sedes donde trabaja</p>
      <p className="text-[11px] text-muted-foreground">
        {esAdmin
          ? "El Administrador ve todas las sedes."
          : miembro.role === "odontologo"
            ? "Solo se le dan turnos en estas sedes (también en los turnos online)."
            : "Ve la agenda y la caja solo de estas sedes."}{" "}
        Sin ninguna marcada, trabaja en todas.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            if (todas) return;
            actualizarMiembro(miembro.id, (m) => ({ ...m, sedes: [] }));
            onToast(`${miembro.firstName} trabaja en todas las sedes`);
          }}
          aria-pressed={todas}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${todas ? "border-primary bg-primary text-primary-foreground" : "border-primary/20 bg-white text-foreground/80 hover:border-primary/40"}`}
        >
          Todas
        </button>
        {sucursales.map((sede) => {
          const on = !todas && mias.includes(sede);
          return (
            <button
              key={sede}
              type="button"
              disabled={esAdmin}
              onClick={() => cambiar(sede)}
              aria-pressed={on}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${on ? "border-primary bg-primary text-primary-foreground" : "border-primary/20 bg-white text-foreground/80 hover:border-primary/40"}`}
            >
              {sede}
            </button>
          );
        })}
      </div>
    </div>
  );
}
