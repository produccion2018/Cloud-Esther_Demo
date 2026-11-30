import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CircleCheckBig,
  FileSignature,
  Headset,
  Loader2,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PublicLayout } from "@/components/site/PublicLayout";
import { TelefonoPais } from "@/components/site/TelefonoPais";
import { additionalModules, plans } from "@/lib/site-data";
import { formatearPrecioModulo, usePreciosModulos } from "@/lib/cloud-esther/precios-modulos";
import { Seleccion } from "@/components/ui/seleccion";

/** Los módulos del formulario de la web y su id en la app (donde el Dueño pone el precio) */
const ID_EN_APP: Record<string, string> = {
  "esther-ia": "ia",
  comunicacion: "comunicaciones",
  "recursos-humanos": "rrhh",
  "analitica-avanzada": "bi",
  "estudios-diagnostico": "estudios",
  "automatizaciones-n8n": "automatizaciones",
};
import {
  enviarSolicitudContratacion,
  type SolicitudContratacion,
  type SolicitudGuardada,
} from "@/lib/contratacion";
import { datosDelDemoParaContratar, usePaisesVenta, type DatosContratarDemo } from "@/lib/cloud-esther/demo-servidor";
import { textoLimites, useConfigPlanes } from "@/lib/cloud-esther/planes-config";
import type { PlanId } from "@/lib/cloud-esther/data";
import { PAGO_EN_LINEA } from "@/lib/pago-en-linea";

/* La ruta se mantiene en /demostracion para no romper enlaces existentes, pero la página es
   la de contratación: el demo se prueba desde «Probar demo» (/registro). */
export const Route = createFileRoute("/demostracion")({
  validateSearch: (search: Record<string, unknown>): { plan?: string; ciclo?: "mensual" | "anual" } => {
    const plan = search["plan"];
    const ciclo = search["ciclo"];
    return {
      ...(typeof plan === "string" ? { plan } : {}),
      ...(ciclo === "mensual" || ciclo === "anual" ? { ciclo } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Contratar servicio | Cloud Esther" },
      {
        name: "description",
        content:
          "Contratá Cloud Esther para tu clínica: elegí el plan, sumá módulos y un asesor te acompaña en la activación.",
      },
      { property: "og:title", content: "Contratá Cloud Esther para tu clínica" },
      {
        property: "og:description",
        content: "Elegí tu plan, sumá módulos y activá tu clínica con acompañamiento.",
      },
    ],
  }),
  component: Contratacion,
});

const PASOS = [
  {
    icon: FileSignature,
    titulo: "Elegís el plan",
    texto: "Y los módulos adicionales que necesites.",
  },
  {
    icon: Headset,
    titulo: "Te contacta un asesor",
    texto: "Confirmamos la propuesta y el contrato.",
  },
  {
    icon: Rocket,
    titulo: "Activamos tu clínica",
    texto: "Con la migración de tus datos incluida.",
  },
];
const SELECT =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none";

/** Planes del sitio → planes de la app */
const ID_APP: Record<string, PlanId> = { esencial: "inicial", profesional: "profesional", avanzado: "avanzada", enterprise: "grupo" };

