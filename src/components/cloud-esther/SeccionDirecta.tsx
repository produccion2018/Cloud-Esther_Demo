import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Contact,
  Mail,
  Phone,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppShell } from "@/components/cloud-esther/AppShell";
import { CloudEstherProvider } from "@/lib/cloud-esther/data";
import {
  SeccionPaciente,
  useRegistrosPacientes,
} from "@/components/cloud-esther/PacienteSecciones";
import type { Registros, SeccionRegistros } from "@/components/cloud-esther/PacienteSecciones";
import { OdontogramaGate } from "@/components/cloud-esther/OdontogramaGate";
import { PanelLaboratorios } from "@/components/cloud-esther/laboratorio/PanelLaboratorios";
import { PanelTratamientos } from "@/components/cloud-esther/tratamientos/PanelTratamientos";
import { usePacientes } from "@/lib/cloud-esther/pacientes";
import type { Paciente } from "@/lib/cloud-esther/pacientes";
import { DocPaciente } from "@/components/cloud-esther/EtiquetaPais";

/* Ubicación sugerida: src/components/cloud-esther/SeccionDirecta.tsx

   Página de acceso directo desde el sidebar: se busca al paciente por nombre / documento / teléfono
   y se abre directamente la sección elegida (historia, recetas, estudios, tratamientos, odontograma…).
   Usa exactamente los mismos componentes y datos que la carpeta del paciente. */

export type SeccionDirectaId = SeccionRegistros | "odontograma" | "odontograma-3d";

/* Head común de las rutas (título + tipografía Inter, igual que Pacientes). */
export const headSeccion = (titulo: string) => () => ({
  meta: [{ title: `${titulo} | Cloud Esther` }],
  links: [
    {
      rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
    },
  ],
});

/* ───────────── Estilos ───────────── */

const CARD =
  "rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.06)] p-5";

/* Ficha del paciente ya elegido: card compacta tipo "record header", más liviana, con acento
   de color en el borde superior en vez de un fondo degradado cargado. */
const FICHA_PACIENTE =
  "relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.06)] sm:p-6";

/* Fila de resultado dentro de la lista de búsqueda (list view, no card-botón suelta). */
const FILA_RESULTADO =
  "group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30";

const INPUT =
  "h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm shadow-[0_1px_2px_rgba(16,24,40,0.04)] outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

/* Botones estándar de la app (btn-ce / btn-ce-outline en styles.css). */
const BTN_PRIMARIO =
  "btn-ce focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20";

/* Botón secundario: outline suave, para acciones de menor jerarquía ("Cambiar paciente"). */
const BTN_SECUNDARIO =
  "btn-ce-outline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25";

const CIRCULO_ICONO = "grid shrink-0 place-items-center rounded-xl bg-primary/10 text-primary";

/* ───────────── Utilidades ───────────── */

function formatearDocumento(digitos: string) {
  return digitos ? Number(digitos).toLocaleString("es-AR") : "";
}

function etiquetaObraSocial(o: string) {
  return o.startsWith("No aplica") ? "Particular" : o;
}

function iniciales(p: Pick<Paciente, "nombre" | "apellido">) {
  return `${p.nombre.charAt(0)}${p.apellido.charAt(0)}`.toUpperCase();
}

function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const show = (msg: string) => {
    setMessage(msg);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setMessage(null), 2400);
  };
  return { message, show };
}

/* Avatar: círculo plano con anillo sutil en vez de degradado fuerte + sombra pesada. */
function Avatar({ paciente, className }: { paciente: Paciente; className: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 font-semibold text-primary ring-1 ring-primary/15 ${className}`}
    >
      {paciente.foto ? (
        <img
          src={paciente.foto}
          alt={`${paciente.nombre} ${paciente.apellido}`}
          className="size-full object-cover"
        />
      ) : (
        iniciales(paciente)
      )}
    </span>
  );
}

function BadgeEstado({ estado }: { estado: Paciente["estado"] }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
        estado === "Activo"
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15"
          : "bg-muted text-muted-foreground ring-1 ring-inset ring-border"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${estado === "Activo" ? "bg-emerald-500" : "bg-muted-foreground/50"}`}
      />
      {estado}
    </span>
  );
}

