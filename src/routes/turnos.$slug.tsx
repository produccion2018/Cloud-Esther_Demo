import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CalendarPlus,
  Check,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { CloudEstherProvider, useCloudEstherOpcional } from "@/lib/cloud-esther/data";
import { setTurnosStore, storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useClinicSettings } from "@/lib/cloud-esther/settings-store";
import {
  configReserva,
  infoReservaServidor,
  libresLocales,
  libresServidor,
  useNivelReserva,
  reservarServidor,
  visibleEnReserva,
  type DatosReserva,
  type InfoReserva,
  type Libre,
  type ResultadoReserva,
} from "@/lib/cloud-esther/reservas-online";
import { telefonoInternacional } from "@/lib/clinica/whatsapp";
import { IconoWhatsApp } from "@/components/cloud-esther/IconoWhatsApp";
import { capitalizarNombre } from "@/lib/utils";

/* Ubicación: src/routes/turnos.$slug.tsx
   PÁGINA PÚBLICA DE TURNOS de cada clínica: /turnos/<clínica>. El paciente elige tratamiento,
   profesional, día y hora libre, y el turno cae en la Agenda. Sin iniciar sesión.
   /turnos/demo usa los datos del demo de este navegador. */

export const Route = createFileRoute("/turnos/$slug")({
  head: () => ({ meta: [{ title: "Sacá tu turno online" }] }),
  component: () => (
    <CloudEstherProvider>
      <PaginaTurnos />
    </CloudEstherProvider>
  ),
});

/** Voseo en Argentina, Uruguay y Paraguay; "tú" en el resto de los países */
const tx = (pais: string) => {
  const vos = ["AR", "UY", "PY"].includes((pais || "").toUpperCase());
  return (v: string, t: string) => (vos ? v : t);
};