function Contratacion() {
  const configPlanes = useConfigPlanes();
  // Países donde hoy se vende (los marca el Dueño en el panel › Países)
  const paisesVenta = usePaisesVenta();
  const { plan: planInicial, ciclo: cicloInicial } = Route.useSearch();
  const [plan, setPlan] = useState(
    plans.some((p) => p.id === planInicial)
      ? (planInicial as string)
      : (plans.find((p) => p.featured)?.id ?? plans[0]?.id ?? ""),
  );
  const [modulos, setModulos] = useState<string[]>([]);
  const preciosModulos = usePreciosModulos();
  const precioDeModulo = (id: string) => formatearPrecioModulo(preciosModulos[ID_EN_APP[id] ?? id] ?? null);
  const [periodo, setPeriodo] = useState<SolicitudContratacion["periodo"]>(
    cicloInicial === "anual" ? "Anual" : "Mensual",
  );
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<SolicitudGuardada | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paisElegido, setPaisElegido] = useState("");
  const navigate = useNavigate();
  const elegido = plans.find((p) => p.id === plan);
  // Viene del demo: el formulario ya aparece completo con lo que cargó (no lo vuelve a escribir)
  const formRef = useRef<HTMLFormElement>(null);
  const [delDemo, setDelDemo] = useState<DatosContratarDemo | null>(null);
  const [traerDemo, setTraerDemo] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    void datosDelDemoParaContratar().then((d) => {
      if (!vivo || !d) return;
      setDelDemo(d);
      const form = formRef.current;
      const poner = (nombre: string, valor: string) => {
        const el = form?.elements.namedItem(nombre);
        if (el instanceof HTMLInputElement && !el.value && valor) el.value = valor;
      };
      poner("clinica", d.clinica);
      poner("contacto", d.nombre);
      poner("email", d.email);
      if (d.pais) setPaisElegido((p) => p || d.pais);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const toggle = (m: string) =>
    setModulos((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    if (delDemo && traerDemo === null) {
      setError("Contanos si querés llevar a tu clínica lo que cargaste en el demo.");
      return;
    }
    setError(null);
    setEnviando(true);
    const r = await enviarSolicitudContratacion({
      plan,
      planNombre: elegido?.name ?? plan,
      modulos,
      periodo,
      clinica: v("clinica"),
      pais: v("pais"),
      ciudad: v("ciudad"),
      sucursales: v("sucursales"),
      profesionales: v("profesionales"),
      contacto: v("contacto"),
      email: v("email"),
      telefono: v("telefono"),
      comentarios: v("comentarios"),
      web: v("web"),
      traerDemo: !!delDemo && traerDemo === true && v("email").toLowerCase() === delDemo.email.toLowerCase(),
    });
    setEnviando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    // Con pago en línea: directo al resumen (plan, impuestos y total) para confirmar y pagar
    if (r.solicitud.pagoToken && PAGO_EN_LINEA) {
      void navigate({ to: "/pagar", hash: `t=${r.solicitud.pagoToken}` });
      return;
    }
    setListo(r.solicitud);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <PublicLayout>
      <section className="relative overflow-hidden bg-soft">
        <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 h-96" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[0.85fr_1.15fr] lg:px-8 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:sticky lg:top-28 lg:self-start"
          >
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-lavender px-3.5 py-1.5 text-xs font-semibold text-lavender-foreground">
              Contratación
            </span>
            <h1 className="mt-5 text-3xl font-bold text-balance lg:text-4xl">
              Contratá Cloud Esther para tu clínica.
            </h1>
            <p className="mt-4 text-muted-foreground">
              Elegí el plan que corresponde a tu operación. Un asesor confirma la propuesta con vos
              y activamos tu clínica. ¿Todavía querés explorar?{" "}
              <Link to="/registro" className="font-semibold text-primary hover:underline">
                Probá el demo
              </Link>
              .
            </p>
            <ol className="mt-8 space-y-3">
              {PASOS.map((p, i) => (
                <motion.li
                  key={p.titulo}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + i * 0.1, duration: 0.45 }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5"
                >
                  <span className="bg-lavender flex size-9 shrink-0 items-center justify-center rounded-xl">
                    <p.icon className="size-4 text-primary" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">
                      {i + 1}. {p.titulo}
                    </span>
                    <span className="block text-xs text-muted-foreground">{p.texto}</span>
                  </span>
                </motion.li>
              ))}
            </ol>
            <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              Los precios y condiciones se confirman en la propuesta. No se realiza ningún cobro al
              enviar esta solicitud.
            </p>
          </motion.div>

          <AnimatePresence mode="wait">
            {!listo ? (
              <motion.form
                ref={formRef}
                key="form"
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5 }}
                onSubmit={(e) => void enviar(e)}
                className="card-premium relative space-y-7 p-6 lg:p-8"
              >
                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">1. Plan</legend>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {plans.map((p) => {
                      const activo = plan === p.id;
                      return (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => setPlan(p.id)}
                          aria-pressed={activo}
                          className={`relative rounded-2xl border p-4 text-left transition-all ${
                            activo
                              ? "border-primary bg-lavender shadow-soft"
                              : "border-border bg-card hover:border-primary/40"
                          }`}
                        >
                          {activo && (
                            <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                              <Check className="size-3" />
                            </span>
                          )}
                          <span className="block text-base font-bold">{p.name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {p.tagline}
                          </span>
                          <span className="mt-2 block text-[11px] font-medium text-primary">
                            {(() => {
                              // Límites reales: los que fija el Dueño en Planes y precios
                              const t = textoLimites(configPlanes[ID_APP[p.id] ?? "inicial"]);
                              return `${t.sucursales} · ${t.usuarios}`;
                            })()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-muted-foreground">Facturación:</span>
                    {(["Mensual", "Anual"] as const).map((x) => (
                      <button
                        type="button"
                        key={x}
                        onClick={() => setPeriodo(x)}
                        aria-pressed={periodo === x}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          periodo === x
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground hover:border-primary/40"
                        }`}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">
                    2. Módulos adicionales{" "}
                    <span className="font-normal text-muted-foreground">(opcional)</span>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {additionalModules.map((m) => {
                      const active = modulos.includes(m.name);
                      return (
                        <button
                          type="button"
                          key={m.id}
                          title={m.description}
                          onClick={() => toggle(m.name)}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                            active
                              ? "border-primary bg-lavender text-lavender-foreground shadow-soft"
                              : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          }`}
                        >
                          {active && <Check className="size-3.5 text-primary" />}
                          {m.name}
                          {precioDeModulo(m.id) && (
                            <span className="font-semibold text-primary">· {precioDeModulo(m.id)}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Precios por mes, sin impuestos. Con el plan anual se cobran por año: precio mensual × 12 con el
                    mismo descuento anual del plan. Los módulos se suman a tu suscripción cuando tu clínica ya está
                    activa (desde <b>Mi plan</b>), así que hoy solo pagás el plan; te contactamos para confirmarlos.
                  </p>
                </fieldset>

                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold">3. Tu clínica y contacto</legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="clinica">Nombre de la clínica</Label>
                      <Input
                        id="clinica"
                        name="clinica"
                        required
                        placeholder="Clínica Dental Sonrisas"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pais">País</Label>
                      <Seleccion
                        id="pais"
                        name="pais"
                        required
                        className={SELECT}
                        value={paisElegido}
                        onChange={(e) => setPaisElegido(e.target.value)}
                      >
                        <option value="" disabled>
                          Elegí tu país
                        </option>
                        {paisesVenta.map((p) => (
                          <option key={p.codigo} value={p.codigo}>
                            {p.nombre}
                          </option>
                        ))}
                      </Seleccion>
                      <p className="text-[11px] text-muted-foreground">
                        Tenés que estar en este país: lo verificamos por tu conexión.
                      </p>
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="ciudad">
                        Ciudad <span className="font-normal text-muted-foreground">(opcional)</span>
                      </Label>
                      <Input id="ciudad" name="ciudad" maxLength={80} placeholder="Buenos Aires" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sucursales">Sucursales</Label>
                      <Seleccion id="sucursales" name="sucursales" className={SELECT}>
                        {["1", "2", "3–4", "5–6", "7–15", "Más de 15"].map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </Seleccion>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profesionales">Profesionales</Label>
                      <Seleccion id="profesionales" name="profesionales" className={SELECT}>
                        {["1–5", "6–15", "16–40", "41–100", "Más de 100"].map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </Seleccion>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contacto">Nombre de contacto</Label>
                      <Input
                        id="contacto"
                        name="contacto"
                        required
                        placeholder="Dra. Mireya Becerra"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Correo electrónico</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        required
                        placeholder="paula@clinica.com"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="telefono">Teléfono / WhatsApp</Label>
                      <TelefonoPais pais={paisElegido} inicial={delDemo?.telefono} />
                    </div>
                    {/* Campo trampa para robots: las personas no lo ven */}
                    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                      <label htmlFor="web">No completar</label>
                      <input id="web" name="web" tabIndex={-1} autoComplete="off" />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="comentarios">Comentarios</Label>
                      <Textarea
                        id="comentarios"
                        name="comentarios"
                        rows={3}
                        maxLength={1000}
                        placeholder="¿Usás otro sistema hoy? ¿Necesitás migrar historias clínicas?"
                      />
                    </div>
                  </div>
                </fieldset>

                {delDemo && (
                  <fieldset className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] to-fuchsia-500/[0.05] p-4">
                    <legend className="sr-only">Datos del demo</legend>
                    <p className="text-sm font-semibold text-foreground">¿Querés llevar a tu clínica lo que cargaste en el demo?</p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      Pacientes, turnos, equipo y configuración. Para llevarlo, usá el mismo correo del demo ({delDemo.email}).
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {[
                        { v: true, t: "Sí, llevarlo", d: "Arrancás con todo lo que ya hiciste." },
                        { v: false, t: "No, empezar de cero", d: "Tu clínica arranca en blanco." },
                      ].map((o) => (
                        <label
                          key={String(o.v)}
                          className={`flex cursor-pointer gap-2.5 rounded-xl bg-card p-3 ring-1 transition-all ${
                            traerDemo === o.v ? "ring-2 ring-primary" : "ring-primary/15 hover:ring-primary/30"
                          }`}
                        >
                          <input
                            type="radio"
                            name="traer-demo"
                            checked={traerDemo === o.v}
                            onChange={() => {
                              setTraerDemo(o.v);
                              setError(null);
                            }}
                            className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                          />
                          <span className="text-sm">
                            <span className="block font-semibold text-foreground">{o.t}</span>
                            <span className="block text-[12px] text-muted-foreground">{o.d}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}

                {error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="hero"
                  size="xl"
                  className="w-full"
                  disabled={enviando}
                >
                  {enviando ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Enviando solicitud…
                    </>
                  ) : (
                    <>
                      Solicitar contratación del plan {elegido?.name}{" "}
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </motion.form>
            ) : (
              <motion.div
                key="ok"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45 }}
                className="card-premium flex flex-col items-center justify-center p-10 text-center"
              >
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 16, delay: 0.1 }}
                  className="bg-brand flex size-16 items-center justify-center rounded-3xl"
                >
                  <CircleCheckBig className="size-7 text-primary-foreground" />
                </motion.span>
                <h2 className="mt-6 text-2xl font-bold">¡Solicitud de contratación recibida!</h2>
                <p className="mt-3 max-w-md text-muted-foreground">
                  Registramos tu pedido del plan <b className="text-foreground">{listo.planNombre}</b>
                  {listo.modulos
                    ? ` con ${listo.modulos} módulo${listo.modulos === 1 ? "" : "s"} adicional${listo.modulos === 1 ? "" : "es"}`
                    : ""}
                  . Te mandamos un correo a {listo.email}
                  {PAGO_EN_LINEA
                    ? " con el botón «Ver el resumen y pagar»: ahí ves los impuestos y el total, pagás en línea y tu clínica se activa sola. Si ya habías pedido antes con este correo, te mandamos un enlace nuevo."
                    : " con el número de solicitud y los pasos a seguir para el pago y la activación de tu clínica."}
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-2">
                  <Button asChild variant="hero" size="lg">
                    <Link to="/registro">Mientras tanto, probá el demo</Link>
                  </Button>
                  <Button asChild variant="outlineBrand" size="lg">
                    <Link to="/">Volver al inicio</Link>
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </PublicLayout>
  );
}
