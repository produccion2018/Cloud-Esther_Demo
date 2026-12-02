import { useEffect, useState, useSyncExternalStore } from "react";

/* Ubicación: src/lib/cloud-esther/demo-servidor.ts

   Demo gratis conectado al SERVIDOR (backend Etapa 3a). Cuando hay backend
   (VITE_ADMIN_API_URL), el tiempo de cada demo lo decide y lo cuenta el servidor:
   el equipo de Cloud Esther lo extiende o lo acorta desde su panel, y nadie puede
   alargarlo tocando el navegador. Acá solo se guarda el enlace (token) del demo de
   esta persona y se muestra lo que dice el servidor.
   Los datos del demo siguen siendo de ejemplo (no hay datos reales de pacientes). */

const API_URL = (import.meta.env["VITE_ADMIN_API_URL"] as string | undefined)?.replace(/\/$/, "");
/** ¿El demo se controla desde el servidor? */
export const DEMO_EN_SERVIDOR = Boolean(API_URL);

/** Países donde está Cloud Esther, con su código de teléfono. La persona tiene que ESTAR en el país
 *  que elige (el servidor lo verifica por su conexión) y el teléfono tiene que ser de ese país. */
export const PAISES_DEMO: readonly PaisVenta[] = [
  { codigo: "AR", nombre: "Argentina", prefijo: "54" },
  { codigo: "UY", nombre: "Uruguay", prefijo: "598" },
  { codigo: "CL", nombre: "Chile", prefijo: "56" },
  { codigo: "CO", nombre: "Colombia", prefijo: "57" },
  { codigo: "PE", nombre: "Perú", prefijo: "51" },
  { codigo: "EC", nombre: "Ecuador", prefijo: "593" },
  { codigo: "PY", nombre: "Paraguay", prefijo: "595" },
  { codigo: "CR", nombre: "Costa Rica", prefijo: "506" },
  { codigo: "PA", nombre: "Panamá", prefijo: "507" },
  { codigo: "MX", nombre: "México", prefijo: "52" },
  { codigo: "ES", nombre: "España", prefijo: "34" },
];

export type PaisVenta = { codigo: string; nombre: string; prefijo: string };

/** Nombres y códigos de teléfono (incluye países que ya no se ofrecen, por los registros viejos). */
export const PAISES_TODOS: readonly PaisVenta[] = [
  { codigo: "AR", nombre: "Argentina", prefijo: "54" },
  { codigo: "UY", nombre: "Uruguay", prefijo: "598" },
  { codigo: "CL", nombre: "Chile", prefijo: "56" },
  { codigo: "CO", nombre: "Colombia", prefijo: "57" },
  { codigo: "PE", nombre: "Perú", prefijo: "51" },
  { codigo: "EC", nombre: "Ecuador", prefijo: "593" },
  { codigo: "BO", nombre: "Bolivia", prefijo: "591" },
  { codigo: "PY", nombre: "Paraguay", prefijo: "595" },
  { codigo: "CR", nombre: "Costa Rica", prefijo: "506" },
  { codigo: "PA", nombre: "Panamá", prefijo: "507" },
  { codigo: "GT", nombre: "Guatemala", prefijo: "502" },
  { codigo: "HN", nombre: "Honduras", prefijo: "504" },
  { codigo: "SV", nombre: "El Salvador", prefijo: "503" },
  { codigo: "DO", nombre: "República Dominicana", prefijo: "1" },
  { codigo: "PR", nombre: "Puerto Rico", prefijo: "1" },
  { codigo: "MX", nombre: "México", prefijo: "52" },
  { codigo: "ES", nombre: "España", prefijo: "34" },
  { codigo: "VE", nombre: "Venezuela", prefijo: "58" },
];

/* Países donde HOY se vende: los marca el Dueño en su panel (Países › «Activo»). La web los trae
   de GET /paises; sin servidor (o sin conexión) se usan los de siempre (PAISES_DEMO). */