const DIA_CORTO = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaDe = (f: string) => new Date(`${f}T12:00:00`);
function fechaLarga(f: string) {
  const t = fechaDe(f).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const iniciales = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/* ── Datos: servidor (clínica real) o navegador (demo) ── */
type Fuente = {
  info: InfoReserva | null;
  error: string;
  cargando: boolean;
  libres: (profesionalId?: string, sede?: string) => Promise<Libre[]>;
  reservar: (d: DatosReserva) => Promise<ResultadoReserva>;
};

function useFuenteDemo(activo: boolean): Fuente {
  const agenda = storeAgenda.usar();
  const { miembros, ausencias } = useEquipo();
  const { clinica } = useSesion();
  const ctx = useCloudEstherOpcional();
  const ajustes = useClinicSettings(ctx?.clinic ?? "demo");
  const c = configReserva(agenda.ajustes?.reservaOnline);
  const { nivel } = useNivelReserva(ctx?.plan);
  const visibles = miembros.filter(visibleEnReserva);
  const info: InfoReserva | null = activo
    ? {
        clinica: ajustes.datosClinica.nombre || clinica?.nombre || "Clínica Dental Esther",
        pais: ajustes.datosClinica.pais || "AR",
        direccion: ajustes.datosClinica.direccion,
        telefono: ajustes.datosClinica.telefono,
        email: ajustes.datosClinica.email,
        logo: ajustes.marca?.logo ?? "",
        color: ajustes.marca?.color || "#7c3aed",
        plan: nivel,
        reservaOnline: nivel !== "start" && c.activa && visibles.length > 0,
        bienvenida: c.bienvenida,
        tratamientos: c.tratamientos,
        duracion: agenda.ajustes?.duracionMin ?? agenda.ajustes?.intervaloMin ?? 30,
        diasAdelante: c.diasAdelante,
        confirmaSolo: (nivel === "plus" || nivel === "grupo") && c.confirmarSolo,
        sedes: nivel === "grupo" && ajustes.sucursales.length > 1 ? ajustes.sucursales : [],
        profesionales: visibles.map((m) => ({
          id: m.id,
          nombre: `${m.firstName} ${m.lastName}`.trim(),
          especialidades: m.specialties ?? [],
          foto: c.mostrarEquipo ? (m.avatarUrl ?? "") : "",
          bio: c.mostrarEquipo ? (m.bioPublica ?? "") : "",
          sedes: (m.sedes ?? []).filter((x) => ajustes.sucursales.includes(x)),
        })),
      }
    : null;
  return {
    info,
    error: "",
    cargando: false,
    libres: async (profesionalId, sede) =>
      libresLocales({ agenda: storeAgenda.leer(), miembros, ausencias, ...(profesionalId ? { profesionalId } : {}), ...(sede ? { sede } : {}) }),
    reservar: async (d) => {
      const libres = libresLocales({
        agenda: storeAgenda.leer(),
        miembros,
        ausencias,
        ...(d.profesionalId ? { profesionalId: d.profesionalId } : {}),
        ...(d.sede ? { sede: d.sede } : {}),
      });
      const l = libres.find((x) => x.fecha === d.fecha && x.hora === d.hora);
      if (!l) throw new Error("Ese horario se acaba de ocupar. Elegí otro, por favor.");
      const prof = info!.profesionales.find((p) => p.id === l.profesionalId)!;
      const estado = info!.confirmaSolo ? "Confirmada" : "Pendiente";
      // Sin sede elegida: la primera sede donde atiende ese profesional
      const sede = d.sede || prof.sedes?.[0] || ajustes.sucursales[0] || info!.clinica;
      setTurnosStore((prev) => [
        ...prev,
        {
          id: Math.max(0, ...prev.map((t) => t.id)) + 1,
          fecha: l.fecha,
          hora: l.hora,
          paciente: capitalizarNombre(d.nombre.trim()),
          tratamiento: d.tratamiento,
          odontologo: prof.nombre,
          sucursal: sede,
          gabinete: "",
          estado,
          notas: `Reservó por la página de turnos · WhatsApp ${d.telefono}${d.email ? ` · ${d.email}` : ""}`,
          duracion: info!.duracion,
          reservaOnline: { telefono: d.telefono, ...(d.email ? { email: d.email } : {}), fecha: new Date().toISOString() },
        },
      ]);
      return { ok: true, estado, profesional: prof.nombre, sede };
    },
  };
}

function useFuenteServidor(slug: string, activo: boolean): Fuente {
  const [info, setInfo] = useState<InfoReserva | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(activo);
  useEffect(() => {
    if (!activo) return;
    infoReservaServidor(slug)
      .then((i) => setInfo(i))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Esta página no está disponible."))
      .finally(() => setCargando(false));
  }, [slug, activo]);
  return {
    info,
    error,
    cargando,
    libres: (profesionalId, sede) => libresServidor(slug, profesionalId, sede),
    reservar: (d) => reservarServidor(slug, d),
  };
}

/* ── Piezas visuales ── */
function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[28px] border border-white/70 bg-white/85 p-5 shadow-[0_30px_70px_-45px_rgba(30,16,70,0.55)] backdrop-blur-xl sm:p-7 ${className}`}>
      {children}
    </div>
  );
}

function Avatar({ nombre, foto, grande = false }: { nombre: string; foto?: string; grande?: boolean }) {
  const t = grande ? "size-14" : "size-11";
  return foto ? (
    <img src={foto} alt="" className={`${t} shrink-0 rounded-2xl object-cover ring-2 ring-white shadow`} />
  ) : (
    <span className={`${t} grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--marca)] to-fuchsia-500 text-sm font-bold text-white shadow`}>
      {iniciales(nombre) || <UserRound className="size-5" />}
    </span>
  );
}

const PASOS = ["Motivo", "Profesional", "Cuándo", "Tus datos"];

function PaginaTurnos() {
  const { slug } = Route.useParams();
  const esDemo = slug === "demo";
  const demo = useFuenteDemo(esDemo);
  const servidor = useFuenteServidor(slug, !esDemo);
  const f = esDemo ? demo : servidor;
  const [montado, setMontado] = useState(false);
  // ?modo=web: la página va ADENTRO de la web que la clínica ya tiene (sin fondo propio)
  const [enWeb, setEnWeb] = useState(false);
  useEffect(() => {
    setMontado(true);
    setEnWeb(new URLSearchParams(window.location.search).get("modo") === "web");
  }, []);
  // Dentro de otra web: avisa su alto para que el recuadro se acomode solo
  useEffect(() => {
    if (!enWeb) return;
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    if (window.parent === window) return;
    const avisar = () => window.parent.postMessage({ cloudEstherAlto: Math.ceil(document.documentElement.scrollHeight) }, "*");
    const ro = new ResizeObserver(avisar);
    ro.observe(document.body);
    avisar();
    return () => ro.disconnect();
  }, [enWeb]);
  const info = f.info;

  useEffect(() => {
    if (info?.clinica) document.title = `Turnos online · ${info.clinica}`;
  }, [info?.clinica]);

  const estilo = { "--marca": info?.color ?? "#7c3aed" } as CSSProperties;

  // Dentro de otra web: solo la reserva, sin fondo ni portada
  if (enWeb)
    return (
      <div style={estilo} className="relative bg-transparent text-[#1c1530]">
        <main className="relative mx-auto w-full max-w-3xl px-1 pb-4 pt-1">
          {!montado || f.cargando ? (
            <div className="h-80 animate-pulse rounded-[28px] bg-white/70" />
          ) : !info ? (
            <Tarjeta className="text-center">
              <p className="text-lg font-bold">Página no disponible</p>
              <p className="mt-2 text-sm text-[#6b6385]">{f.error || "Escribile directamente a la clínica."}</p>
            </Tarjeta>
          ) : info.reservaOnline ? (
            <Reserva info={info} fuente={f} />
          ) : (
            <SinReserva info={info} />
          )}
        </main>
      </div>
    );

  return (
    <div style={estilo} className="relative min-h-screen overflow-hidden bg-[#f7f5ff] text-[#1c1530]">
      {!montado || f.cargando ? (
        <div className="mx-auto max-w-6xl space-y-4 px-4 pt-6">
          <div className="h-72 animate-pulse rounded-[32px] bg-white/70" />
          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <div className="h-96 animate-pulse rounded-[28px] bg-white/70" />
            <div className="h-64 animate-pulse rounded-[28px] bg-white/70" />
          </div>
        </div>
      ) : !info ? (
        <main className="mx-auto max-w-xl px-4 pt-16">
          <Tarjeta className="text-center">
            <p className="text-lg font-bold">Página no disponible</p>
            <p className="mt-2 text-sm text-[#6b6385]">{f.error || "Esta página de turnos no está disponible. Escribile directamente a la clínica."}</p>
          </Tarjeta>
        </main>
      ) : (
        <>
          <Portada info={info} fuente={f} />
          <main className="relative mx-auto mt-5 w-full max-w-6xl px-4 pb-16">
            <div className="pointer-events-none absolute inset-0 -z-0">
              <div className="absolute -left-40 top-20 size-[460px] rounded-full bg-[var(--marca)] opacity-[0.10] blur-3xl" />
              <div className="absolute -right-40 top-[40%] size-[420px] rounded-full bg-fuchsia-400 opacity-[0.10] blur-3xl" />
            </div>
            <div className="relative grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div id="reservar" className="min-w-0 scroll-mt-6">
                {info.reservaOnline ? <Reserva info={info} fuente={f} /> : <SinReserva info={info} />}
              </div>
              <InfoLateral info={info} />
            </div>
            {info.sedes.length > 1 && <Sedes info={info} />}
            {info.profesionales.length > 0 && <Equipo info={info} />}
            <PieClinica info={info} />
          </main>
        </>
      )}
    </div>
  );
}

function botonWhatsApp(info: InfoReserva, texto: string) {
  const n = info.telefono ? telefonoInternacional(info.telefono, info.pais) : "";
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : "";
}

/* ── Portada: la identidad de la clínica, con el próximo turno libre ── */
function Portada({ info, fuente }: { info: InfoReserva; fuente: Fuente }) {
  const t = tx(info.pais);
  const [proximo, setProximo] = useState<Libre | null | undefined>(undefined);
  useEffect(() => {
    if (!info.reservaOnline) return setProximo(null);
    let vivo = true;
    fuente
      .libres()
      .then((l) => vivo && setProximo(l[0] ?? null))
      .catch(() => vivo && setProximo(null));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.reservaOnline]);
  const wa = botonWhatsApp(info, `Hola ${info.clinica}, quisiera pedir un turno.`);
  const profProximo = proximo ? info.profesionales.find((p) => p.id === proximo.profesionalId) : undefined;
  const ir = () => document.getElementById("reservar")?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <header className="relative px-3 pt-3 sm:px-4 sm:pt-4">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[#1b1033] text-white shadow-[0_40px_90px_-40px_rgba(30,16,70,0.9)]">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-32 size-[480px] rounded-full bg-[var(--marca)] opacity-70 blur-3xl" />
          <div className="absolute -right-24 top-10 size-[380px] rounded-full bg-fuchsia-500 opacity-40 blur-3xl" />
          <div className="absolute bottom-[-160px] left-1/3 size-[360px] rounded-full bg-sky-400 opacity-20 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.10)_1px,transparent_0)] [background-size:22px_22px] opacity-40" />
        </div>
        <div className="relative grid gap-8 px-6 py-8 sm:px-10 sm:py-12 lg:grid-cols-[1fr_360px] lg:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              {info.logo ? (
                <img src={info.logo} alt="" className="size-14 shrink-0 rounded-2xl bg-white object-contain p-1.5 shadow-lg sm:size-16" />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 text-lg font-bold backdrop-blur sm:size-16 sm:text-xl">
                  {iniciales(info.clinica)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] backdrop-blur">
                <CalendarCheck2 className="size-3.5" /> Turnos online
              </span>
            </div>
            <h1 className="mt-5 text-[34px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">{info.clinica}</h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/80 sm:text-base">
              {info.bienvenida ||
                t(
                  "Sacá tu turno en un minuto, sin llamar. Elegís el motivo, el profesional y el horario que te queda cómodo.",
                  "Reserva tu turno en un minuto, sin llamar. Eliges el motivo, el profesional y el horario que te queda cómodo.",
                )}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-[12px]">
              {[
                info.reservaOnline ? t("Reservás las 24 h", "Reserva las 24 h") : null,
                "Confirmación por WhatsApp",
                info.sedes.length > 1 ? `${info.sedes.length} sedes` : null,
                info.profesionales.length ? `${info.profesionales.length} profesional${info.profesionales.length === 1 ? "" : "es"}` : null,
              ]
                .filter(Boolean)
                .map((x) => (
                  <span key={x} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-medium ring-1 ring-white/15">
                    <Check className="size-3.5 text-emerald-300" /> {x}
                  </span>
                ))}
            </div>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={ir} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#1b1033] shadow-lg transition hover:-translate-y-0.5">
                <CalendarPlus className="size-4" /> {info.reservaOnline ? t("Sacar turno", "Reservar turno") : t("Pedir turno", "Pedir turno")}
              </button>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 text-[15px] font-semibold backdrop-blur transition hover:bg-white/20">
                  <IconoWhatsApp /> WhatsApp
                </a>
              )}
            </div>
          </div>
          {info.reservaOnline && (
            <div className="rounded-[26px] border border-white/20 bg-white/10 p-5 backdrop-blur-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">Próximo turno libre</p>
              {proximo === undefined ? (
                <div className="mt-3 space-y-2">
                  <div className="h-6 w-2/3 animate-pulse rounded-lg bg-white/15" />
                  <div className="h-4 w-1/2 animate-pulse rounded-lg bg-white/10" />
                </div>
              ) : proximo ? (
                <>
                  <p className="mt-2 text-2xl font-bold leading-tight tracking-tight">{fechaLarga(proximo.fecha)}</p>
                  <p className="text-lg font-semibold text-white/90">{proximo.hora} h</p>
                  {profProximo && (
                    <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/10 p-2.5">
                      <Avatar nombre={profProximo.nombre} foto={profProximo.foto} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{profProximo.nombre}</p>
                        {profProximo.especialidades.length > 0 && <p className="truncate text-xs text-white/70">{profProximo.especialidades.join(" · ")}</p>}
                      </div>
                    </div>
                  )}
                  <button type="button" onClick={ir} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[var(--marca)] to-fuchsia-500 text-sm font-semibold shadow-lg">
                    {t("Lo quiero", "Lo quiero")} <ArrowRight className="size-4" />
                  </button>
                </>
              ) : (
                <p className="mt-2 text-sm text-white/80">{t("Elegí el día que te quede mejor abajo.", "Elige el día que te quede mejor abajo.")}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* ── Columna de información: cómo llegar, contacto y cómo funciona ── */
function InfoLateral({ info }: { info: InfoReserva }) {
  const t = tx(info.pais);
  const wa = botonWhatsApp(info, `Hola ${info.clinica}, tengo una consulta.`);
  const pasos = info.reservaOnline
    ? [t("Elegís el motivo", "Eliges el motivo"), t("Elegís profesional, día y hora", "Eliges profesional, día y hora"), info.confirmaSolo ? "Queda confirmado al instante" : "La clínica te confirma por WhatsApp"]
    : [t("Nos escribís por WhatsApp", "Nos escribes por WhatsApp"), "Te ofrecemos horarios", "Te confirmamos el turno"];
  return (
    <aside className="space-y-4 lg:sticky lg:top-4">
      {(info.direccion || info.telefono || info.email || wa) && (
        <Tarjeta className="!p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a83a3]">Contacto</p>
          <div className="mt-3 space-y-2">
            {info.direccion && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.direccion)}`} target="_blank" rel="noreferrer" className="flex items-start gap-3 rounded-2xl p-2 transition hover:bg-[var(--marca)]/[0.05]">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--marca)]/10 text-[var(--marca)]"><MapPin className="size-4" /></span>
                <span className="min-w-0 text-sm"><span className="block font-semibold">{info.direccion}</span><span className="text-xs text-[var(--marca)]">Cómo llegar</span></span>
              </a>
            )}
            {info.telefono && (
              <a href={`tel:${info.telefono.replace(/[^\d+]/g, "")}`} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-[var(--marca)]/[0.05]">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--marca)]/10 text-[var(--marca)]"><Phone className="size-4" /></span>
                <span className="text-sm font-semibold">{info.telefono}</span>
              </a>
            )}
            {info.email && (
              <a href={`mailto:${info.email}`} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-[var(--marca)]/[0.05]">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--marca)]/10 text-[var(--marca)]"><Mail className="size-4" /></span>
                <span className="min-w-0 truncate text-sm font-semibold">{info.email}</span>
              </a>
            )}
          </div>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="btn-wa mt-3 w-full justify-center">
              <IconoWhatsApp /> {t("Escribinos", "Escríbenos")}
            </a>
          )}
        </Tarjeta>
      )}
      <Tarjeta className="!p-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8a83a3]">Cómo funciona</p>
        <ol className="mt-3 space-y-3">
          {pasos.map((x, i) => (
            <li key={x} className="flex items-center gap-3 text-sm">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--marca)] to-fuchsia-500 text-xs font-bold text-white shadow">{i + 1}</span>
              <span className="font-medium">{x}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-[var(--marca)]/[0.05] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#6b6385]">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--marca)]" /> Tus datos solo los ve la clínica y se usan para tu turno.
        </p>
      </Tarjeta>
    </aside>
  );
}

