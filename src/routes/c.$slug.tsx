import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail, MailCheck, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { toast } from "sonner";

import { MarcoClinica, MensajeError } from "@/components/clinica/marco";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CLINICA_CON_SERVIDOR,
  entrarComoSoporteClinica,
  infoPublicaClinica,
  FaltaCodigo,
  ingresarClinica,
  recuperarClaveClinica,
  tomarMotivoSalida,
  useSesionClinica,
  type SesionClinica,
} from "@/lib/clinica/api";
import { entrarAClinica } from "@/lib/clinica/modo-clinica";

/* Ubicación: src/routes/c.$slug.tsx
   LA DIRECCIÓN DE CADA CLÍNICA: /c/<slug> (Etapa 8a).
   Sin sesión: ingresar u «olvidé mi contraseña». Con sesión: entra a las pantallas de Cloud Esther
   (las mismas del demo) con los datos de SU clínica guardados en el servidor (Etapa 8b).
   El servidor decide todo: una sesión de otra clínica acá no sirve. */

export const Route = createFileRoute("/c/$slug")({
  head: () => ({
    meta: [{ title: "Ingresar — Cloud Esther" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: PaginaClinica,
});

function PaginaClinica() {
  const { slug } = Route.useParams();
  const sesion = useSesionClinica(slug);
  const [nombre, setNombre] = useState<string | null>(null);
  const [noExiste, setNoExiste] = useState<string | null>(null);
  // MODO SOPORTE: el panel abre esta dirección con #soporte=<token> (solo lectura, 30 minutos)
  const [soporte, setSoporte] = useState<"no" | "entrando" | "error">(() =>
    typeof window !== "undefined" && window.location.hash.startsWith("#soporte=") ? "entrando" : "no",
  );
  const [errorSoporte, setErrorSoporte] = useState<string | null>(null);

  useEffect(() => {
    if (!CLINICA_CON_SERVIDOR) return;
    const h = window.location.hash;
    if (!h.startsWith("#soporte=")) return;
    const token = decodeURIComponent(h.slice("#soporte=".length));
    // El token se saca de la dirección enseguida (no queda en el historial)
    window.history.replaceState(null, "", window.location.pathname);
    entrarComoSoporteClinica(slug, token).catch((e: unknown) => {
      setErrorSoporte(e instanceof Error ? e.message : "No se pudo abrir el acceso de soporte.");
      setSoporte("error");
    });
  }, [slug]);

  useEffect(() => {
    if (!CLINICA_CON_SERVIDOR) return;
    infoPublicaClinica(slug)
      .then((i) => setNombre(i.nombre))
      .catch((e: unknown) => setNoExiste(e instanceof Error ? e.message : "No encontramos esa clínica."));
  }, [slug]);

  if (!CLINICA_CON_SERVIDOR) {
    return (
      <MarcoClinica nombre={null}>
        <p className="text-sm text-muted-foreground">El acceso de las clínicas no está disponible en esta vista previa.</p>
      </MarcoClinica>
    );
  }
  if (sesion) return <Entrando sesion={sesion} />;
  if (soporte === "error") {
    return (
      <MarcoClinica nombre={nombre}>
        <MensajeError>{errorSoporte}</MensajeError>
      </MarcoClinica>
    );
  }
  if (soporte === "entrando") {
    return (
      <MarcoClinica nombre={nombre}>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Abriendo el modo soporte (solo lectura)…
        </p>
      </MarcoClinica>
    );
  }
  if (noExiste) {
    return (
      <MarcoClinica nombre={null}>
        <MensajeError>{noExiste}</MensajeError>
      </MarcoClinica>
    );
  }
  return (
    <MarcoClinica nombre={nombre}>
      <Ingresar slug={slug} />
    </MarcoClinica>
  );
}

/* ───────────── Ingresar / Olvidé mi contraseña ───────────── */

function Ingresar({ slug }: { slug: string }) {
  const [modo, setModo] = useState<"ingresar" | "recuperar" | "enviado">("ingresar");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  // Verificación en dos pasos: después de la clave, el código de la app
  const [pideCodigo, setPideCodigo] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  // Si la sesión se cerró por entrar desde otro dispositivo (límite del plan), se explica acá
  const [motivo, setMotivo] = useState<string | null>(null);
  useEffect(() => setMotivo(tomarMotivoSalida(slug)), [slug]);

  const ingresar = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !clave) return setError("Escribí tu correo y tu contraseña.");
    setError(null);
    setCargando(true);
    if (pideCodigo && !codigo.trim()) {
      setCargando(false);
      return setError("Escribí el código de 6 números de tu app.");
    }
    try {
      const s = await ingresarClinica(slug, email.trim(), clave, pideCodigo ? codigo.trim() : undefined);
      if (s.aviso) toast.info(s.aviso, { duration: 10000 });
    } catch (err) {
      if (err instanceof FaltaCodigo) {
        setPideCodigo(true);
        setCargando(false);
        return;
      }
      setError(err instanceof Error ? err.message : "No se pudo ingresar.");
      setCargando(false);
    }
  };

  const recuperar = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError("Escribí tu correo.");
    setError(null);
    setCargando(true);
    try {
      await recuperarClaveClinica(slug, email.trim());
      setModo("enviado");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar el pedido.");
    } finally {
      setCargando(false);
    }
  };

  if (modo === "enviado") {
    return (
      <div className="space-y-5 text-sm">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MailCheck className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Revisá tu correo</h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Si <strong className="text-foreground">{email.trim()}</strong> tiene acceso a esta clínica, le mandamos un
            enlace para elegir una contraseña nueva. Vence en 30 minutos.
          </p>
        </div>
        <Button variant="outline" className="h-11 w-full" onClick={() => setModo("ingresar")}>
          Volver a ingresar
        </Button>
      </div>
    );
  }

  if (modo === "recuperar") {
    return (
      <form className="space-y-5" onSubmit={recuperar} noValidate>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setModo("ingresar");
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </button>
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">¿Olvidaste tu contraseña?</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Te mandamos un enlace para elegir una nueva.</p>
        </div>
        <CampoIcono id="rec-email" label="Correo" icono={<Mail className="h-4 w-4" />}>
          <Input
            id="rec-email"
            type="email"
            autoComplete="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-2xl pl-10"
          />
        </CampoIcono>
        {error && <MensajeError>{error}</MensajeError>}
        <Button type="submit" className="ce-boton h-12 w-full rounded-full text-base" disabled={cargando}>
          {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Enviar enlace
        </Button>
      </form>
    );
  }

  if (pideCodigo) {
    return (
      <form className="space-y-5" onSubmit={ingresar} noValidate>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setCodigo("");
            setPideCodigo(false);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </button>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Verificación en dos pasos</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Abrí tu app de códigos (Google Authenticator, Microsoft Authenticator…) y escribí los 6 números de Cloud Esther.
          </p>
        </div>
        <Input
          id="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          placeholder="123456"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/[^0-9A-Za-z-]/g, "").slice(0, 9))}
          className="h-14 rounded-2xl text-center font-mono text-2xl tracking-[0.4em]"
          aria-label="Código de verificación"
        />
        <p className="text-xs text-muted-foreground">¿Perdiste el celular? Escribí uno de tus códigos de recuperación (ej. ABCD-1234) o pedile al Administrador de tu clínica que te la quite. Si sos el Administrador, escribile al soporte de Cloud Esther.</p>
        {error && <MensajeError>{error}</MensajeError>}
        <Button type="submit" className="ce-boton h-12 w-full rounded-full text-base" disabled={cargando}>
          {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Ingresar
        </Button>
      </form>
    );
  }

  return (
    <form className="space-y-5" onSubmit={ingresar} noValidate>
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Ingresar</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">Con el correo y la contraseña de tu acceso.</p>
      </div>
      <CampoIcono id="email" label="Correo" icono={<Mail className="h-4 w-4" />}>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="tu@correo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12 rounded-2xl pl-10"
        />
      </CampoIcono>
      <CampoIcono
        id="clave"
        label="Contraseña"
        icono={<LockKeyhole className="h-4 w-4" />}
        extra={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setModo("recuperar");
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            ¿La olvidaste?
          </button>
        }
      >
        <Input
          id="clave"
          type={verClave ? "text" : "password"}
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className="h-12 rounded-2xl pl-10 pr-10"
        />
        <button
          type="button"
          onClick={() => setVerClave((v) => !v)}
          aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </CampoIcono>
      {motivo && !error && (
        <p role="status" className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-800 dark:text-amber-300">
          {motivo}
        </p>
      )}
      {error && <MensajeError>{error}</MensajeError>}
      <Button type="submit" className="ce-boton h-12 w-full rounded-full text-base" disabled={cargando}>
        {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Ingresar
      </Button>
    </form>
  );
}

function CampoIcono({
  id,
  label,
  icono,
  extra,
  children,
}: {
  id: string;
  label: string;
  icono: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {extra}
      </div>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">{icono}</span>
        {children}
      </div>
    </div>
  );
}

/* ───────────── Adentro: las pantallas de Cloud Esther (las mismas del demo) ───────────── */

// Con la sesión abierta, la clínica pasa a trabajar con SUS datos en las pantallas de siempre.
// Se recarga la página a propósito: así no queda nada en memoria de otra sesión.
const DESTINO: Record<string, string> = { equipo: "/demo/accesos", cuenta: "/demo/mi-cuenta" };

function Entrando({ sesion }: { sesion: SesionClinica }) {
  useEffect(() => {
    entrarAClinica(sesion);
    const h = window.location.hash.replace(/^#/, "");
    // Desde un aviso en el celular: #ir=/demo/… (solo direcciones de la app de la clínica)
    let ir: string | null = null;
    if (h.startsWith("ir=")) {
      try {
        const destino = decodeURIComponent(h.slice(3));
        if (/^\/demo(\/[\w\-/]*)?(#[\w=\-]*)?$/.test(destino)) ir = destino;
      } catch {
        ir = null;
      }
    }
    window.location.assign(ir ?? DESTINO[h] ?? "/demo");
  }, [sesion]);
  return (
    <MarcoClinica nombre={sesion.clinica.nombre}>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Entrando a {sesion.clinica.nombre}…
      </p>
    </MarcoClinica>
  );
}