let paisesCache: readonly PaisVenta[] | null = null;
let paisesPedido: Promise<readonly PaisVenta[]> | null = null;
function traerPaisesVenta(): Promise<readonly PaisVenta[]> {
  if (!API_URL || typeof window === "undefined") return Promise.resolve(PAISES_DEMO);
  if (paisesCache) return Promise.resolve(paisesCache);
  paisesPedido ??= fetch(`${API_URL}/paises`)
    .then((r) => (r.ok ? (r.json() as Promise<PaisVenta[]>) : null))
    .then((lista) => {
      const ok = Array.isArray(lista) && lista.length > 0 && lista.every((p) => typeof p?.codigo === "string");
      paisesCache = ok ? lista : PAISES_DEMO;
      return paisesCache;
    })
    .catch(() => PAISES_DEMO)
    .finally(() => {
      paisesPedido = null;
    });
  return paisesPedido;
}

/** Hook: países donde hoy se puede pedir la demo, registrarse, contratar o pedir que te llamen. */
export function usePaisesVenta(): readonly PaisVenta[] {
  const [lista, setLista] = useState<readonly PaisVenta[]>(paisesCache ?? PAISES_DEMO);
  useEffect(() => {
    let vivo = true;
    void traerPaisesVenta().then((l) => vivo && setLista(l));
    return () => {
      vivo = false;
    };
  }, []);
  return lista;
}

/** Nombre de un país por su código (cualquiera del catálogo). */
export const nombrePais = (codigo: string | undefined) =>
  PAISES_TODOS.find((p) => p.codigo === codigo)?.nombre ?? codigo ?? "";

export type EstadoDemoServidor = {
  nombre: string;
  email: string;
  clinica: string;
  inicio: string;
  venceEl: string;
  restanteSegundos: number;
  vencido: boolean;
  avisoMinutos: number;
  /** Ingresos: 5 de base + los que autorice el equipo */
  ingresosUsados: number;
  ingresosPermitidos: number;
  /** Por qué está frenado: se terminó el tiempo o no le quedan ingresos */
  bloqueo: "tiempo" | "ingresos" | null;
  pais?: string;
  telefono?: string;
};

/** Reglas de la contraseña del demo (las mismas que valida el servidor). */
export function problemaClaveDemo(clave: string): string | null {
  if (clave.length < 8) return "La contraseña tiene que tener al menos 8 caracteres.";
  if (clave.length > 128) return "La contraseña es demasiado larga.";
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(clave) || !/[0-9]/.test(clave)) {
    return "La contraseña tiene que combinar letras y números.";
  }
  return null;
}

type Guardado = { email: string; token: string; invitado?: { rol: RolInvitadoDemo; clinicaId: string } };
export type RolInvitadoDemo = "admin" | "odontologo" | "secretaria" | "asistente";
const KEY = "cloud-esther:demo:servidor";
const enNavegador = () => typeof window !== "undefined";

function leerGuardado(): Guardado | null {
  if (!enNavegador()) return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Guardado) : null;
  } catch {
    return null;
  }
}