function Sedes({ info }: { info: InfoReserva }) {
  return (
    <section className="relative mt-10">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--marca)]">Dónde atendemos</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight">Nuestras sedes</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {info.sedes.map((s) => (
          <div key={s} className="flex items-center gap-3 rounded-3xl border border-white/70 bg-white/85 p-4 shadow-[0_20px_45px_-38px_rgba(30,16,70,0.6)] backdrop-blur">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--marca)] to-fuchsia-500 text-white shadow"><MapPin className="size-5" /></span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{s}</p>
              <p className="text-xs text-[#6b6385]">{info.profesionales.filter((p) => !p.sedes?.length || p.sedes.includes(s)).length} profesionales</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SinReserva({ info }: { info: InfoReserva }) {
  const t = tx(info.pais);
  const wa = botonWhatsApp(info, `Hola ${info.clinica}, quisiera pedir un turno.`);
  // Sin teléfono ni reservas: nunca un "no cargó su teléfono"; algo lindo y que invite a volver
  if (!wa && !info.telefono) {
    return (
      <Tarjeta className="overflow-hidden text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-[var(--marca)] to-fuchsia-500 text-white shadow-lg">
          <CalendarCheck2 className="size-8" />
        </span>
        <h2 className="mt-4 text-xl font-bold">{t("Muy pronto vas a poder sacar turno acá", "Muy pronto podrás reservar tu turno aquí")}</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6b6385]">
          {t(
            "Estamos preparando nuestra agenda online para que reserves en un minuto, sin llamar.",
            "Estamos preparando nuestra agenda online para que reserves en un minuto, sin llamar.",
          )}
        </p>
        <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2 text-[11px] text-[#6b6385]">
          {["Elegís el día", "Elegís el horario", "Te confirmamos"].map((x, i) => (
            <div key={x} className="rounded-2xl bg-[var(--marca)]/[0.06] px-2 py-3">
              <p className="text-base font-bold text-[var(--marca)]">{i + 1}</p>
              <p className="mt-0.5 font-medium">{t(x, x.replace("Elegís", "Eliges"))}</p>
            </div>
          ))}
        </div>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta className="text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
        <IconoWhatsApp className="size-7" />
      </span>
      <h2 className="mt-3 text-xl font-bold">{t("Pedí", "Pide")} tu turno por WhatsApp</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6b6385]">{t("Escribinos", "Escríbenos")} y te damos el primer horario que te quede cómodo.</p>
      <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className="btn-wa !h-12 !px-6 !text-base">
            <IconoWhatsApp /> Escribir por WhatsApp
          </a>
        )}
        {info.telefono && (
          <a href={`tel:${info.telefono.replace(/[^\d+]/g, "")}`} className="inline-flex h-12 items-center gap-2 rounded-full border border-[#e6e1f5] bg-white px-6 text-sm font-semibold">
            <Phone className="size-4" /> Llamar
          </a>
        )}
      </div>
    </Tarjeta>
  );
}

