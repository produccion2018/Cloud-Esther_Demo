import { useSyncExternalStore } from "react";
import { capitalizarNombre } from "@/lib/utils";
import {
  esperaDemoHasta,
  iniciarIngresoDemo,
  terminarIngresoDemo,
} from "@/lib/cloud-esther/demo-seguimiento";
import {
  abrirSesionAuditoria,
  cerrarSesionAuditoria,
  registrarEventoAuditoria,
} from "@/lib/cloud-esther/auditoria-store";

/* Ubicación: src/lib/cloud-esther/auth-store.ts

   Sesión multiempresa. Cada cuenta pertenece a UNA clínica (clinicId) y todos los
   datos de la app tienen que colgar de ese clinicId para que no se crucen.
   TODO backend: reemplazar registrarCuenta / iniciarSesion / cerrarSesion por
   POST /auth/register, POST /auth/login y POST /auth/logout. El JWT debe traer clinicId. */

export type Clinica = { id: string; nombre: string };
export type Usuario = { id: string; nombre: string; email: string; clinicId: string };
/** "demo": cuenta de prueba creada desde «Probar demo» (puede recorrer los 4 planes).
 *  "cliente": empresa con contratación real (la crea el backend; el plan queda fijo). */
export type TipoCuenta = "demo" | "cliente";
export type Sesion = { usuario: Usuario; clinica: Clinica; tipo?: TipoCuenta };

type Resultado = { ok: true; sesion: Sesion } | { ok: false; error: string };

type CuentaGuardada = Sesion;

const KEY_CUENTAS = "cloud-esther:auth:cuentas";
const KEY_SESION = "cloud-esther:auth:sesion";