function guardar(g: Guardado | null) {
  if (!enNavegador()) return;
  try {
    if (g) window.localStorage.setItem(KEY, JSON.stringify(g));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
}

/* ───────────── Datos del demo en el servidor (iguales en todos los dispositivos) ───────────── */

/** ¿Los datos de este demo se guardan en el servidor?
 *  SÍ (pedido del Dueño, 25 nov): quien prueba el demo tiene que encontrar mañana lo que cargó
 *  hoy, en el celular, la computadora o la tablet. Además queda una copia en el navegador. */
export const DATOS_DEMO_EN_SERVIDOR = true;
export function demoConDatosEnServidor(): boolean {
  return DATOS_DEMO_EN_SERVIDOR && DEMO_EN_SERVIDOR && !!leerGuardado()?.token;
}

/** Error con el código del servidor (lo usa la sincronización). */
export class ErrorDatosDemo extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

/** Pedido a /demo/datos (sub = "" para las versiones, o "/<módulo>"). */
export async function pedirDatosDemo<T>(metodo: string, sub: string, cuerpo?: unknown): Promise<T> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Sin sesión del demo", 401);
  let r: Response;
  try {
    r = await pedir(metodo, `/demo/datos${sub}`, cuerpo, token);
  } catch {
    throw new ErrorDatosDemo("Sin conexión", 0);
  }
  if (!r.ok) throw new ErrorDatosDemo(await r.text().catch(() => ""), r.status);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

/** Demo: enlace para que el paciente suba su estudio (va a los datos del demo en el servidor). */
export async function crearEnlaceEstudioDemo(datos: {
  clave: string;
  pacienteId: number;
  ordenId?: number | null;
  nombre: string;
  tipo: string;
}): Promise<{ token: string; vence: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/estudios/enlaces", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string; vence: string };
}

/** Enlace para que el LABORATORIO vea y actualice sus órdenes del demo. */
export async function crearEnlaceLaboratorioDemo(datos: { clave: string; laboratorio: string }): Promise<{ token: string; vence: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/laboratorio/enlaces", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string; vence: string };
}

/** Enlace para que el paciente confirme su turno del demo. */
export async function crearEnlaceTurnoDemo(datos: { clave: string; turnoId: number }): Promise<{ token: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/turnos/enlaces", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string };
}

/** Enlace para que el paciente elija qué mensajes recibe (o se dé de baja) en el demo. */
export async function crearEnlaceBajaDemo(datos: { clave: string; pacienteId: number }): Promise<{ token: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/pacientes/enlace-baja", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string };
}

/** Firma para subir un archivo del demo directo a Cloudinary (carpeta del demo). */
export async function pedirFirmaDemo<T>(): Promise<T> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Sin sesión del demo", 401);
  const r = await pedir("POST", "/demo/imagenes/firma", undefined, token);
  if (!r.ok) throw new ErrorDatosDemo(await r.text().catch(() => ""), r.status);
  return (await r.json()) as T;
}

/* ───────────── Estado en memoria (lo que dijo el servidor) ───────────── */

let estado: EstadoDemoServidor | null = null;
/** Momento (reloj de ESTE navegador) en que vence, calculado con lo que faltaba según el servidor.
 *  Así no importa si la hora de la computadora está mal. */
let venceLocal: number | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

function ponerEstado(e: EstadoDemoServidor | null) {
  estado = e;
  venceLocal = e ? Date.now() + e.restanteSegundos * 1000 : null;
  avisar();
}

/** ¿Este navegador tiene un demo del servidor (para ese correo, si se indica)? */
export function demoServidorActivo(email?: string): boolean {
  if (!DEMO_EN_SERVIDOR) return false;
  const g = leerGuardado();
  return !!g && (!email || g.email === email.trim().toLowerCase());
}