function Equipo({ info }: { info: InfoReserva }) {
  return (
    <section className="relative mt-10">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--marca)]">Quiénes te atienden</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight">Nuestro equipo</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {info.profesionales.map((p) => (
          <div key={p.id} className="group relative overflow-hidden rounded-3xl border border-white/70 bg-white/85 p-5 shadow-[0_24px_50px_-40px_rgba(30,16,70,0.7)] backdrop-blur transition hover:-translate-y-0.5">
            <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-r from-[var(--marca)]/15 via-fuchsia-400/10 to-transparent" />
            <div className="relative flex items-center gap-3">
              <Avatar nombre={p.nombre} foto={p.foto} grande />
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.nombre}</p>
                {p.especialidades.length > 0 && <p className="truncate text-xs font-medium text-[var(--marca)]">{p.especialidades.join(" · ")}</p>}
              </div>
            </div>
            {p.bio && <p className="relative mt-3 line-clamp-4 text-[13px] leading-relaxed text-[#6b6385]">{p.bio}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function PieClinica({ info }: { info: InfoReserva }) {
  return (
    <footer className="relative mt-12 flex flex-col items-center gap-2 border-t border-[#e6e1f5] pt-6 text-center">
      <p className="font-semibold">{info.clinica}</p>
      {info.direccion && <p className="text-xs text-[#6b6385]">{info.direccion}</p>}
      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#8a83a3]">
        <ShieldCheck className="size-3.5" /> Tus datos solo los ve la clínica · Turnos con Cloud Esther
      </p>
    </footer>
  );
}

function descargarIcs(info: InfoReserva, fecha: string, hora: string, tratamiento: string, profesional: string) {
  const [y, m, d] = fecha.split("-");
  const [hh, mm] = hora.split(":");
  const ini = `${y}${m}${d}T${hh}${mm}00`;
  const finMin = Number(hh) * 60 + Number(mm) + (info.duracion || 30);
  const fin = `${y}${m}${d}T${String(Math.floor(finMin / 60)).padStart(2, "0")}${String(finMin % 60).padStart(2, "0")}00`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cloud Esther//Turnos//ES",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@cloudesther`,
    `DTSTART:${ini}`,
    `DTEND:${fin}`,
    `SUMMARY:${tratamiento} · ${info.clinica}`,
    `DESCRIPTION:Con ${profesional}`,
    info.direccion ? `LOCATION:${info.direccion.replace(/[,;]/g, " ")}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "mi-turno.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Reserva({ info, fuente }: { info: InfoReserva; fuente: Fuente }) {
  const t = tx(info.pais);
  const [paso, setPaso] = useState(0);
  const [tratamiento, setTratamiento] = useState("");
  const [sede, setSede] = useState(info.sedes[0] ?? "");
  const [profesionalId, setProfesionalId] = useState<string | null>(null);
  const [libres, setLibres] = useState<Libre[] | null>(null);
  const [errorLibres, setErrorLibres] = useState("");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [web, setWeb] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<(ResultadoReserva & { fecha: string; hora: string }) | null>(null);
  // ?motivo=Control (desde «Te toca control» del portal): arranca con ese motivo elegido
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("motivo");
    const t = m && info.tratamientos.find((x) => x.toLowerCase() === m.toLowerCase());
    if (t) {
      setTratamiento(t);
      setPaso(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargarLibres = (pid: string | null) => {
    setLibres(null);
    setErrorLibres("");
    fuente
      .libres(pid ?? undefined, info.sedes.length > 1 && sede ? sede : undefined)
      .then((l) => {
        setLibres(l);
        const primero = l[0]?.fecha ?? "";
        setFecha((f) => (f && l.some((x) => x.fecha === f) ? f : primero));
        setHora("");
      })
      .catch((e: unknown) => setErrorLibres(e instanceof Error ? e.message : "No pudimos traer los horarios."));
  };

  const dias = useMemo(() => {
    const porDia = new Map<string, number>();
    for (const l of libres ?? []) porDia.set(l.fecha, (porDia.get(l.fecha) ?? 0) + 1);
    return [...porDia.entries()].map(([f, n]) => ({ f, n }));
  }, [libres]);
  const horasDelDia = (libres ?? []).filter((l) => l.fecha === fecha);
  const franjas = [
    { t: "Mañana", h: horasDelDia.filter((l) => l.hora < "12:00") },
    { t: "Tarde", h: horasDelDia.filter((l) => l.hora >= "12:00" && l.hora < "19:00") },
    { t: "Noche", h: horasDelDia.filter((l) => l.hora >= "19:00") },
  ].filter((x) => x.h.length);
  const elegido = horasDelDia.find((l) => l.hora === hora);
  const prof = info.profesionales.find((p) => p.id === (elegido?.profesionalId ?? profesionalId));
  // Con varias sedes, solo los profesionales que atienden en la sede elegida
  const profesionalesDeLaSede =
    info.sedes.length > 1 && sede ? info.profesionales.filter((p) => !p.sedes?.length || p.sedes.includes(sede)) : info.profesionales;

  const ir = (n: number) => {
    setError("");
    setPaso(n);
    if (n === 2 && libres === null) cargarLibres(profesionalId);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reservar = async () => {
    if (enviando || !elegido) return;
    if (nombre.trim().split(/\s+/).length < 2) return setError(t("Escribí tu nombre y apellido.", "Escribe tu nombre y apellido."));
    if (telefono.replace(/\D/g, "").length < 8) return setError(t("Escribí un WhatsApp válido, con característica.", "Escribe un WhatsApp válido, con el código de área."));
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return setError(t("Revisá el correo o dejalo vacío.", "Revisa el correo o déjalo vacío."));
    setEnviando(true);
    setError("");
    try {
      const r = await fuente.reservar({
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        tratamiento,
        ...(profesionalId ? { profesionalId } : {}),
        ...(sede ? { sede } : {}),
        fecha: elegido.fecha,
        hora: elegido.hora,
        ...(web ? { web } : {}),
      });
      setHecho({ ...r, fecha: elegido.fecha, hora: elegido.hora });
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      const m = e instanceof Error ? e.message : "No pudimos guardar tu turno. Probá de nuevo.";
      setError(m);
      if (/ocup/i.test(m)) {
        cargarLibres(profesionalId);
        setPaso(2);
      }
    } finally {
      setEnviando(false);
    }
  };

  if (hecho) {
    const confirmado = hecho.estado === "Confirmada";
    const wa = botonWhatsApp(info, `Hola, soy ${nombre.trim()}. Reservé un turno online para el ${fechaLarga(hecho.fecha)} a las ${hecho.hora} (${tratamiento}).`);
    return (
      <Tarjeta className="text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-lg shadow-emerald-500/30">
          <Check className="size-8" strokeWidth={3} />
        </span>
        <h2 className="mt-4 text-2xl font-bold tracking-tight">{confirmado ? "¡Tu turno está confirmado!" : "¡Listo! Pedimos tu turno"}</h2>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6b6385]">
          {confirmado ? t("Te esperamos. Si no podés venir, avisanos con tiempo.", "Te esperamos. Si no puedes venir, avísanos con tiempo.") : "La clínica lo confirma y te escribe por WhatsApp."}
        </p>
        <div className="mx-auto mt-5 max-w-sm space-y-2 rounded-3xl bg-[var(--marca)]/[0.06] p-4 text-left text-sm">
          <p className="flex items-center gap-2 font-semibold"><CalendarCheck2 className="size-4 text-[var(--marca)]" /> {fechaLarga(hecho.fecha)} · {hecho.hora} h</p>
          <p className="flex items-center gap-2"><Stethoscope className="size-4 text-[var(--marca)]" /> {tratamiento}</p>
          <p className="flex items-center gap-2"><UserRound className="size-4 text-[var(--marca)]" /> {hecho.profesional}</p>
          {(info.sedes.length > 1 || info.direccion) && (
            <p className="flex items-center gap-2"><MapPin className="size-4 text-[var(--marca)]" /> {info.sedes.length > 1 ? hecho.sede : info.direccion}</p>
          )}
        </div>
        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={() => descargarIcs(info, hecho.fecha, hecho.hora, tratamiento, hecho.profesional)} className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--marca)] px-5 text-sm font-semibold text-white shadow-lg shadow-[var(--marca)]/30">
            <CalendarPlus className="size-4" /> Agregar a mi calendario
          </button>
          {hecho.enlace && (
            <a href={hecho.enlace} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#e6e1f5] bg-white px-5 text-sm font-semibold">
              Cambiar o cancelar
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="btn-wa !h-11">
              <IconoWhatsApp /> Escribir a la clínica
            </a>
          )}
        </div>
        {hecho.enlace && <p className="mt-3 text-[11px] text-[#8a83a3]">{t("Guardá esta página: con «Cambiar o cancelar» manejás tu turno cuando quieras.", "Guarda esta página: con «Cambiar o cancelar» manejas tu turno cuando quieras.")}</p>}
      </Tarjeta>
    );
  }

  return (
    <Tarjeta>
      {/* Progreso */}
      <div className="flex items-center gap-1.5" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}>
        {PASOS.map((p, i) => (
          <div key={p} className="min-w-0 flex-1">
            <div className={`h-1.5 rounded-full transition-all duration-500 ${i <= paso ? "bg-gradient-to-r from-[var(--marca)] to-fuchsia-500" : "bg-[#ece8f7]"}`} />
            <p className={`mt-1.5 truncate text-[10px] font-semibold uppercase tracking-[0.04em] ${i === paso ? "text-[var(--marca)]" : "text-[#a39dba]"}`}>{p}</p>
          </div>
        ))}
      </div>

      {paso === 0 && (
        <section className="mt-6">
          <h2 className="text-xl font-bold tracking-tight">{t("¿Qué necesitás?", "¿Qué necesitas?")}</h2>
          <p className="text-sm text-[#6b6385]">{t("Elegí", "Elige")} el motivo de tu turno.</p>
          {info.sedes.length > 1 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a83a3]">Sede</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {info.sedes.map((s) => (
                  <button key={s} type="button" onClick={() => { setSede(s); setProfesionalId(null); setLibres(null); }} aria-pressed={sede === s} className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${sede === s ? "border-[var(--marca)] bg-[var(--marca)] text-white shadow-md" : "border-[#e6e1f5] bg-white hover:border-[var(--marca)]/50"}`}>
                    <MapPin className="size-3.5" /> {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {info.tratamientos.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTratamiento(t);
                  ir(1);
                }}
                className={`group flex items-center gap-3 rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg ${tratamiento === t ? "border-[var(--marca)] bg-[var(--marca)]/[0.06]" : "border-[#ece8f7] bg-white"}`}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--marca)]/10 text-[var(--marca)]">
                  <Stethoscope className="size-5" />
                </span>
                <span className="min-w-0 flex-1 font-semibold">{t}</span>
                <ArrowRight className="size-4 text-[#b5aecb] transition group-hover:translate-x-0.5 group-hover:text-[var(--marca)]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {paso === 1 && (
        <section className="mt-6">
          <h2 className="text-xl font-bold tracking-tight">{t("¿Con quién te querés atender?", "¿Con quién te quieres atender?")}</h2>
          <p className="text-sm text-[#6b6385]">{tratamiento}</p>
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setProfesionalId(null);
                setLibres(null);
                setPaso(2);
                cargarLibres(null);
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-[var(--marca)]/30 bg-gradient-to-r from-[var(--marca)]/[0.08] to-fuchsia-500/[0.06] p-4 text-left transition hover:shadow-lg"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--marca)] to-fuchsia-500 text-white shadow">
                <Clock className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">El primer turno disponible</span>
                <span className="block text-xs text-[#6b6385]">Con cualquier profesional del equipo</span>
              </span>
              <ArrowRight className="size-4 text-[var(--marca)]" />
            </button>
            {profesionalesDeLaSede.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setProfesionalId(p.id);
                  setLibres(null);
                  setPaso(2);
                  cargarLibres(p.id);
                }}
                className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${profesionalId === p.id ? "border-[var(--marca)] bg-[var(--marca)]/[0.06]" : "border-[#ece8f7] bg-white"}`}
              >
                <Avatar nombre={p.nombre} foto={p.foto} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{p.nombre}</span>
                  {p.especialidades.length > 0 && <span className="block truncate text-xs text-[var(--marca)]">{p.especialidades.join(" · ")}</span>}
                </span>
                <ArrowRight className="size-4 text-[#b5aecb]" />
              </button>
            ))}
          </div>
          <Atras onClick={() => ir(0)} />
        </section>
      )}

      {paso === 2 && (
        <section className="mt-6">
          <h2 className="text-xl font-bold tracking-tight">{t("Elegí", "Elige")} día y hora</h2>
          <p className="text-sm text-[#6b6385]">
            {tratamiento} · {profesionalId ? info.profesionales.find((p) => p.id === profesionalId)?.nombre : "Cualquier profesional"}
          </p>
          {error && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {errorLibres ? (
            <p className="mt-4 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{errorLibres}</p>
          ) : libres === null ? (
            <div className="mt-5 flex items-center justify-center gap-2 py-10 text-sm text-[#8a83a3]">
              <Loader2 className="size-4 animate-spin" /> Buscando horarios libres…
            </div>
          ) : dias.length === 0 ? (
            <div className="mt-5 rounded-2xl bg-[#f6f3ff] p-5 text-center">
              <p className="font-semibold">No hay horarios libres en los próximos {info.diasAdelante} días</p>
              <p className="mt-1 text-sm text-[#6b6385]">{t("Probá con otro profesional o escribinos y te buscamos un lugar.", "Prueba con otro profesional o escríbenos y te buscamos un lugar.")}</p>
              {botonWhatsApp(info, "Hola, quisiera un turno y no encontré horarios en la página.") && (
                <a href={botonWhatsApp(info, "Hola, quisiera un turno y no encontré horarios en la página.")} target="_blank" rel="noreferrer" className="btn-wa mt-4">
                  <IconoWhatsApp /> Escribir por WhatsApp
                </a>
              )}
            </div>
          ) : (
            <>
              <div className="-mx-5 mt-4 overflow-x-auto px-5 pb-2 sm:-mx-7 sm:px-7" role="listbox" aria-label="Días con horarios libres">
                <div className="flex gap-2">
                  {dias.map(({ f, n }) => {
                    const d = fechaDe(f);
                    const on = f === fecha;
                    return (
                      <button
                        key={f}
                        type="button"
                        role="option"
                        aria-selected={on}
                        onClick={() => {
                          setFecha(f);
                          setHora("");
                        }}
                        className={`flex w-[68px] shrink-0 flex-col items-center rounded-2xl border py-2.5 transition ${on ? "border-transparent bg-gradient-to-b from-[var(--marca)] to-fuchsia-500 text-white shadow-lg shadow-[var(--marca)]/30" : "border-[#ece8f7] bg-white hover:border-[var(--marca)]/40"}`}
                      >
                        <span className={`text-[11px] font-semibold uppercase ${on ? "text-white/80" : "text-[#8a83a3]"}`}>{DIA_CORTO[d.getDay()]}</span>
                        <span className="text-xl font-bold leading-tight">{d.getDate()}</span>
                        <span className={`text-[10px] ${on ? "text-white/80" : "text-[#8a83a3]"}`}>{MES_CORTO[d.getMonth()]}</span>
                        <span className={`mt-1 h-1 w-6 rounded-full ${on ? "bg-white/70" : n > 4 ? "bg-emerald-400" : "bg-amber-400"}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold">{fecha && fechaLarga(fecha)}</p>
              <div className="mt-2 space-y-3">
                {franjas.map((fr) => (
                  <div key={fr.t}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a83a3]">{fr.t}</p>
                    <div className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {fr.h.map((l) => (
                        <button
                          key={l.hora}
                          type="button"
                          onClick={() => setHora(l.hora)}
                          aria-pressed={hora === l.hora}
                          className={`h-11 rounded-xl border text-sm font-semibold transition ${hora === l.hora ? "border-[var(--marca)] bg-[var(--marca)] text-white shadow-md" : "border-[#ece8f7] bg-white hover:border-[var(--marca)]/50 hover:text-[var(--marca)]"}`}
                        >
                          {l.hora}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" disabled={!elegido} onClick={() => ir(3)} className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[var(--marca)] to-fuchsia-500 text-sm font-semibold text-white shadow-lg shadow-[var(--marca)]/30 transition disabled:opacity-40">
                Continuar <ArrowRight className="size-4" />
              </button>
            </>
          )}
          <Atras onClick={() => ir(1)} />
        </section>
      )}

      {paso === 3 && elegido && (
        <section className="mt-6">
          <h2 className="text-xl font-bold tracking-tight">Tus datos</h2>
          <div className="mt-3 rounded-2xl bg-[var(--marca)]/[0.06] p-4 text-sm">
            <p className="font-semibold">{fechaLarga(elegido.fecha)} · {elegido.hora} h</p>
            <p className="text-[#6b6385]">{tratamiento}{prof ? ` · ${prof.nombre}` : ""}{sede && info.sedes.length > 1 ? ` · ${sede}` : ""}</p>
          </div>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void reservar();
            }}
          >
            <Campo etiqueta="Nombre y apellido">
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={80} className={INPUT} />
            </Campo>
            <Campo etiqueta="WhatsApp">
              <input value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" inputMode="tel" maxLength={30} placeholder={t("Con característica", "Con código de área")} className={INPUT} />
            </Campo>
            <Campo etiqueta="Correo (opcional)">
              <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={120} className={INPUT} />
            </Campo>
            <input value={web} onChange={(e) => setWeb(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" name="web" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
            {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={enviando} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[var(--marca)] to-fuchsia-500 text-sm font-semibold text-white shadow-lg shadow-[var(--marca)]/30 transition disabled:opacity-60">
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <CalendarCheck2 className="size-4" />}
              {enviando ? "Reservando…" : info.confirmaSolo ? "Confirmar mi turno" : "Pedir mi turno"}
            </button>
            <p className="text-center text-[11px] text-[#8a83a3]">
              {info.confirmaSolo ? "Tu turno queda confirmado al instante." : "La clínica confirma tu turno y te avisa por WhatsApp."}
            </p>
          </form>
          <Atras onClick={() => ir(2)} />
        </section>
      )}
    </Tarjeta>
  );
}

const INPUT =
  "h-12 w-full rounded-2xl border border-[#e6e1f5] bg-white px-4 text-[15px] outline-none transition placeholder:text-[#b5aecb] focus:border-[var(--marca)] focus:ring-4 focus:ring-[var(--marca)]/15";

function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a83a3]">{etiqueta}</span>
      {children}
    </label>
  );
}

function Atras({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#8a83a3] hover:text-[var(--marca)]">
      <ArrowLeft className="size-4" /> Volver
    </button>
  );
}