function BadgeObraSocial({ paciente }: { paciente: Paciente }) {
  return (
    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground/80">
      {etiquetaObraSocial(paciente.obraSocial)}
    </span>
  );
}

/* Resumen de registros del paciente para la lista de selección (sin cambiar datos). */
function ultimaConsulta(r: Registros) {
  const fechas = [
    ...r.notasClinicas.map((n) => ({ fecha: n.fecha, motivo: n.motivoConsulta || n.diagnostico })),
    ...r.historia.map((e) => ({ fecha: e.fecha, motivo: e.motivo })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return fechas[0];
}
function alertasMedicas(r: Registros) {
  return [...r.antecedentes.alergias.map((a) => `Alergia: ${a}`)];
}
function cantidadSeccion(r: Registros, seccion: SeccionDirectaId) {
  if (seccion === "historia") return r.notasClinicas.length + r.historia.length;
  const v = (r as Record<string, unknown>)[seccion];
  return Array.isArray(v) ? v.length : 0;
}
const fechaCorta = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

/* ───────────── Página ───────────── */

type Props = {
  seccion: SeccionDirectaId;
  titulo: string;
  descripcion: string;
  icon: LucideIcon;
};

function SeccionDirectaInner({ seccion, titulo, descripcion, icon: Icon }: Props) {
  // El Odontograma 3D usa la misma presentación que el Portal 3D premium (tarjetas también en PC).
  const tarjetas3D = seccion === "odontograma-3d";
  const { message, show } = useToast();
  const { pacientes, activoId, setActivoId } = usePacientes();
  const registros = useRegistrosPacientes();
  const [busqueda, setBusqueda] = useState("");
  // Sub-pestañas: Historia ↔ Fichas por especialidad; Odontograma 2D ↔ Periodontograma
  const SUBS: Partial<Record<SeccionDirectaId, { id: SeccionDirectaId; label: string }[]>> = {
    historia: [
      { id: "historia", label: "Historia clínica" },
      { id: "especialidades", label: "Fichas por especialidad" },
    ],
    odontograma: [
      { id: "odontograma", label: "Odontograma 2D" },
      { id: "periodontograma", label: "Periodontograma" },
    ],
    // Plus y Enterprise (3D): el mismo periodontograma, sin quitar nada del 2D de Start y Pro
    "odontograma-3d": [
      { id: "odontograma-3d", label: "Odontograma 3D" },
      { id: "periodontograma", label: "Periodontograma" },
    ],
  };
  const subs = SUBS[seccion];
  const [sub, setSub] = useState<SeccionDirectaId>(seccion);
  const [panelLab, setPanelLab] = useState(false);
  const vistaSeccion: SeccionDirectaId = subs?.some((x) => x.id === sub) ? sub : seccion;

  const activo = pacientes.find((p) => p.id === activoId) ?? null;

  const q = busqueda.trim().toLowerCase();
  const qDigitos = q.replace(/\D/g, "");
  const resultados = pacientes.filter(
    (p) =>
      !q ||
      `${p.nombre} ${p.apellido}`.toLowerCase().includes(q) ||
      `${p.apellido} ${p.nombre}`.toLowerCase().includes(q) ||
      (qDigitos.length > 0 &&
        (p.documento.includes(qDigitos) || p.telefono.replace(/\D/g, "").includes(qDigitos))),
  );

  const elegir = (p: Paciente) => {
    setActivoId(p.id);
    setBusqueda("");
  };

  const mes = new Date().toISOString().slice(0, 7);
  const conRegistros = pacientes.filter((p) => cantidadSeccion(registros.de(p.id), seccion) > 0);
  const consultasMes = pacientes.reduce(
    (a, p) =>
      a +
      registros.de(p.id).notasClinicas.filter((n) => n.fecha.startsWith(mes)).length +
      registros.de(p.id).historia.filter((e) => e.fecha.startsWith(mes)).length,
    0,
  );
  const conAlertas = pacientes.filter((p) => alertasMedicas(registros.de(p.id)).length > 0);
  const kpis: { l: string; v: number; s: string; i: LucideIcon }[] =
    seccion === "historia"
      ? [
          {
            l: "Pacientes",
            v: pacientes.length,
            s: `${pacientes.filter((p) => p.estado === "Activo").length} activos`,
            i: Users,
          },
          {
            l: "Con historia clínica",
            v: conRegistros.length,
            s: "con notas o evoluciones",
            i: ClipboardList,
          },
          { l: "Consultas del mes", v: consultasMes, s: "notas y evoluciones", i: CalendarClock },
          {
            l: "Alertas médicas",
            v: conAlertas.length,
            s: "pacientes con alergias",
            i: AlertTriangle,
          },
        ]
      : [
          {
            l: "Pacientes",
            v: pacientes.length,
            s: `${pacientes.filter((p) => p.estado === "Activo").length} activos`,
            i: Users,
          },
          {
            l: `Con ${titulo.toLowerCase()}`,
            v: conRegistros.length,
            s: "pacientes con registros",
            i: ClipboardList,
          },
          {
            l: "Registros",
            v: pacientes.reduce((a, p) => a + cantidadSeccion(registros.de(p.id), seccion), 0),
            s: "en total",
            i: CalendarClock,
          },
          {
            l: "Alertas médicas",
            v: conAlertas.length,
            s: "pacientes con alergias",
            i: AlertTriangle,
          },
        ];

  return (
    <AppShell>
      <div className="relative min-h-full bg-muted/20">
        <div
          className="relative mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 lg:px-8"
          style={{ fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif' }}
        >
          {/* Laboratorio y Tratamientos: por paciente o el panel de todos (órdenes / tratamientos y reportes) */}
          {(seccion === "laboratorio" || seccion === "tratamientos") && (
            <div className="mb-4 inline-flex gap-1 rounded-2xl border border-primary/10 bg-card/90 p-1 shadow-[inset_0_1px_3px_rgba(76,29,149,0.08),0_10px_26px_-22px_rgba(76,29,149,0.6)]" role="tablist">
              {(
                [
                  [false, "Por paciente"],
                  [true, seccion === "tratamientos" ? "Todos los tratamientos" : "Todos los laboratorios"],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={panelLab === v}
                  onClick={() => setPanelLab(v)}
                  className={`min-h-9 rounded-xl px-3.5 text-[13px] font-semibold transition ${
                    panelLab === v
                      ? "bg-gradient-to-r from-primary via-violet-500 to-fuchsia-500 text-white shadow-[0_10px_22px_-12px_rgba(124,58,237,0.95)]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          {seccion === "laboratorio" && panelLab ? (
            <PanelLaboratorios onToast={show} />
          ) : seccion === "tratamientos" && panelLab ? (
            <PanelTratamientos
              onAbrir={(pid) => {
                setActivoId(pid);
                setPanelLab(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          ) : !activo ? (
            /* Acceso a Historia clínica: solo se mejora esta pantalla; la lógica queda intacta. */
            <>
              <section className="relative overflow-hidden rounded-[30px] border border-primary/15 bg-gradient-to-br from-white via-white/96 to-primary/[0.045] shadow-[0_20px_55px_-38px_rgba(76,29,149,0.55)]">
                <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary/55 via-primary to-pink-400/60" />
                <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-primary/[0.055] blur-2xl" />
                <div className="relative p-5 md:p-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-primary/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                      <Icon className="size-3.5" />
                      Espacio clínico
                    </span>
                  </div>
                  <h1 className="mt-4 text-[32px] font-bold tracking-[-0.035em] md:text-[40px]">
                    {titulo}
                  </h1>
                  <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground md:text-sm">
                    {descripcion}
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {kpis.map((k, idx) => {
                      // Cada KPI con su color (como en Comunicación). La 4ª (alertas) va en rosa
                      // solo si hay alguna; si es 0, queda en un tono neutro y calmo.
                      const tonos = [
                        { icon: "from-primary to-fuchsia-500", val: "text-primary", orb: "from-primary/20 to-fuchsia-400/10" },
                        { icon: "from-sky-400 to-blue-600", val: "text-sky-600", orb: "from-sky-400/20 to-blue-500/10" },
                        { icon: "from-emerald-400 to-teal-600", val: "text-emerald-600", orb: "from-emerald-400/20 to-teal-500/10" },
                        { icon: "from-rose-400 to-pink-600", val: "text-rose-600", orb: "from-rose-400/20 to-pink-500/10" },
                      ];
                      const t =
                        idx === 3 && k.v === 0
                          ? { icon: "from-slate-300 to-slate-400", val: "text-foreground", orb: "from-primary/10 to-primary/[0.04]" }
                          : (tonos[idx] ?? tonos[0])!;
                      return (
                        <div
                          key={k.l}
                          className="group relative min-h-[100px] overflow-hidden rounded-[22px] border border-primary/15 bg-gradient-to-br from-white via-white to-primary/[0.04] p-4 shadow-[0_12px_28px_-20px_rgba(124,58,237,0.48)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-26px_rgba(124,58,237,0.6)]"
                        >
                          <div className={`pointer-events-none absolute -right-7 -top-9 size-[100px] rounded-full bg-gradient-to-br opacity-70 transition-transform duration-300 group-hover:scale-110 ${t.orb}`} />
                          <div className="relative flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground">
                                {k.l}
                              </p>
                              <p className={`mt-2 text-[27px] font-bold leading-none tracking-tight tabular-nums ${t.val}`}>
                                {k.v}
                              </p>
                              <p className="mt-2 text-[11px] text-muted-foreground">{k.s}</p>
                            </div>
                            <span className={`grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-[0_8px_16px_-8px_rgba(0,0,0,0.35)] ${t.icon}`}>
                              <k.i className="size-4" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="mt-5 overflow-hidden rounded-[28px] border border-primary/15 bg-white/95 shadow-[0_8px_30px_rgba(76,29,149,0.06)]">
                <div className="border-b border-primary/10 px-6 pb-5 pt-6 sm:px-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold tracking-tight text-foreground">
                        Seleccioná un paciente
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Buscá por nombre, documento o teléfono para entrar directamente a sus
                        registros.
                      </p>
                    </div>

                    {pacientes.length > 0 && (
                      <span className="rounded-full border border-primary/15 bg-primary/[0.04] px-3 py-1.5 text-[11px] font-semibold text-primary">
                        {q ? `${resultados.length} de ${pacientes.length}` : pacientes.length}{" "}
                        {pacientes.length === 1 ? "paciente" : "pacientes"}
                      </span>
                    )}
                  </div>

                  <div className="relative mt-5 max-w-[780px]">
                    <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-primary/60" />
                    <input
                      autoFocus
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && resultados.length > 0) elegir(resultados[0]!);
                      }}
                      placeholder="Buscar paciente por nombre, DNI o teléfono..."
                      className={`h-12 w-full rounded-2xl border border-primary/15 bg-white px-4 pl-11 text-sm text-foreground shadow-[0_2px_8px_rgba(76,29,149,0.06)] outline-none transition-all placeholder:text-muted-foreground/80 hover:border-primary/25 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 ${
                        busqueda ? "pr-10" : ""
                      }`}
                    />
                    {busqueda && (
                      <button
                        type="button"
                        onClick={() => setBusqueda("")}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {resultados.length === 0 ? (
                  <div className="mx-6 my-5 grid min-h-36 place-items-center rounded-2xl border border-dashed border-primary/15 bg-primary/[0.02] p-6 text-center sm:mx-7">
                    <div>
                      <Users className="mx-auto size-8 text-primary/35" />
                      <p className="mt-2 text-sm font-semibold text-foreground">
                        {pacientes.length === 0
                          ? "Todavía no hay pacientes"
                          : "No hay pacientes que coincidan"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Podés crear uno desde la sección Pacientes.
                      </p>
                      <Link to="/demo/pacientes" className={`${BTN_PRIMARIO} mt-4 inline-flex`}>
                        <UserPlus className="size-4" />
                        Ir a Pacientes
                      </Link>
                    </div>
                  </div>
                ) : (
                  <ul
                    data-movil="1col"
                    className={
                      tarjetas3D
                        ? "grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-2 sm:gap-3 sm:p-5 xl:grid-cols-3"
                        : "grid grid-cols-2 gap-2.5 p-3 sm:block sm:divide-y sm:divide-primary/10 sm:p-0"
                    }
                  >
                    {resultados.map((p) => {
                      const r = registros.de(p.id);
                      const ult = ultimaConsulta(r);
                      const alertas = alertasMedicas(r);
                      const n = cantidadSeccion(r, seccion);
                      const resumen =
                        seccion === "historia"
                          ? ult
                            ? `Última consulta ${fechaCorta(ult.fecha)}`
                            : "Sin consultas"
                          : n
                            ? `${n} ${n === 1 ? "registro" : "registros"}`
                            : "Sin registros";
                      return (
                        <li key={p.id} className="min-w-0">
                          {/* Celular (y siempre en el 3D): tarjeta como en el Portal 3D premium. */}
                          <button
                            type="button"
                            onClick={() => elegir(p)}
                            className={`group relative flex h-full w-full min-w-0 flex-col items-start gap-2 overflow-hidden rounded-2xl border border-primary/10 bg-card p-3 text-left shadow-[0_10px_26px_-22px_rgba(124,58,237,0.7)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md ${tarjetas3D ? "sm:flex-row sm:items-center sm:gap-3 sm:p-3.5" : "sm:hidden"}`}
                          >
                            <span
                              className={`flex w-full items-center gap-2.5 ${tarjetas3D ? "sm:w-auto" : ""}`}
                            >
                              <Avatar
                                paciente={p}
                                className="size-10 bg-gradient-to-br from-primary to-fuchsia-500 text-sm font-bold !text-white !ring-0 sm:size-11"
                              />
                              {alertas[0] && (
                                <span
                                  className="ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200"
                                  title={alertas[0]}
                                >
                                  <AlertTriangle className="size-3" />
                                </span>
                              )}
                            </span>
                            <span className="block w-full min-w-0 sm:flex-1">
                              <span className="block truncate text-sm font-bold text-foreground">
                                {p.nombre} {p.apellido}
                              </span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                <DocPaciente documento={p.documento} />
                              </span>
                              <span className="mt-1.5 flex flex-wrap items-center gap-1">
                                <BadgeEstado estado={p.estado} />
                              </span>
                              <span className="mt-1.5 flex items-center justify-between gap-1.5 text-[11px]">
                                <span className="truncate font-medium text-foreground/70">
                                  {etiquetaObraSocial(p.obraSocial)}
                                </span>
                                <ChevronRight className="size-3.5 shrink-0 text-primary" />
                              </span>
                              <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground">
                                {resumen}
                              </span>
                            </span>
                          </button>
                          {!tarjetas3D && (
                            <button
                              type="button"
                              onClick={() => elegir(p)}
                              className={`${FILA_RESULTADO} hidden gap-4 px-6 py-4 hover:bg-primary/[0.035] sm:flex sm:px-7`}
                            >
                              <Avatar paciente={p} className="size-11 text-sm" />

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="truncate text-sm font-bold text-foreground">
                                    {p.nombre} {p.apellido}
                                  </p>
                                  <BadgeEstado estado={p.estado} />
                                </div>

                                <p className="mt-1 truncate text-xs text-muted-foreground">
                                  <DocPaciente documento={p.documento} />
                                  {p.telefono ? `  ·  ${p.telefono}` : ""}
                                </p>
                              </div>

                              {alertas[0] && (
                                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 ring-1 ring-inset ring-rose-200 md:inline-flex">
                                  <AlertTriangle className="size-3" />
                                  {alertas[0]}
                                </span>
                              )}
                              <span className="hidden w-[200px] shrink-0 text-right text-xs md:block">
                                {seccion === "historia" ? (
                                  ult ? (
                                    <>
                                      <span className="block font-semibold text-foreground/85">
                                        Última consulta {fechaCorta(ult.fecha)}
                                      </span>
                                      <span className="block truncate text-muted-foreground">
                                        {ult.motivo || `${n} registros`}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      Sin consultas registradas
                                    </span>
                                  )
                                ) : (
                                  <span className="text-muted-foreground">{resumen}</span>
                                )}
                              </span>
                              <BadgeObraSocial paciente={p} />

                              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/[0.045] text-muted-foreground transition-all group-hover:bg-primary/10 group-hover:text-primary">
                                <ChevronRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                              </span>
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          ) : (
            <>
              {/* Ficha compacta del paciente elegido */}
              <div
                className={`${FICHA_PACIENTE} mt-5 !rounded-[28px] !border-primary/10 shadow-[0_16px_40px_-28px_rgba(124,58,237,0.7)]`}
              >
                <div
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-fuchsia-500 to-pink-400"
                  aria-hidden
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-gradient-to-br from-primary/15 to-fuchsia-500/10 blur-2xl"
                />

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <Avatar
                      paciente={activo}
                      className="size-14 !rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 text-lg font-bold !text-white shadow-lg !ring-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-lg font-bold leading-tight text-foreground">
                          {activo.nombre} {activo.apellido}
                        </p>
                        <BadgeEstado estado={activo.estado} />
                        <BadgeObraSocial paciente={activo} />
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Contact className="size-3.5" />
                          <DocPaciente documento={activo.documento} />
                        </span>
                        {activo.telefono && (
                          <span className="flex items-center gap-1.5">
                            <Phone className="size-3.5" />
                            {activo.telefono}
                          </span>
                        )}
                        {activo.email && (
                          <span className="flex min-w-0 items-center gap-1.5">
                            <Mail className="size-3.5 shrink-0" />
                            <span className="truncate">{activo.email}</span>
                          </span>
                        )}
                        {activo.afiliado && <span>Afiliado {activo.afiliado}</span>}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActivoId(null)}
                    className={BTN_SECUNDARIO}
                  >
                    <Users className="size-3.5" />
                    Cambiar paciente
                  </button>
                </div>
              </div>

              {/* Sección */}
              {subs && (
                <div className="mt-4 inline-flex gap-1 rounded-2xl border border-primary/10 bg-card/90 p-1 shadow-[inset_0_1px_3px_rgba(76,29,149,0.08),0_10px_26px_-22px_rgba(76,29,149,0.6)]" role="tablist">
                  {subs.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      role="tab"
                      aria-selected={vistaSeccion === x.id}
                      onClick={() => setSub(x.id)}
                      className={`min-h-9 rounded-xl px-3.5 text-[13px] font-semibold transition ${
                        vistaSeccion === x.id
                          ? "bg-gradient-to-r from-primary via-violet-500 to-fuchsia-500 text-white shadow-[0_10px_22px_-12px_rgba(124,58,237,0.95)]"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-4 rounded-3xl border border-primary/10 bg-card p-3 shadow-[0_12px_32px_-26px_rgba(124,58,237,0.55)] sm:p-5">
                {vistaSeccion === "odontograma" || vistaSeccion === "odontograma-3d" ? (
                  <OdontogramaGate
                    key={`${activo.id}-${seccion}`}
                    vista={seccion === "odontograma" ? "2d" : "3d"}
                    pacienteId={String(activo.id)}
                    pacienteNombre={`${activo.nombre} ${activo.apellido}`.trim()}
                    onToast={show}
                  />
                ) : (
                  <SeccionPaciente
                    key={`${activo.id}-${vistaSeccion}`}
                    seccion={vistaSeccion as SeccionRegistros}
                    datos={registros.de(activo.id)}
                    cambiar={(clave, fn) => registros.cambiar(activo.id, clave, fn)}
                    onToast={show}
                    contexto={{
                      paciente: `${activo.nombre} ${activo.apellido}`.trim(),
                      telefono: activo.telefono,
                      nacimiento: activo.fechaNacimiento,
                      cobertura: activo.obraSocial,
                      pacienteId: activo.id,
                      email: activo.email,
                    }}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {message && (
        <div className="fixed bottom-6 right-6 z-50 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg">
          {message}
        </div>
      )}
    </AppShell>
  );
}

export function PaginaSeccionPaciente(props: Props) {
  return (
    <CloudEstherProvider>
      <SeccionDirectaInner {...props} />
    </CloudEstherProvider>
  );
}