async function pedir(metodo: string, ruta: string, cuerpo?: unknown, token?: string) {
  return fetch(`${API_URL}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  });
}

async function textoError(r: Response) {
  const t = await r.text().catch(() => "");
  return t || "No pudimos conectarnos. Probá de nuevo en unos segundos.";
}

/* ───────────── Acciones ───────────── */

/** Empresa única del demo en el servidor: la misma en el celular, la notebook o la tablet.
 *  null si no hay servidor o no responde (se sigue con la de este navegador, como antes). */
export async function empresaDelDemoServidor(): Promise<string | null> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) return null;
  try {
    const r = await pedir("GET", "/demo/empresa", undefined, token);
    if (!r.ok) return null;
    const { empresa } = (await r.json()) as { empresa?: unknown };
    return typeof empresa === "string" && /^[a-z0-9]{1,40}$/.test(empresa) ? empresa : null;
  } catch {
    return null;
  }
}

/** Registrarse en el demo: NO entra todavía. Le llega el correo de bienvenida con el botón
 *  para confirmar el correo y entrar (ahí arranca el reloj). */
export async function registrarDemoEnServidor(datos: {
  nombre: string;
  email: string;
  telefono: string;
  clinica: string;
  pais: string;
  plan?: string;
  clave: string;
}): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  try {
    const r = await pedir("POST", "/demo/registro", datos);
    if (!r.ok) return { ok: false, error: await textoError(r) };
    const res = (await r.json()) as { email: string };
    return { ok: true, email: res.email };
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

type Entrada = { ok: true; estado: EstadoDemoServidor } | { ok: false; error: string };

async function guardarEntrada(r: Response): Promise<Entrada> {
  const res = (await r.json()) as { token: string; demo: EstadoDemoServidor };
  guardar({ email: res.demo.email, token: res.token });
  ponerEstado(res.demo);
  return { ok: true, estado: res.demo };
}

/** Entrar al demo con correo y contraseña (cuenta como 1 ingreso). */
export async function iniciarSesionDemoServidor(email: string, clave: string): Promise<Entrada> {
  try {
    const r = await pedir("POST", "/demo/ingresar", { email, clave });
    if (!r.ok) return { ok: false, error: await textoError(r) };
    return await guardarEntrada(r);
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** Entrar con el enlace del correo (/login#demo=...): confirma el correo la primera vez. */
export async function entrarConEnlaceDemo(token: string): Promise<Entrada> {
  try {
    const r = await pedir("POST", "/demo/enlace", { token });
    if (!r.ok) return { ok: false, error: await textoError(r) };
    return await guardarEntrada(r);
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** Rol de quien entró invitado a la clínica de prueba (null = es el dueño del demo). */
export function rolInvitadoDemo(): RolInvitadoDemo | null {
  return leerGuardado()?.invitado?.rol ?? null;
}
const sinSuscripcion = () => () => {};
/** Igual que rolInvitadoDemo, para la pantalla (en el servidor siempre null: sin saltos al cargar). */
export function useRolInvitadoDemo(): RolInvitadoDemo | null {
  return useSyncExternalStore(sinSuscripcion, rolInvitadoDemo, () => null);
}

type EntradaInvitado =
  | { ok: true; estado: EstadoDemoServidor; invitado: { nombre: string; email: string; rol: RolInvitadoDemo; clinicaId: string } }
  | { ok: false; error: string };

/** El profesional o la secretaria entra a la clínica de prueba con el enlace de su correo. */
export async function entrarComoInvitadoDemo(token: string): Promise<EntradaInvitado> {
  try {
    const r = await pedir("POST", "/demo/invitado/entrar", { token });
    if (!r.ok) return { ok: false, error: await textoError(r) };
    const res = (await r.json()) as {
      token: string;
      demo: EstadoDemoServidor;
      invitado: { nombre: string; email: string; rol: RolInvitadoDemo; clinicaId: string };
    };
    guardar({ email: res.invitado.email, token: res.token, invitado: { rol: res.invitado.rol, clinicaId: res.invitado.clinicaId } });
    ponerEstado(res.demo);
    return { ok: true, estado: res.demo, invitado: res.invitado };
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** Portal del equipo (/equipo) desde cualquier dispositivo: correo + código del integrante.
 *  Entra a la misma clínica de prueba con su rol (igual que con el enlace del correo). */
export async function entrarPortalEquipoServidor(
  email: string,
  codigo: string,
): Promise<(EntradaInvitado & { ok: true; miembroId: string }) | { ok: false; error: string }> {
  if (!API_URL) return { ok: false, error: "Ese correo no pertenece al equipo de esta clínica." };
  try {
    const r = await pedir("POST", "/demo/equipo/portal/entrar", { email, codigo });
    if (!r.ok) return { ok: false, error: await textoError(r) };
    const res = (await r.json()) as {
      token: string;
      miembroId: string;
      demo: EstadoDemoServidor;
      invitado: { nombre: string; email: string; rol: RolInvitadoDemo; clinicaId: string };
    };
    guardar({ email: res.invitado.email, token: res.token, invitado: { rol: res.invitado.rol, clinicaId: res.invitado.clinicaId } });
    ponerEstado(res.demo);
    return { ok: true, estado: res.demo, invitado: res.invitado, miembroId: res.miembroId };
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** «Recibir el código» del Portal del equipo desde un dispositivo nuevo: le llega a su correo. */
export async function pedirCodigoPortalServidor(email: string): Promise<{ llegaA: string }> {
  if (!API_URL) throw new ErrorDatosDemo("Ese correo no pertenece al equipo de esta clínica.", 404);
  let r: Response;
  try {
    r = await pedir("POST", "/demo/equipo/portal/codigo", { email });
  } catch {
    throw new ErrorDatosDemo("No pudimos conectarnos. Probá de nuevo en unos segundos.", 0);
  }
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { llegaA: string };
}

/** Demo: invitar al equipo DE VERDAD (le llega el correo con su acceso). */
export async function invitarAlEquipoDemo(datos: {
  email: string;
  nombre: string;
  rol: RolInvitadoDemo;
  clinicaId: string;
}): Promise<{ llegaA: string; enlace: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para invitar.", 401);
  const r = await pedir("POST", "/demo/equipo/invitar", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  const res = (await r.json()) as { llegaA: string; enlace: string };
  // El enlace para mandarlo también por WhatsApp (vuelve a este mismo sitio)
  return { llegaA: res.llegaA, enlace: `${window.location.origin}/login#demoinvitado=${res.enlace}` };
}

/** ¿Se pueden mandar correos de verdad desde este demo? */
export const demoMandaCorreos = (): boolean => !!API_URL && !!leerGuardado()?.token;

/** Demo: copia REAL de lo que le llega a un paciente (comprobante, recordatorio, automatización…).
 *  Llega al correo de quien prueba el demo. */
export async function mandarPruebaDemo(datos: {
  para: string;
  canal?: "correo" | "WhatsApp";
  asunto: string;
  texto: string;
  adjunto?: { nombre: string; base64: string };
}): Promise<{ llegaA: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para mandar pruebas.", 401);
  const r = await pedir("POST", "/demo/mensajes", { ...datos, texto: datos.texto.slice(0, 4000), asunto: datos.asunto.slice(0, 160), para: datos.para.slice(0, 120) }, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { llegaA: string };
}

export type DatosContratarDemo = { nombre: string; email: string; clinica: string; pais: string; telefono: string };

/** Para CONTRATAR desde el demo: los datos que ya cargó (así no los vuelve a escribir).
 *  null si en este navegador no hay un demo propio (o entró como invitado). */
export async function datosDelDemoParaContratar(): Promise<DatosContratarDemo | null> {
  const g = leerGuardado();
  if (!API_URL || !g?.token || g.invitado) return null;
  try {
    const r = await pedir("GET", "/demo/estado", undefined, g.token);
    if (!r.ok) return null;
    const e = (await r.json()) as EstadoDemoServidor;
    return { nombre: e.nombre, email: e.email, clinica: e.clinica, pais: e.pais ?? "", telefono: e.telefono ?? "" };
  } catch {
    return null;
  }
}

/** Cerrar la sesión del demo en este navegador. */
export function olvidarDemoServidor() {
  guardar(null);
  ponerEstado(null);
}

/** «Ya tengo un demo»: el servidor manda un enlace por correo (siempre responde igual). */
export async function pedirEnlaceDemo(email: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await pedir("POST", "/demo/reingreso", { email });
    return r.ok ? { ok: true } : { ok: false, error: await textoError(r) };
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** Pregunta al servidor cuánto le queda. Si el enlace dejó de valer, se olvida. */
export async function actualizarEstadoDemo(): Promise<EstadoDemoServidor | null> {
  const g = leerGuardado();
  if (!DEMO_EN_SERVIDOR || !g) return null;
  try {
    const r = await pedir("GET", "/demo/estado", undefined, g.token);
    if (r.status === 401) {
      guardar(null);
      ponerEstado(null);
      return null;
    }
    if (!r.ok) return estado;
    const e = (await r.json()) as EstadoDemoServidor;
    ponerEstado(e);
    return e;
  } catch {
    return estado; // sin conexión: se sigue con lo último que se sabía
  }
}

/** Actividad dentro del demo (no frena nada si falla). */
export function enviarEventoDemo(tipo: "ingreso" | "modulo" | "plan" | "salida", detalle?: string) {
  const g = leerGuardado();
  if (!DEMO_EN_SERVIDOR || !g) return;
  // Los ingresos los cuenta el servidor al abrir la sesión: el navegador no los manda
  if (tipo === "ingreso") return;
  try {
    void fetch(`${API_URL}/demo/eventos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${g.token}` },
      body: JSON.stringify({ tipo, ...(detalle ? { detalle: detalle.slice(0, 100) } : {}) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* sin conexión */
  }
}

/** Pedidos al equipo: más tiempo, información comercial o contratar. */
export async function enviarPedidoDemo(
  tipo: "extension" | "ingresos" | "informacion" | "contratacion",
  mensaje?: string,
): Promise<{ ok: boolean; error?: string }> {
  const g = leerGuardado();
  if (!DEMO_EN_SERVIDOR || !g) return { ok: false, error: "No encontramos tu demo." };
  try {
    const r = await pedir("POST", "/demo/solicitudes", { tipo, ...(mensaje ? { mensaje } : {}) }, g.token);
    return r.ok ? { ok: true } : { ok: false, error: await textoError(r) };
  } catch {
    return { ok: false, error: "No pudimos conectarnos. Probá de nuevo en unos segundos." };
  }
}

/** Lo que falta (ms) según el servidor; null si todavía no se sabe. */
export function restanteDemoServidorMs(): number | null {
  return venceLocal === null ? null : Math.max(0, venceLocal - Date.now());
}

/** Estado completo que dio el servidor (null si todavía no se sabe). */
export function estadoDemoServidor(): EstadoDemoServidor | null {
  return estado;
}

export function avisoDemoServidorMs(): number {
  return (estado?.avisoMinutos ?? 5) * 60_000;
}

/* ───────────── Hook ───────────── */

/** Mantiene el estado al día: pregunta al servidor al abrir, cada minuto y al volver a la pestaña. */
export function useEstadoDemoServidor(activo: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!activo) return;
    const refrescar = () => setTick((t) => t + 1);
    oyentes.add(refrescar);
    void actualizarEstadoDemo();
    // Solo mientras la pestaña está a la vista: una pestaña olvidada en segundo plano no
    // mantiene la sesión abierta (a las 2 horas sin uso se cierra).
    const cadaMinuto = window.setInterval(() => {
      if (document.visibilityState === "visible") void actualizarEstadoDemo();
    }, 60_000);
    const cadaSegundo = window.setInterval(refrescar, 1000);
    const alVolver = () => void actualizarEstadoDemo();
    window.addEventListener("focus", alVolver);
    return () => {
      oyentes.delete(refrescar);
      window.clearInterval(cadaMinuto);
      window.clearInterval(cadaSegundo);
      window.removeEventListener("focus", alVolver);
    };
  }, [activo]);
  return { restanteMs: activo ? restanteDemoServidorMs() : null, avisoMs: avisoDemoServidorMs() };
}

/** Enlace para que el paciente apruebe (con firma) o rechace su presupuesto del demo. */
export async function crearEnlacePresupuestoDemo(datos: { clave: string; pacienteId: number; presupuestoId: number }): Promise<{ token: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/presupuestos/enlaces", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string };
}

/** Enlace para que el paciente vea su saldo y avise «ya pagué» con el comprobante (demo). */
export async function crearEnlacePagoDemo(datos: { clave: string; pacienteId: number }): Promise<{ token: string }> {
  const token = leerGuardado()?.token;
  if (!API_URL || !token) throw new ErrorDatosDemo("Entrá al demo con tu cuenta para usar esta opción.", 401);
  const r = await pedir("POST", "/demo/pagos/enlaces", datos, token);
  if (!r.ok) throw new ErrorDatosDemo(await textoError(r), r.status);
  return (await r.json()) as { token: string };
}
