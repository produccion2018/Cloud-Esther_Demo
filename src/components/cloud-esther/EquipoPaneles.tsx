import { useEffect, useState } from "react";
import { telefonoInternacional } from "@/lib/clinica/whatsapp";
import { demoMandaCorreos, invitarAlEquipoDemo } from "@/lib/cloud-esther/demo-servidor";
import { clinicaActualId } from "@/lib/cloud-esther/auth-store";
import type { FormEvent, ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { invitarAlEquipo, invitarPorWhatsApp, reenviarInvitacion, verEquipo, type PersonaEquipo } from "@/lib/clinica/api";
import { abrirAvisoAusenciaWhatsApp } from "@/lib/clinica/whatsapp";
import { pedirAbrir } from "@/lib/clinica/chat";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarOff,
  UserCheck,
  CalendarX2,
  MessageCircle,
  Check,
  Clock3,
  Mail,
  Plus,
  RefreshCcw,
  Send,
  Trash2,
  TrendingUp,
  Trophy,
  UserPlus,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { aMinutos, storeAgenda, tiemposAgenda, turnoSolapa, type Turno } from "@/lib/cloud-esther/agenda-store";
import {
  useEquipo,
  TIPOS_AUSENCIA,
  type Ausencia,
  type TipoAusencia,
} from "@/lib/cloud-esther/equipo-store";
import {
  emptyMember,
  permsFor,
  type TeamMember,
  type TeamRole,
} from "@/lib/cloud-esther/equipo-profesional-data";
import { capitalizarNombre } from "@/lib/utils";
import { useCloudEsther } from "@/lib/cloud-esther/data";
import { dentroDelLimite, MENSAJE_LIMITE } from "@/lib/cloud-esther/planes-config";
import { usuariosInternos } from "@/lib/cloud-esther/equipo-store";
import {
  asegurarAcceso,
  setEquipoPortal,
  storeEquipoPortal,
} from "@/lib/cloud-esther/portal-equipo-store";
import { Seleccion } from "@/components/ui/seleccion";

/* Ubicación: src/components/cloud-esther/EquipoPaneles.tsx

   Paneles extra de "Integrantes": desempeño (desde la Agenda), ausencias y licencias,
   e invitaciones pendientes. Todo separado por empresa. */

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function sumarDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatearFecha(iso: string) {
  return iso ? iso.split("-").reverse().join("/") : "";
}

export const nombreDe = (m: TeamMember) => `${m.firstName} ${m.lastName}`.trim();

/** Valor orientativo de cada práctica para estimar la producción. */
const VALOR_PRACTICA: Record<string, number> = {
  "Primera consulta": 15000,
  Control: 10000,
  "Limpieza dental": 25000,
  Restauración: 40000,
  Endodoncia: 120000,
  Extracción: 45000,
  "Control de ortodoncia": 40000,
  Blanqueamiento: 90000,
  "Evaluación de implante": 20000,
  Urgencia: 30000,
};

export function ausenteHoy(ausencias: Ausencia[], miembroId: string, dia = hoyISO()) {
  return ausencias.find((a) => a.miembroId === miembroId && a.desde <= dia && a.hasta >= dia);
}

export function turnosDe(turnos: Turno[], m: TeamMember) {
  return turnos.filter((t) => t.odontologo === nombreDe(m));
}

const BTN_PRIMARIO = "btn-ce";
const BTN_SECUNDARIO = "btn-ce-outline";
const INPUT =
  "h-9 w-full rounded-xl border border-primary/12 bg-white px-3 text-sm outline-none transition-all placeholder:text-muted-foreground focus:border-primary/45 focus:ring-4 focus:ring-primary/10";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function Resumen({
  label,
  valor,
  icon: Icon,
  tono = "text-foreground",
}: {
  label: string;
  valor: string;
  icon: LucideIcon;
  tono?: string;
}) {
  return (
    <div className="card-grad flex items-start justify-between p-3.5">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </p>
        <p className={`mt-1 text-xl font-bold ${tono}`}>{valor}</p>
      </div>
      <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
    </div>
  );
}

function Avatar({ m, size = "size-10" }: { m: TeamMember; size?: string }) {
  return (
    <span
      className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-violet-400 text-xs font-bold text-white shadow-sm`}
    >
      {`${m.firstName[0] ?? ""}${m.lastName[0] ?? ""}`.toUpperCase()}
    </span>
  );
}

function Modal({
  titulo,
  onClose,
  children,
}: {
  titulo: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              Equipo
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">{titulo}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-8 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ───────────── Desempeño ───────────── */

/* ───────────── Ocupación: horas disponibles vs. ocupadas y huecos libres ───────────── */
const DIAS_NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
const DIAS_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const lunesDe = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  const dow = d.getDay();
  return sumarDias(iso, dow === 0 ? -6 : 1 - dow);
};
const aHoraOc = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function OcupacionEquipo() {
  const { miembros, ausencias } = useEquipo();
  const { turnos, bloqueos, ajustes } = storeAgenda.usar();
  const navigate = useNavigate();
  const [semana, setSemana] = useState<0 | 1>(0);
  const hoy = hoyISO();
  const ahora = new Date();
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
  const { intervalo, duracion } = tiemposAgenda(ajustes);
  const lunes = sumarDias(lunesDe(hoy), semana * 7);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));

  const filas = miembros
    .filter((m) => m.role === "odontologo" && m.status === "activo")
    .map((m) => {
      const n = nombreDe(m);
      const conHorario = (m.schedule ?? []).some((d) => d.active);
      let disponible = 0;
      let ocupado = 0;
      const huecos: { fecha: string; hora: string }[] = [];
      for (const fecha of dias) {
        const turnosDia = turnos.filter((t) => t.fecha === fecha && t.odontologo === n && t.estado !== "Cancelada");
        ocupado += turnosDia.reduce((acc, t) => acc + (t.duracion ?? duracion), 0);
        if (ausencias.some((a) => a.miembroId === m.id && a.desde <= fecha && a.hasta >= fecha)) continue;
        const jornada = (m.schedule ?? []).find((d) => d.day === DIAS_NOMBRE[new Date(`${fecha}T12:00:00`).getDay()]);
        if (!jornada?.active) continue;
        const ini = aMinutos(jornada.start);
        const fin = aMinutos(jornada.end);
        const pausa0 = jornada.breakStart ? aMinutos(jornada.breakStart) : -1;
        const pausa1 = jornada.breakEnd ? aMinutos(jornada.breakEnd) : -1;
        disponible += Math.max(0, fin - ini - (pausa0 >= 0 && pausa1 > pausa0 ? pausa1 - pausa0 : 0));
        // Huecos libres desde ahora: franjas sin turno, sin pausa y sin bloqueo de la clínica
        for (let h = ini; h + duracion <= fin && huecos.length < 40; h += intervalo) {
          if (fecha < hoy || (fecha === hoy && h <= ahoraMin)) continue;
          if (pausa0 >= 0 && h < pausa1 && h + duracion > pausa0) continue;
          if (bloqueos.some((b) => b.fecha === fecha && h < aMinutos(b.hasta) && h + duracion > aMinutos(b.desde))) continue;
          if (turnosDia.some((t) => turnoSolapa(t, h, h + duracion, duracion))) continue;
          huecos.push({ fecha, hora: aHoraOc(h) });
        }
      }
      const pct = disponible ? Math.min(100, Math.round((ocupado / disponible) * 100)) : 0;
      return { m, n, conHorario, disponible, ocupado, pct, huecos };
    })
    .sort((a, b) => b.pct - a.pct);

  const totDisp = filas.reduce((a, f) => a + f.disponible, 0);
  const totOcup = filas.reduce((a, f) => a + f.ocupado, 0);
  const totHuecos = filas.reduce((a, f) => a + f.huecos.length, 0);
  const horas = (min: number) => `${Math.round((min / 60) * 10) / 10} h`.replace(".", ",");
  const darTurno = (n: string, h: { fecha: string; hora: string }) => {
    try {
      sessionStorage.setItem("cloud-esther:nuevo-turno", JSON.stringify({ ...h, odontologo: n }));
    } catch {
      /* sin almacenamiento */
    }
    void navigate({ to: "/demo/agenda" });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Del {formatearFecha(dias[0]!).slice(0, 5)} al {formatearFecha(dias[6]!).slice(0, 5)}: cuánto de su horario ya está ocupado y qué huecos quedan para ofrecer.
        </p>
        <div className="flex rounded-full bg-white p-0.5 ring-1 ring-primary/12">
          {(
            [
              [0, "Esta semana"],
              [1, "La próxima"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={l}
              onClick={() => setSemana(v)}
              aria-pressed={semana === v}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                semana === v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <Resumen label="Horas de atención" valor={horas(totDisp)} icon={Clock3} tono="text-primary" />
        <Resumen
          label="Ocupación"
          valor={totDisp ? `${Math.min(100, Math.round((totOcup / totDisp) * 100))}%` : "—"}
          icon={TrendingUp}
          tono="text-emerald-600"
        />
        <Resumen label="Huecos para ofrecer" valor={String(totHuecos)} icon={CalendarCheck2} tono="text-amber-600" />
      </div>
      {filas.length === 0 ? (
        <p className="card-grad p-6 text-center text-sm text-muted-foreground">Cargá a los profesionales en Integrantes para ver su ocupación.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filas.map((f) => (
            <li key={f.m.id} className="card-grad p-4">
              <div className="flex items-center gap-3">
                <Avatar m={f.m} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{f.n}</p>
                  <p className="text-xs text-muted-foreground">
                    {f.conHorario
                      ? `${horas(f.ocupado)} ocupadas de ${horas(f.disponible)}`
                      : "Sin horario cargado"}
                  </p>
                </div>
                {f.conHorario && (
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      f.pct >= 90 ? "bg-rose-100 text-rose-700" : f.pct >= 60 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {f.pct}%
                  </span>
                )}
              </div>
              {f.conHorario ? (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-primary/10">
                    <div
                      className={`h-full rounded-full transition-all ${f.pct >= 90 ? "bg-rose-500" : f.pct >= 60 ? "bg-emerald-500" : "bg-amber-400"}`}
                      style={{ width: `${f.pct}%` }}
                    />
                  </div>
                  {f.huecos.length > 0 ? (
                    <div className="mt-3">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                        Próximos huecos ({f.huecos.length}) · tocá uno para dar el turno
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {f.huecos.slice(0, 8).map((h) => (
                          <button
                            key={`${h.fecha}-${h.hora}`}
                            onClick={() => darTurno(f.n, h)}
                            className="rounded-full border border-primary/15 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/[0.05]"
                          >
                            {DIAS_CORTO[new Date(`${h.fecha}T12:00:00`).getDay()]} {formatearFecha(h.fecha).slice(0, 2)} · {h.hora}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">Sin huecos libres {semana === 0 ? "lo que queda de la semana" : "esa semana"}.</p>
                  )}
                </>
              ) : (
                <Link to="/demo/equipo-profesional/agendas-horarios" className="mt-3 inline-flex text-xs font-semibold text-primary hover:underline">
                  Cargar su horario →
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DesempenoEquipo() {
  const { miembros } = useEquipo();
  const { turnos } = storeAgenda.usar();
  const [dias, setDias] = useState<7 | 30 | 90>(30);
  const hoy = hoyISO();
  const desde = sumarDias(hoy, -dias);

  const filas = miembros
    .filter((m) => m.role === "odontologo" && m.status !== "inactivo")
    .map((m) => {
      const suyos = turnosDe(turnos, m);
      const periodo = suyos.filter((t) => t.fecha >= desde && t.fecha <= hoy);
      const atendidos = periodo.filter((t) => t.estado === "Atendida");
      const ausentes = periodo.filter((t) => t.estado === "Ausente").length;
      const cancelados = periodo.filter((t) => t.estado === "Cancelada").length;
      const cerrados = atendidos.length + ausentes;
      const produccion = atendidos.reduce(
        (a, t) => a + (VALOR_PRACTICA[t.tratamiento] ?? 20000),
        0,
      );
      const pctComision = m.commissions?.length
        ? m.commissions.reduce((a, c) => a + c.percentage, 0) / m.commissions.length
        : 0;
      return {
        m,
        atendidos: atendidos.length,
        ausentes,
        cancelados,
        asistencia: cerrados ? Math.round((atendidos.length / cerrados) * 100) : 100,
        proximos: suyos.filter(
          (t) => t.fecha > hoy && t.fecha <= sumarDias(hoy, 7) && t.estado !== "Cancelada",
        ).length,
        pacientes: new Set(atendidos.map((t) => t.paciente)).size,
        produccion,
        comision: Math.round((produccion * pctComision) / 100),
        pctComision,
      };
    })
    .sort((a, b) => b.produccion - a.produccion || b.atendidos - a.atendidos);

  const maxProd = Math.max(1, ...filas.map((f) => f.produccion));
  const totalAtendidos = filas.reduce((a, f) => a + f.atendidos, 0);
  const totalProd = filas.reduce((a, f) => a + f.produccion, 0);
  const totalAus = filas.reduce((a, f) => a + f.ausentes, 0);
  const asistenciaGeneral =
    totalAtendidos + totalAus
      ? Math.round((totalAtendidos / (totalAtendidos + totalAus)) * 100)
      : 100;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Calculado con los turnos de la Agenda. Los valores de producción son orientativos.
        </p>
        <div className="flex rounded-full border border-primary/15 bg-white p-0.5">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDias(d)}
              aria-pressed={dias === d}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${dias === d ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {d} días
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Resumen
          label="Turnos atendidos"
          valor={String(totalAtendidos)}
          icon={Check}
          tono="text-primary"
        />
        <Resumen
          label="Asistencia general"
          valor={`${asistenciaGeneral}%`}
          icon={TrendingUp}
          tono="text-emerald-600"
        />
        <Resumen
          label="Ausencias de pacientes"
          valor={String(totalAus)}
          icon={CalendarX2}
          tono={totalAus ? "text-amber-600" : ""}
        />
        <Resumen
          label="Producción estimada"
          valor={`$\u00a0${totalProd.toLocaleString("es-AR")}`}
          icon={Trophy}
        />
      </div>
      {filas.length === 0 ? (
        <p className="card-grad p-6 text-center text-sm text-muted-foreground">
          No hay odontólogos activos para medir.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {filas.map((f, i) => (
            <li key={f.m.id} className="card-grad p-4">
              <div className="flex items-center gap-3">
                <span className="relative">
                  <Avatar m={f.m} size="size-11" />
                  {i === 0 && f.produccion > 0 && (
                    <span
                      className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-amber-400 text-white shadow"
                      title="Mayor producción"
                    >
                      <Trophy className="size-3" />
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{nombreDe(f.m)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {f.m.specialties?.join(", ") || "Odontología general"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="whitespace-nowrap text-base font-bold">{`$\u00a0${f.produccion.toLocaleString("es-AR")}`}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {f.pctComision
                      ? `Comisión ${f.pctComision.toFixed(0)}%: $ ${f.comision.toLocaleString("es-AR")}`
                      : "Sin comisión configurada"}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-primary/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-fuchsia-500"
                  style={{ width: `${(f.produccion / maxProd) * 100}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5 text-center">
                {[
                  ["Atendidos", f.atendidos],
                  ["Pacientes", f.pacientes],
                  ["Ausentes", f.ausentes],
                  ["Cancelados", f.cancelados],
                  ["Próx. 7 días", f.proximos],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-white/80 px-1 py-1.5">
                    <p className="text-sm font-bold">{v}</p>
                    <p className="text-[9.5px] leading-tight text-muted-foreground">{l}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Asistencia de sus pacientes:{" "}
                <b className={f.asistencia >= 85 ? "text-emerald-600" : "text-amber-600"}>
                  {f.asistencia}%
                </b>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────────── Ausencias y licencias ───────────── */

export function AusenciasEquipo({ onToast }: { onToast: (m: string) => void }) {
  const { miembros, ausencias, setAusencias } = useEquipo();
  const { turnos } = storeAgenda.usar();
  const [abierto, setAbierto] = useState(false);
  const [verPasadas, setVerPasadas] = useState(false);
  const [reprogramar, setReprogramar] = useState<Ausencia | null>(null);
  const hoy = hoyISO();

  const lista = [...ausencias]
    .filter((a) => verPasadas || a.hasta >= hoy)
    .sort((a, b) => a.desde.localeCompare(b.desde));
  const hoyFuera = ausencias.filter((a) => a.desde <= hoy && a.hasta >= hoy);
  const proximas = ausencias.filter((a) => a.desde > hoy && a.desde <= sumarDias(hoy, 30));

  const afectados = (a: Ausencia) => {
    const m = miembros.find((x) => x.id === a.miembroId);
    if (!m) return [];
    return turnosDe(turnos, m).filter(
      (t) =>
        t.fecha >= a.desde &&
        t.fecha <= a.hasta &&
        t.estado !== "Cancelada" &&
        t.estado !== "Atendida",
    );
  };

  const COLOR: Record<TipoAusencia, string> = {
    Vacaciones: "bg-sky-100 text-sky-700",
    "Licencia médica": "bg-rose-100 text-rose-700",
    Capacitación: "bg-violet-100 text-violet-700",
    "Trámite personal": "bg-amber-100 text-amber-700",
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Vacaciones, licencias y capacitaciones. Te avisa si hay turnos que reprogramar.
        </p>
        <div className="flex gap-2">
          <button className={BTN_SECUNDARIO} onClick={() => setVerPasadas((v) => !v)}>
            <Clock3 className="size-3.5" />
            {verPasadas ? "Ocultar pasadas" : "Ver pasadas"}
          </button>
          <button className={BTN_PRIMARIO} onClick={() => setAbierto(true)}>
            <Plus className="size-4" />
            Registrar ausencia
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <Resumen
          label="Fuera hoy"
          valor={String(hoyFuera.length)}
          icon={CalendarOff}
          tono={hoyFuera.length ? "text-amber-600" : ""}
        />
        <Resumen
          label="Próximos 30 días"
          valor={String(proximas.length)}
          icon={Clock3}
          tono="text-primary"
        />
        <Resumen
          label="Turnos a reprogramar"
          valor={String(
            ausencias
              .filter((a) => a.hasta >= hoy)
              .reduce((acc, a) => acc + afectados(a).length, 0),
          )}
          icon={RefreshCcw}
          tono="text-destructive"
        />
      </div>
      {lista.length === 0 ? (
        <p className="card-grad p-6 text-center text-sm text-muted-foreground">
          No hay ausencias registradas.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {lista.map((a) => {
            const m = miembros.find((x) => x.id === a.miembroId);
            if (!m) return null;
            const turnosAfectados = afectados(a);
            const enCurso = a.desde <= hoy && a.hasta >= hoy;
            const dias =
              Math.round(
                (new Date(`${a.hasta}T12:00:00`).getTime() -
                  new Date(`${a.desde}T12:00:00`).getTime()) /
                  86_400_000,
              ) + 1;
            return (
              <li key={a.id} className={`card-grad p-4 ${a.hasta < hoy ? "opacity-60" : ""}`}>
                <div className="flex items-start gap-3">
                  <Avatar m={m} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                      {nombreDe(m)}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${COLOR[a.tipo]}`}
                      >
                        {a.tipo}
                      </span>
                      {enCurso && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700">
                          En curso
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {a.desde === a.hasta
                        ? formatearFecha(a.desde)
                        : `Del ${formatearFecha(a.desde)} al ${formatearFecha(a.hasta)}`}{" "}
                      · {dias} {dias === 1 ? "día" : "días"}
                      {a.nota ? ` · ${a.nota}` : ""}
                    </p>
                  </div>
                  <button
                    className="grid size-8 place-items-center rounded-full border border-primary/12 bg-white text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Eliminar ausencia"
                    onClick={() => {
                      setAusencias((prev) => prev.filter((x) => x.id !== a.id));
                      onToast("Ausencia eliminada");
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                {turnosAfectados.length > 0 && a.hasta >= hoy && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/15 bg-destructive/[0.05] px-3 py-2">
                    <p className="text-xs text-destructive">
                      {turnosAfectados.length}{" "}
                      {turnosAfectados.length === 1 ? "turno agendado" : "turnos agendados"} en esas
                      fechas:{" "}
                      {turnosAfectados
                        .slice(0, 3)
                        .map((t) => `${formatearFecha(t.fecha).slice(0, 5)} ${t.paciente}`)
                        .join(", ")}
                      {turnosAfectados.length > 3 ? "…" : ""}
                    </p>
                    <button className={BTN_SECUNDARIO} onClick={() => setReprogramar(a)}>
                      <RefreshCcw className="size-3.5" />
                      Reprogramar
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {abierto && (
        <Modal titulo="Registrar ausencia" onClose={() => setAbierto(false)}>
          <AusenciaForm
            miembros={miembros.filter((m) => m.status !== "inactivo")}
            onCancel={() => setAbierto(false)}
            onSubmit={(a) => {
              const nueva = { ...a, id: `a-${Date.now()}` };
              setAusencias((prev) => [...prev, nueva]);
              setAbierto(false);
              const m = miembros.find((x) => x.id === a.miembroId);
              const k = afectados(nueva).length;
              onToast(
                `Ausencia de ${m ? nombreDe(m) : "integrante"} registrada${k ? `: tiene ${k} turno${k === 1 ? "" : "s"} para reprogramar` : ""}`,
              );
              // Si tenía turnos en esas fechas, se abre la lista para avisar y pasarlos
              if (k) setReprogramar(nueva);
            }}
          />
        </Modal>
      )}
      {reprogramar && (
        <Modal titulo="Turnos para reprogramar" onClose={() => setReprogramar(null)}>
          <TurnosParaReprogramar a={reprogramar} ids={afectados(reprogramar).map((t) => t.id)} onToast={onToast} />
        </Modal>
      )}
    </div>
  );
}

/** Los turnos que caen en una ausencia: avisar al paciente por WhatsApp y pasarlo a otro día. */
function TurnosParaReprogramar({ a, ids, onToast }: { a: Ausencia; ids: number[]; onToast: (m: string) => void }) {
  const { miembros, ausencias } = useEquipo();
  const { turnos, ajustes } = storeAgenda.usar();
  const { clinica } = useSesion();
  const navigate = useNavigate();
  const m = miembros.find((x) => x.id === a.miembroId);
  const profesional = m ? nombreDe(m) : "Tu profesional";
  // Los turnos de la ausencia (aunque ya los cubra otro profesional, siguen en la lista)
  const [mios] = useState(() => new Set(ids));
  const lista = turnos
    .filter((t) => mios.has(t.id) && t.estado !== "Cancelada")
    .sort((x, y) => `${x.fecha}${x.hora}`.localeCompare(`${y.fecha}${y.hora}`));
  const { duracion } = tiemposAgenda(ajustes);
  const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  /** ¿Puede este profesional tomar este turno? (no está ausente, atiende ese día y está libre a esa hora) */
  const motivoNoPuede = (r: TeamMember, t: Turno): string | null => {
    if (ausencias.some((x) => x.miembroId === r.id && x.desde <= t.fecha && x.hasta >= t.fecha)) return "tampoco está ese día";
    if (r.schedule?.length) {
      const d = r.schedule.find((x) => x.day === DIAS[new Date(`${t.fecha}T12:00:00`).getDay()]);
      if (!d?.active) return "no atiende ese día";
      const h = aMinutos(t.hora);
      if (h < aMinutos(d.start) || h >= aMinutos(d.end)) return "fuera de su horario";
    }
    const c0 = aMinutos(t.hora);
    const c1 = c0 + (t.duracion ?? duracion);
    const n = nombreDe(r);
    if (turnos.some((x) => x.id !== t.id && x.estado !== "Cancelada" && x.fecha === t.fecha && x.odontologo === n && turnoSolapa(x, c0, c1, duracion)))
      return "ya tiene un turno a esa hora";
    return null;
  };
  // Quiénes pueden cubrir: profesionales activos; primero los de la misma especialidad
  const misEsp = new Set(m?.specialties ?? []);
  const candidatos = miembros
    .filter((x) => x.id !== a.miembroId && x.role === "odontologo" && x.status === "activo")
    .map((x) => ({ x, misma: (x.specialties ?? []).some((e) => misEsp.has(e)), libres: lista.filter((t) => !motivoNoPuede(x, t)).length }))
    .sort((p, q) => Number(q.misma) - Number(p.misma) || q.libres - p.libres);
  const [cubre, setCubre] = useState(candidatos[0]?.x.id ?? "");
  const reemplazo = candidatos.find((c) => c.x.id === cubre)?.x;
  const pendientes = lista.filter((t) => !t.reemplazoDe);
  const pasarTodos = () => {
    if (!reemplazo) return;
    const n = nombreDe(reemplazo);
    const pasan = pendientes.filter((t) => !motivoNoPuede(reemplazo, t)).map((t) => t.id);
    if (!pasan.length) return onToast(`${n} no puede tomar ninguno de esos turnos`);
    storeAgenda.poner({
      ...storeAgenda.leer(),
      turnos: storeAgenda.leer().turnos.map((x) => {
        if (!pasan.includes(x.id)) return x;
        // El aviso de «no va a estar» ya no sirve: hay que avisar que lo atiende otro
        const { avisoAusencia: _viejo, ...resto } = x;
        return { ...resto, odontologo: n, reemplazoDe: profesional };
      }),
    });
    const quedan = pendientes.length - pasan.length;
    onToast(`${pasan.length} turno${pasan.length === 1 ? "" : "s"} pasado${pasan.length === 1 ? "" : "s"} a ${n}${quedan ? `; ${quedan} no se pudo (ver abajo)` : ""}. Avisale a cada paciente.`);
  };
  const avisados = lista.filter((t) => t.avisoAusencia).length;
  if (lista.length === 0)
    return <p className="py-6 text-center text-sm text-muted-foreground">¡Listo! No quedan turnos en esas fechas.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {profesional} no está {a.desde === a.hasta ? `el ${formatearFecha(a.desde)}` : `del ${formatearFecha(a.desde)} al ${formatearFecha(a.hasta)}`}.
        Avisale a cada paciente y pasá el turno a otro día (o a otro profesional).
      </p>
      <div className="flex items-center gap-2 px-1">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/10">
          <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.round((avisados / lista.length) * 100)}%` }} />
        </span>
        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
          {avisados}/{lista.length} avisados
        </span>
      </div>
      {pendientes.length > 0 && (
        <div className="rounded-2xl border border-primary/15 bg-primary/[0.04] p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <UserCheck className="size-4 text-primary" /> ¿Quién cubre?
          </p>
          {candidatos.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">No hay otro profesional activo en el equipo para cubrir.</p>
          ) : (
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Seleccion value={cubre} onChange={(e) => setCubre(e.target.value)} className={INPUT}>
                {candidatos.map(({ x, misma, libres }) => (
                  <option key={x.id} value={x.id}>
                    {nombreDe(x)}
                    {misma ? " · misma especialidad" : ""} · puede {libres} de {lista.length}
                  </option>
                ))}
              </Seleccion>
              <button className={`${BTN_PRIMARIO} shrink-0`} onClick={pasarTodos} disabled={!reemplazo}>
                <UserCheck className="size-3.5" /> Pasarle los turnos
              </button>
            </div>
          )}
        </div>
      )}
      <ul className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
        {lista.map((t) => {
          const pidio = t.respuestaPaciente?.tipo === "cambiar";
          const noPuede = reemplazo && !t.reemplazoDe ? motivoNoPuede(reemplazo, t) : null;
          return (
            <li key={t.id} className="rounded-2xl border border-primary/10 bg-white p-3">
              <div className="flex items-start gap-3">
                <span className="grid w-12 shrink-0 place-items-center rounded-xl bg-primary/10 py-1 text-primary">
                  <span className="text-[10px] font-bold leading-none">{formatearFecha(t.fecha).slice(0, 5)}</span>
                  <span className="mt-0.5 text-xs font-bold tabular-nums leading-none">{t.hora}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.paciente}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {t.tratamiento}
                    {pidio ? " · pidió cambiarlo" : t.avisoAusencia ? ` · avisado el ${formatearFecha(t.avisoAusencia).slice(0, 5)}` : ""}
                  </p>
                  {t.reemplazoDe && (
                    <p className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                      <UserCheck className="size-3" /> Lo cubre {t.odontologo}
                    </p>
                  )}
                  {noPuede && reemplazo && (
                    <p className="mt-0.5 text-[10.5px] text-amber-700">
                      {nombreDe(reemplazo)} {noPuede}: pasalo a otro día
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    t.avisoAusencia ? "border border-primary/15 bg-white text-muted-foreground" : "bg-[#25D366] text-white hover:brightness-95"
                  }`}
                  onClick={() => {
                    if (!abrirAvisoAusenciaWhatsApp(t, clinica?.nombre ?? "la clínica", profesional, t.reemplazoDe ? t.odontologo : undefined)) {
                      onToast(`${t.paciente} no tiene teléfono cargado`);
                      return;
                    }
                    storeAgenda.poner({
                      ...storeAgenda.leer(),
                      turnos: storeAgenda.leer().turnos.map((x) => (x.id === t.id ? { ...x, avisoAusencia: hoyISO() } : x)),
                    });
                  }}
                >
                  <MessageCircle className="size-3.5" /> {t.avisoAusencia ? "Avisar de nuevo" : "Avisar"}
                </button>
                <button
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-primary/20 bg-white px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/[0.05]"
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
                  Pasarlo <ArrowRight className="size-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AusenciaForm({
  miembros,
  onSubmit,
  onCancel,
}: {
  miembros: TeamMember[];
  onSubmit: (a: Omit<Ausencia, "id">) => void;
  onCancel: () => void;
}) {
  const [miembroId, setMiembroId] = useState(miembros[0]?.id ?? "");
  const [tipo, setTipo] = useState<TipoAusencia>("Vacaciones");
  const [desde, setDesde] = useState(hoyISO());
  const [hasta, setHasta] = useState(hoyISO());
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (!miembroId) return setError("Elegí un integrante.");
        if (hasta < desde) return setError("La fecha de fin no puede ser anterior al inicio.");
        onSubmit({ miembroId, tipo, desde, hasta, nota: nota.trim() });
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Integrante">
          <Seleccion
            value={miembroId}
            onChange={(e) => setMiembroId(e.target.value)}
            className={INPUT}
          >
            {miembros.map((m) => (
              <option key={m.id} value={m.id}>
                {nombreDe(m)}
              </option>
            ))}
          </Seleccion>
        </Field>
        <Field label="Tipo">
          <Seleccion
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoAusencia)}
            className={INPUT}
          >
            {TIPOS_AUSENCIA.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Seleccion>
        </Field>
        <Field label="Desde">
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Hasta">
          <input
            type="date"
            value={hasta}
            min={desde}
            onChange={(e) => setHasta(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Nota">
        <input
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          className={INPUT}
          placeholder="Opcional"
        />
      </Field>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={BTN_SECUNDARIO} onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className={BTN_PRIMARIO}>
          <Check className="size-4" />
          Registrar
        </button>
      </div>
    </form>
  );
}

/* ───────────── Invitaciones ───────────── */

const ROLES: { value: TeamRole; label: string }[] = [
  { value: "odontologo", label: "Odontólogo/a" },
  { value: "asistente", label: "Asistente dental" },
  { value: "secretaria", label: "Secretaria" },
  { value: "administrador", label: "Administrador/a" },
];

/* ───────────── Puesta a punto de cada profesional ───────────── */
type PasoPuesta = { id: string; label: string; ok: boolean };
function pasosPuesta(m: TeamMember, entro: boolean | null): PasoPuesta[] {
  const pasos: PasoPuesta[] = [];
  if (entro !== null) pasos.push({ id: "entro", label: "Entró al sistema", ok: entro });
  pasos.push(
    { id: "horario", label: "Horario de atención", ok: (m.schedule ?? []).some((d) => d.active) },
    { id: "especialidad", label: "Especialidad", ok: (m.specialties ?? []).some(Boolean) },
    { id: "matricula", label: "Matrícula", ok: !!m.licenseNumber?.trim() },
    { id: "firma", label: "Firma", ok: !!m.firmaUrl },
    { id: "sello", label: "Sello", ok: !!m.selloUrl },
    { id: "ficha", label: "Foto y presentación", ok: !!m.avatarUrl && !!m.bioPublica?.trim() },
  );
  return pasos;
}

function PuestaAPunto({ onEditar, personas }: { onEditar?: ((m: TeamMember) => void) | undefined; personas: PersonaEquipo[] | null }) {
  const { miembros } = useEquipo();
  const profesionales = miembros.filter((m) => m.role === "odontologo" && m.status !== "inactivo");
  if (profesionales.length === 0) return null;
  // En una clínica real, «entró» = su usuario (mismo correo) ya ingresó alguna vez
  const entroDe = (m: TeamMember): boolean | null => {
    if (!personas) return null;
    const p = personas.find((x) => x.email.toLowerCase() === m.email.toLowerCase());
    return !!p && p.estado === "activa" && !!p.ultimoIngreso;
  };
  const filas = profesionales
    .map((m) => {
      const pasos = pasosPuesta(m, entroDe(m));
      const hechos = pasos.filter((p) => p.ok).length;
      return { m, pasos, hechos, pct: Math.round((hechos / pasos.length) * 100) };
    })
    .sort((a, b) => a.pct - b.pct);
  const listos = filas.filter((f) => f.pct === 100).length;
  return (
    <div className="space-y-2">
      <p className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        Puesta a punto de los profesionales{" "}
        <span className="rounded-full bg-primary/10 px-1.5 text-primary">
          {listos}/{filas.length} listos
        </span>
      </p>
      {filas.map(({ m, pasos, hechos, pct }) => (
        <div key={m.id} className="card-grad p-3.5">
          <div className="flex items-center gap-3">
            <Avatar m={m} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{nombreDe(m) || m.email}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/10">
                  <span
                    className={`block h-full rounded-full transition-all ${pct === 100 ? "bg-emerald-500" : "bg-gradient-to-r from-primary to-fuchsia-500"}`}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {hechos}/{pasos.length}
                </span>
              </div>
            </div>
            {pct < 100 && onEditar && (
              <button className={BTN_SECUNDARIO} onClick={() => onEditar(m)}>
                Completar
              </button>
            )}
            {pct === 100 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                <Check className="size-3.5" /> Listo
              </span>
            )}
          </div>
          {pct < 100 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {pasos.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    p.ok ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-800"
                  }`}
                >
                  {p.ok ? <Check className="size-3" /> : <X className="size-3" />}
                  {p.label}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
      <p className="px-1 text-[11px] text-muted-foreground">
        La firma y el sello van en sus recetas e historias clínicas; la foto y la presentación, en el portal del paciente.
      </p>
    </div>
  );
}

/** Quién todavía no entró: invitaciones del sistema (clínica real) */
function SinEntrar({ personas, slug, onToast }: { personas: PersonaEquipo[]; slug: string; onToast: (m: string) => void }) {
  const [enviando, setEnviando] = useState<string | null>(null);
  const faltan = personas.filter((p) => p.estado === "invitada" || (p.estado === "activa" && !p.ultimoIngreso && !p.soyYo));
  return (
    <div className="space-y-2">
      <p className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        Todavía no entraron <span className="rounded-full bg-primary/10 px-1.5 text-primary">{faltan.length}</span>
      </p>
      {faltan.length === 0 ? (
        <p className="card-grad p-5 text-center text-sm text-muted-foreground">Todo el equipo ya entró al sistema.</p>
      ) : (
        faltan.map((p) => (
          <div key={p.id} className="card-grad flex flex-wrap items-center gap-3 p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {(p.nombre || p.email).slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{p.nombre || p.email}</p>
              <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                <Mail className="size-3 shrink-0" />
                {p.email} · {p.rolNombre}
              </p>
            </div>
            {p.estado === "invitada" && (
              <button
                className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 disabled:opacity-60"
                disabled={enviando === p.id}
                onClick={() => {
                  setEnviando(p.id);
                  invitarPorWhatsApp(slug, p.id)
                    .then(() => onToast(`Se abrió WhatsApp con la invitación para ${p.nombre || p.email}`))
                    .catch((e: unknown) => onToast(e instanceof Error ? e.message : "No se pudo armar la invitación"))
                    .finally(() => setEnviando(null));
                }}
              >
                <MessageCircle className="size-3.5" /> WhatsApp
              </button>
            )}
            {p.estado === "invitada" && (
              <button
                className={BTN_SECUNDARIO}
                disabled={enviando === p.id}
                onClick={async () => {
                  setEnviando(p.id);
                  try {
                    await reenviarInvitacion(slug, p.id);
                    onToast(`Invitación reenviada a ${p.email}`);
                  } catch (e) {
                    onToast(e instanceof Error ? e.message : "No se pudo reenviar la invitación");
                  } finally {
                    setEnviando(null);
                  }
                }}
              >
                <RefreshCcw className={`size-3.5 ${enviando === p.id ? "animate-spin" : ""}`} />
                Reenviar
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export function InvitacionesEquipo({ onToast, onEditar }: { onToast: (m: string) => void; onEditar?: (m: TeamMember) => void }) {
  const { plan } = useCloudEsther();
  const { miembros, setMiembros, actualizarMiembro } = useEquipo();
  // Clínica real: las invitaciones de verdad (usuarios del sistema) las maneja el Administrador
  const real = useClinicaReal();
  const [personas, setPersonas] = useState<PersonaEquipo[] | null>(null);
  useEffect(() => {
    if (!real || real.rol !== "admin") return;
    verEquipo(real.slug)
      .then((e) => setPersonas(e.personas))
      .catch(() => setPersonas(null));
  }, [real?.slug, real?.rol]);
  const pendientes = miembros.filter((m) => m.status === "pendiente");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<TeamRole>("odontologo");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const esAdminReal = !real || real.rol === "admin";

  const invitar = async (e: FormEvent) => {
    e.preventDefault();
    const limpio = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return setError("Ingresá un correo válido.");
    if (miembros.some((m) => m.email.toLowerCase() === limpio && m.status !== "pendiente"))
      return setError("Ese correo ya es parte del equipo.");
    if (!real && !dentroDelLimite(plan, "usuarios", usuariosInternos(miembros)))
      return setError(MENSAJE_LIMITE.usuarios);
    const completo = capitalizarNombre(nombre.trim() || limpio.split("@")[0] || "");
    const [firstName = "", ...resto] = completo.split(" ");
    if (real) {
      // Clínica real: se crea su usuario de verdad (le llega el correo y se lo podés mandar por WhatsApp)
      if (completo.length < 2) return setError("Escribí el nombre y apellido.");
      setEnviando(true);
      try {
        const eq = await invitarAlEquipo(real.slug, {
          nombre: completo,
          email: limpio,
          rol: rol === "administrador" ? "admin" : rol,
        });
        setPersonas(eq.personas);
      } catch (err) {
        setEnviando(false);
        return setError(err instanceof Error ? err.message : "No se pudo invitar.");
      }
      setEnviando(false);
    }
    // Demo: la invitación LLEGA DE VERDAD por correo y la persona entra a esta clínica de prueba con su rol
    let llegaA = "";
    if (!real && demoMandaCorreos()) {
      if (completo.length < 2) return setError("Escribí el nombre y apellido.");
      setEnviando(true);
      try {
        llegaA = (
          await invitarAlEquipoDemo({
            nombre: completo,
            email: limpio,
            rol: rol === "administrador" ? "admin" : rol,
            clinicaId: clinicaActualId() ?? "",
          })
        ).llegaA;
      } catch (err) {
        setEnviando(false);
        return setError(err instanceof Error ? err.message : "No se pudo mandar la invitación.");
      }
      setEnviando(false);
    }
    // Su ficha en el equipo (horario, matrícula, firma…)
    if (!miembros.some((m) => m.email.toLowerCase() === limpio))
      setMiembros((prev) => [
        ...prev,
        {
          ...emptyMember(),
          firstName,
          lastName: resto.join(" "),
          email: limpio,
          role: rol,
          status: real ? "activo" : "pendiente",
          permissions: permsFor(rol),
        },
      ]);
    setNombre("");
    setEmail("");
    setError("");
    onToast(
      real
        ? `Listo: le mandamos el correo a ${limpio}. Si no le llega, mandale la invitación por WhatsApp desde «Todavía no entraron».`
        : llegaA
          ? `Listo: le mandamos el correo con su acceso${llegaA !== limpio ? ` (en esta prueba llega a ${llegaA})` : ` a ${limpio}`}.`
          : `Demo: en tu clínica le llega un correo a ${limpio} y también se la podés mandar por WhatsApp`,
    );
  };

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
      {esAdminReal ? (
      <form onSubmit={(e) => void invitar(e)} className="card-grad h-fit space-y-3 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <UserPlus className="size-4 text-primary" /> Invitar al equipo
        </p>
        <p className="text-xs text-muted-foreground">
          Le llega un correo para elegir su contraseña, y también se lo podés mandar por WhatsApp. Lo que ve cada
          uno se elige en Accesos.
        </p>
        <Field label="Nombre y apellido">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={INPUT}
            placeholder="Ej: Ketty Margarita"
          />
        </Field>
        <Field label="Correo *">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
            placeholder="nombre@clinica.com"
          />
        </Field>
        <Field label="Rol">
          <Seleccion
            value={rol}
            onChange={(e) => setRol(e.target.value as TeamRole)}
            className={INPUT}
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Seleccion>
        </Field>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <button type="submit" className={`${BTN_PRIMARIO} w-full`} disabled={enviando}>
          <Send className="size-3.5" />
          {enviando ? "Invitando…" : "Enviar invitación"}
        </button>
      </form>
      ) : (
        <p className="card-grad h-fit p-4 text-sm text-muted-foreground">Solo el Administrador puede invitar al equipo.</p>
      )}

      <div className="space-y-2">
        {!real && (<>
        <p className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          Invitaciones pendientes{" "}
          <span className="rounded-full bg-primary/10 px-1.5 text-primary">
            {pendientes.length}
          </span>
        </p>
        {pendientes.length === 0 ? (
          <p className="card-grad p-6 text-center text-sm text-muted-foreground">
            No hay invitaciones pendientes.
          </p>
        ) : (
          pendientes.map((m) => (
            <div key={m.id} className="card-grad flex flex-wrap items-center gap-3 p-3.5">
              <Avatar m={m} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{nombreDe(m) || m.email}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Mail className="size-3" />
                  {m.email} · {ROLES.find((r) => r.value === m.role)?.label}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  className={BTN_SECUNDARIO}
                  onClick={() => {
                    if (!demoMandaCorreos()) return onToast(`Demo: en tu clínica se le reenvía el correo a ${m.email}`);
                    invitarAlEquipoDemo({
                      nombre: capitalizarNombre(nombreDe(m) || m.email.split("@")[0] || m.email),
                      email: m.email.toLowerCase(),
                      rol: m.role === "administrador" ? "admin" : m.role,
                      clinicaId: clinicaActualId() ?? "",
                    })
                      .then((r) =>
                        onToast(`Listo: le reenviamos el correo${r.llegaA !== m.email.toLowerCase() ? ` (en esta prueba llega a ${r.llegaA})` : ""}.`),
                      )
                      .catch((err: unknown) => onToast(err instanceof Error ? err.message : "No se pudo reenviar."));
                  }}
                >
                  <RefreshCcw className="size-3.5" />
                  Reenviar
                </button>
                <button
                  className={BTN_SECUNDARIO}
                  onClick={() => {
                    actualizarMiembro(m.id, (x) => ({ ...x, status: "activo" }));
                    onToast(`${nombreDe(m) || m.email} ya forma parte del equipo`);
                  }}
                >
                  <Check className="size-3.5" />
                  Marcar aceptada
                </button>
                <button
                  className="grid size-8 place-items-center rounded-full border border-primary/12 bg-white text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Cancelar invitación"
                  onClick={() => {
                    setMiembros((prev) => prev.filter((x) => x.id !== m.id));
                    onToast("Invitación cancelada");
                  }}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
        </>)}
        {real && personas && <SinEntrar personas={personas} slug={real.slug} onToast={onToast} />}
        <PuestaAPunto onEditar={onEditar} personas={personas} />
      </div>
    </div>
  );
}

/* ───────────── Portal del equipo (monitoreo del dueño) ───────────── */

export function PortalEquipoMonitor({ onToast }: { onToast: (m: string) => void }) {
  const { miembros } = useEquipo();
  const { accesos, fichajes, eventos } = storeEquipoPortal.usar();
  const [verCodigo, setVerCodigo] = useState<string | null>(null);
  const hoy = hoyISO();
  const activos = miembros.filter((m) => m.status === "activo");
  const hace = (iso?: string) => {
    if (!iso) return "Nunca";
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (min < 60) return `hace ${Math.max(1, min)} min`;
    const h = Math.round(min / 60);
    return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
  };
  const minutos = (h: string) => {
    const [a = 0, b = 0] = h.split(":").map(Number);
    return a * 60 + b;
  };
  const ahora = new Date().toTimeString().slice(0, 5);

  return (
    <div className="space-y-3">
      <div className="card-grad flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-violet-500 text-white">
          <UserPlus className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Portal del equipo</p>
          <p className="text-xs text-muted-foreground">
            Cada integrante entra desde el celular o la PC en{" "}
            <b className="text-foreground">/equipo</b> con su correo y un código. Ve su agenda,
            fichas, avisos y ficha su horario.
          </p>
        </div>
        <button
          className={BTN_SECUNDARIO}
          onClick={() => {
            navigator.clipboard?.writeText(`${window.location.origin}/equipo`).catch(() => {});
            onToast("Enlace del portal del equipo copiado");
          }}
        >
          Copiar enlace
        </button>
        <a href="/equipo" target="_blank" rel="noreferrer" className={BTN_PRIMARIO}>
          Abrir portal
        </a>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card-grad overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-primary/[0.04] text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Integrante</th>
                  <th className="px-3 py-2.5 font-semibold">Hoy</th>
                  <th className="px-3 py-2.5 font-semibold">Último ingreso</th>
                  <th className="px-3 py-2.5 font-semibold">Código</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary/[0.07]">
                {activos.map((m) => {
                  const a = accesos[m.id];
                  const f = fichajes.filter((x) => x.miembroId === m.id && x.fecha === hoy);
                  const abierto = f.find((x) => !x.salida);
                  const trabajados = f.reduce(
                    (acc, x) => acc + minutos(x.salida ?? ahora) - minutos(x.entrada),
                    0,
                  );
                  const revocado = a?.estado === "Revocado";
                  return (
                    <tr key={m.id} className="hover:bg-primary/[0.025]">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar m={m} size="size-9" />
                          <div>
                            <p className="font-semibold">{nombreDe(m)}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {ROLES.find((r) => r.value === m.role)?.label}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {abierto ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                            <span className="size-2 animate-pulse rounded-full bg-emerald-500" />{" "}
                            Trabajando desde {abierto.entrada}
                          </span>
                        ) : f.length ? (
                          <span className="text-muted-foreground">
                            {f[0]?.entrada} – {f.at(-1)?.salida} · {Math.floor(trabajados / 60)} h{" "}
                            {trabajados % 60} min
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Sin fichar</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">
                        {hace(a?.ultimoIngreso)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs">
                        {revocado ? (
                          <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-sans text-[10.5px] font-semibold text-destructive">
                            Suspendido
                          </span>
                        ) : (
                          <button
                            className="hover:text-primary"
                            onClick={() => setVerCodigo(verCodigo === m.id ? null : m.id)}
                          >
                            {verCodigo === m.id
                              ? (a?.codigo ?? asegurarAcceso(m.id).codigo)
                              : "•••••• ver"}
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            className={BTN_SECUNDARIO}
                            onClick={() => {
                              const actual = a ?? asegurarAcceso(m.id);
                              setEquipoPortal("accesos", (prev) => ({
                                ...prev,
                                [m.id]: { ...actual, estado: revocado ? "Activo" : "Revocado" },
                              }));
                              onToast(
                                revocado
                                  ? `${nombreDe(m)} vuelve a tener acceso`
                                  : `Acceso de ${nombreDe(m)} suspendido`,
                              );
                            }}
                          >
                            {revocado ? "Reactivar" : "Suspender"}
                          </button>
                          {!revocado && m.phone && (
                            <a
                              href={`https://wa.me/${telefonoInternacional(m.phone)}?text=${encodeURIComponent(
                                `Hola ${m.firstName}: para entrar al Portal del equipo abrí ${typeof window !== "undefined" ? window.location.origin : ""}/equipo e ingresá con tu correo (${m.email}) y este código: ${(a ?? asegurarAcceso(m.id)).codigo}`,
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className={BTN_SECUNDARIO}
                              title="Mandarle su código por WhatsApp"
                            >
                              Mandar código
                            </a>
                          )}
                          <a
                            href={`/equipo?vista=${m.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className={BTN_SECUNDARIO}
                          >
                            Ver como
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card-grad h-fit p-4">
          <p className="text-sm font-semibold">Actividad del equipo</p>
          {eventos.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Cuando el equipo use el portal, acá vas a ver fichajes, evoluciones, cobros y turnos.
            </p>
          ) : (
            <ol className="mt-2 space-y-2 border-l-2 border-primary/15 pl-3">
              {eventos.slice(0, 12).map((e) => {
                const m = miembros.find((x) => x.id === e.miembroId);
                return (
                  <li key={e.id} className="text-xs">
                    <p>
                      <b>{m ? nombreDe(m) : "Integrante"}</b> · {e.accion}
                    </p>
                    <p className="text-muted-foreground">
                      {e.detalle} · {hace(e.fecha)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