function nuevoId(prefijo: string) {
  const azar =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefijo}_${azar}`;
}

function leerJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function escribirJSON(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
}

function normalizarEmail(email: string) {
  return email.trim().toLowerCase();
}

/* ---------- store de sesión ---------- */

let sesionActual: Sesion | null | undefined = undefined; // undefined = todavía no leída
const oyentes = new Set<() => void>();

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
};

/* Cuentas guardadas antes de normalizar nombres: se muestran igual con mayúscula inicial. */
function normalizarSesion(s: Sesion | null): Sesion | null {
  if (!s) return s;
  return {
    usuario: { ...s.usuario, nombre: capitalizarNombre(s.usuario.nombre) },
    clinica: { ...s.clinica, nombre: capitalizarNombre(s.clinica.nombre) },
    // Cuentas guardadas antes de existir el tipo: todas salieron de «Probar demo».
    tipo: s.tipo ?? "demo",
  };
}

const leer = (): Sesion | null => {
  if (sesionActual === undefined) {
    sesionActual = normalizarSesion(leerJSON<Sesion | null>(KEY_SESION, null));
  }
  return sesionActual;
};

const leerServidor = (): Sesion | null => null;

function ponerSesion(sesion: Sesion | null) {
  sesionActual = sesion;
  if (typeof window !== "undefined") {
    try {
      if (sesion) window.localStorage.setItem(KEY_SESION, JSON.stringify(sesion));
      else window.localStorage.removeItem(KEY_SESION);
    } catch {
      /* se ignora */
    }
  }
  oyentes.forEach((f) => f());
}

/* ---------- acciones ---------- */

export function registrarCuenta(datos: {
  clinica: string;
  nombre: string;
  email: string;
  /** Solo cuentas de demo: se guarda tal cual (con mayúsculas) para no tener que recordarla. */
  passDemo?: string;
}): Resultado {
  const email = normalizarEmail(datos.email);
  const cuentas = leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []);

  if (cuentas.some((c) => c.usuario.email === email)) {
    return { ok: false, error: "Ya existe una cuenta con ese correo. Iniciá sesión." };
  }

  // Cada registro crea una clínica NUEVA: es lo que separa una empresa de otra.
  const clinica: Clinica = { id: nuevoId("clinica"), nombre: capitalizarNombre(datos.clinica) };
  const usuario: Usuario = {
    id: nuevoId("usuario"),
    nombre: capitalizarNombre(datos.nombre),
    email,
    clinicId: clinica.id,
  };
  // Las cuentas creadas desde «Probar demo» son de prueba: los planes no se bloquean.
  const sesion: Sesion = { usuario, clinica, tipo: "demo" };

  escribirJSON(KEY_CUENTAS, [...cuentas, sesion]);
  if (datos.passDemo) guardarCredencialDemo(email, datos.passDemo);
  iniciarIngresoDemo(contactoDe(sesion), true);
  abrirSesionAuditoria(clinica.id, quienDe(sesion));
  ponerSesion(sesion);
  return { ok: true, sesion };
}

/** ¿Ya hay en este navegador una cuenta con ese correo? */
export function existeCuentaLocal(emailCrudo: string): boolean {
  const email = normalizarEmail(emailCrudo);
  return leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []).some((c) => c.usuario.email === email);
}

/** Entrar al demo con el enlace que llegó por correo (demo controlado por el servidor).
 *  Si en este navegador no había cuenta para ese correo, se crea una de demo (datos de ejemplo). */
export function entrarCuentaDemoServidor(datos: {
  email: string;
  nombre: string;
  clinica: string;
  /** Empresa que el servidor usa para este demo (igual en todos los dispositivos) */
  clinicaId?: string | null;
}): Sesion {
  const email = normalizarEmail(datos.email);
  let cuentas = leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []);
  let cuenta = cuentas.find((c) => c.usuario.email === email);
  // Si este navegador tenía otra empresa para el mismo demo, se usa la del servidor
  if (cuenta && datos.clinicaId && cuenta.clinica.id !== datos.clinicaId) {
    const id = datos.clinicaId;
    cuenta = { ...cuenta, clinica: { ...cuenta.clinica, id }, usuario: { ...cuenta.usuario, clinicId: id } };
    cuentas = cuentas.map((c) => (c.usuario.email === email ? cuenta! : c));
    escribirJSON(KEY_CUENTAS, cuentas);
  }
  if (!cuenta) {
    const clinica: Clinica = { id: datos.clinicaId || nuevoId("clinica"), nombre: capitalizarNombre(datos.clinica) };
    cuenta = {
      usuario: { id: nuevoId("usuario"), nombre: capitalizarNombre(datos.nombre), email, clinicId: clinica.id },
      clinica,
      tipo: "demo",
    };
    escribirJSON(KEY_CUENTAS, [...cuentas, cuenta]);
  }
  const sesion = normalizarSesion(cuenta) as Sesion;
  iniciarIngresoDemo(contactoDe(sesion));
  abrirSesionAuditoria(sesion.clinica.id, quienDe(sesion));
  ponerSesion(sesion);
  return sesion;
}

/** Invitado a una clínica de prueba (profesional o secretaria): entra a la MISMA clínica del demo
 *  (mismo id de empresa, así ve los mismos datos del servidor). */
export function entrarInvitadoDemo(datos: { email: string; nombre: string; clinica: string; clinicaId: string }): Sesion {
  const email = normalizarEmail(datos.email);
  const clinica: Clinica = { id: datos.clinicaId, nombre: capitalizarNombre(datos.clinica) };
  const cuenta: CuentaGuardada = {
    usuario: { id: `invitado_${email}`, nombre: capitalizarNombre(datos.nombre), email, clinicId: clinica.id },
    clinica,
    tipo: "demo",
  };
  const cuentas = leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []).filter((c) => c.usuario.email !== email);
  escribirJSON(KEY_CUENTAS, [...cuentas, cuenta]);
  const sesion = normalizarSesion(cuenta) as Sesion;
  abrirSesionAuditoria(sesion.clinica.id, quienDe(sesion));
  ponerSesion(sesion);
  return sesion;
}

/* ---------- credenciales del demo ----------
   Exclusivo del entorno de demostración: se recuerda la contraseña de prueba en este navegador
   para que el usuario no tenga que volver a buscarla. Las cuentas reales NUNCA pasan por acá
   (su contraseña la valida el backend y no se guarda en el navegador). */

const KEY_DEMO = "cloud-esther:auth:demo-credenciales";
export type CredencialDemo = { email: string; pass: string; clinica: string };

function guardarCredencialDemo(email: string, pass: string) {
  const lista = leerJSON<{ email: string; pass: string }[]>(KEY_DEMO, []).filter(
    (c) => c.email !== email,
  );
  escribirJSON(KEY_DEMO, [{ email, pass }, ...lista].slice(0, 5));
}

/** Cuentas de demo creadas en este navegador, con su contraseña de prueba visible. */
export function credencialesDemo(): CredencialDemo[] {
  const cuentas = leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []);
  return leerJSON<{ email: string; pass: string }[]>(KEY_DEMO, [])
    .map((c) => {
      const cuenta = cuentas.find((x) => x.usuario.email === c.email);
      return cuenta ? { ...c, clinica: capitalizarNombre(cuenta.clinica.nombre) } : null;
    })
    .filter((c): c is CredencialDemo => c !== null);
}

/** Recuperar contraseña. TODO backend: POST /auth/recuperar (envía el enlace por correo). */
export async function solicitarRecuperacion(
  emailCrudo: string,
): Promise<{ demo: CredencialDemo | null }> {
  await new Promise((r) => setTimeout(r, 650));
  const email = normalizarEmail(emailCrudo);
  return { demo: credencialesDemo().find((c) => c.email === email) ?? null };
}

/* Demo: se identifica por correo. La contraseña la valida el backend cuando se conecte. */
export function iniciarSesion(emailCrudo: string, pass?: string): Resultado {
  const email = normalizarEmail(emailCrudo);
  const cuentas = leerJSON<CuentaGuardada[]>(KEY_CUENTAS, []);
  const cuenta = cuentas.find((c) => c.usuario.email === email);

  if (!cuenta) {
    return {
      ok: false,
      error: "No encontramos una cuenta con ese correo. Creá una cuenta primero.",
    };
  }
  // Cuenta de demo con contraseña guardada: se respeta exactamente (mayúsculas incluidas).
  const demo = leerJSON<{ email: string; pass: string }[]>(KEY_DEMO, []).find(
    (c) => c.email === email,
  );
  if (demo && pass !== undefined && pass !== demo.pass) {
    registrarEventoAuditoria(cuenta.clinica.id, {
      ...quienDe(cuenta),
      tipo: "Intento fallido",
      accion: "Contraseña incorrecta al ingresar",
      modulo: "Acceso",
      resultado: "Fallido",
    });
    return {
      ok: false,
      error: "La contraseña no coincide. Revisá mayúsculas y minúsculas, o usá los datos del demo.",
    };
  }
  const sesion = normalizarSesion(cuenta) as Sesion;
  // Período de espera después de usar los 30 minutos de prueba.
  const espera = sesion.tipo === "demo" ? esperaDemoHasta(email) : null;
  if (espera) {
    const hora = new Date(espera).toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return {
      ok: false,
      error: `Ya usaste los 30 minutos de prueba. Podés volver a entrar a partir de las ${hora.replace(/\.$/, "")}, o pedir información comercial para seguir.`,
    };
  }
  // Cada ingreso de una cuenta de demo dura 30 minutos y queda registrado para el panel.
  if (sesion.tipo === "demo") iniciarIngresoDemo(contactoDe(sesion));
  abrirSesionAuditoria(sesion.clinica.id, quienDe(sesion));
  ponerSesion(sesion);
  return { ok: true, sesion };
}

export function cerrarSesion(motivo: "Manual" | "Vencida" = "Manual") {
  // Clínica real: la cierra el servidor (src/lib/clinica/modo-clinica.ts escucha este aviso)
  if (leer()?.tipo === "cliente" && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("cloud-esther:salir-clinica"));
    return;
  }
  terminarIngresoDemo("cierre");
  const actual = leer();
  if (actual) cerrarSesionAuditoria(actual.clinica.id, motivo);
  ponerSesion(null);
}

/* ---------- clínica REAL (Etapa 8b) ----------
   La sesión la abre el servidor en la dirección de la clínica (/c/<dirección>): el usuario,
   el rol y el plan vienen de ahí. Acá solo se avisa a la app con qué clínica se trabaja
   (sin datos de demo, sin seguimiento de demo y sin auditoría del navegador). */
export function ponerSesionClinicaReal(d: {
  usuarioId: string;
  nombre: string;
  email: string;
  clinicaId: string;
  clinicaNombre: string;
}) {
  ponerSesion({
    usuario: { id: d.usuarioId, nombre: capitalizarNombre(d.nombre), email: d.email, clinicId: d.clinicaId },
    clinica: { id: d.clinicaId, nombre: d.clinicaNombre },
    tipo: "cliente",
  });
}

export function quitarSesionClinicaReal() {
  ponerSesion(null);
}

/* Quien crea la cuenta es el propietario de la clínica. TODO backend: rol real del usuario. */
function quienDe(s: Sesion) {
  return {
    usuario: s.usuario.nombre,
    email: s.usuario.email,
    rol: "Propietario",
    clinica: s.clinica.nombre,
  };
}

function contactoDe(s: Sesion) {
  return { email: s.usuario.email, nombre: s.usuario.nombre, clinica: s.clinica.nombre };
}

/* ---------- acceso fuera de React ---------- */

/** Clínica (empresa) de la sesión actual, o null si no hay sesión. En el servidor siempre es null. */
export function clinicaActualId(): string | null {
  return leer()?.clinica.id ?? null;
}

/** Sesión actual (fuera de React). */
export function leerSesionActual(): Sesion | null {
  return leer();
}

/** Avisa cada vez que cambia la sesión (login, registro o logout). */
export const suscribirSesion = suscribir;

/* ---------- hook ---------- */

export function useSesion() {
  const sesion = useSyncExternalStore(suscribir, leer, leerServidor);
  return {
    sesion,
    usuario: sesion?.usuario ?? null,
    clinica: sesion?.clinica ?? null,
    clinicId: sesion?.clinica.id ?? null,
  };
}
