import {
  ACTIVIDAD_INICIAL,
  ADMINS_INICIALES,
  CLAVES_PRUEBA,
  CLINICAS_INICIALES,
  CONSUMO_IA_INICIAL,
  CRECIMIENTO_INICIAL,
  DEMOS_INICIALES,
  PLANES_INICIALES,
} from "./datos-ejemplo";
import { leerSesion } from "./sesion";
import { completarPaises } from "@/lib/paises";
import {
  ANTICIPOS_INICIALES,
  ASISTENCIAS_INICIALES,
  AUSENCIAS_INICIALES,
  CONTRATOS_INICIALES,
  DOCUMENTOS_INICIALES,
  EMPLEADOS_INICIALES,
  GASTOS_INICIALES,
  INCIDENTES_INICIALES,
  LIQUIDACIONES_INICIALES,
  NOTIFICACIONES_INICIALES,
  PAISES_INICIALES,
  SESIONES_INICIALES,
  INTENTOS_INICIALES,
  PAGOS_NOMINA_INICIALES,
  PROVEEDORES_INICIALES,
  TAREAS_INICIALES,
  TICKETS_SOPORTE_INICIALES,
  ATENCION_CLINICAS_INICIAL,
} from "./datos-ejemplo-empresa";
import type {
  Anticipo,
  Asistencia,
  Ausencia,
  Campana,
  CasoAtencion,
  ConsumoIA,
  ContactoRed,
  Contrato,
  Guia,
  IdeaMarketing,
  Llamada,
  PedidoLlamada,
  Plantilla,
  PresupuestoIA,
  Publicacion,
  DocumentoInterno,
  Empleado,
  Gasto,
  Incidente,
  IntentoFallido,
  Liquidacion,
  EstadoPreferencias,
  Notificacion,
  PagoNomina,
  PreferenciasNotificaciones,
  PaisOperacion,
  Proveedor,
  SesionPanel,
  TareaInterna,
  TicketSoporte,
} from "./tipos-empresa";
import type {
  AdminRole,
  AdminUser,
  Permiso,
  Clinica,
  AvisoClinica,
  Contratacion,
  Cupon,
  EstadoSistema,
  Facturacion,
  ConsumoIAMensual,
  ConfigDemo,
  CuentaDemo,
  EventoActividad,
  CambiosPlan,
  CambioTiempoDemo,
  NuevoAvisoClinica,
  NuevoCupon,
  PlanConfig,
  PlanId,
  Respaldo,
  SesionAdmin,
} from "./tipos";

/* Ubicación: src/lib/admin/api.ts
   Única puerta de datos del panel. Todas las pantallas usan estas funciones.

   ─── Con backend ───
   Configurar VITE_ADMIN_API_URL (por ejemplo https://api.cloudesther.com). Cada función llama al
   endpoint indicado con el token de la sesión (Authorization: Bearer <token>). El backend SIEMPRE
   valida el rol: el panel solo oculta lo que cada rol no debe ver.

   CONTRATO (lo que tiene que implementar el backend)
   POST   /admin/auth/login              { email, clave }            → SesionAdmin
   POST   /admin/auth/logout             { motivo: "Manual" | "Inactividad" } (cierra la sesión auditada)
   POST   /admin/auth/recuperar          { email }                   → 204 (envía el enlace por correo)
   POST   /admin/auth/restablecer        { token, clave }            → 204
   POST   /admin/auth/cambiar-clave      { actual, nueva }           → 204
   PATCH  /admin/perfil                  { nombre, telefono }        → AdminUser
   GET    /admin/equipo                                              → AdminUser[]
   POST   /admin/equipo                  { nombre, email, rol }      → AdminUser (envía invitación)
   PATCH  /admin/equipo/:id              { rol?, activo? }           → AdminUser
   GET    /admin/planes                                              → PlanConfig[]
   PUT    /admin/planes/:id              CambiosPlan                 → PlanConfig  (lo lee la web y la app)
   GET    /planes   (PÚBLICA, sin sesión)                            → PlanConfig[] (la web pública)
   GET    /modulos/precios  (PÚBLICA)                                → { modulo: USD por mes }
   PUT    /admin/modulos/precios/:modulo { precio | null }           → 204 (Dueño y Socio)
   GET    /admin/sistema[?nuevo=1]                                   → EstadoSistema (permiso Soporte)
   GET    /admin/sistema/respaldos                                   → Respaldo[]
   POST   /admin/sistema/respaldos       { fecha, donde, nota }      → Respaldo
   POST   /admin/sistema/respaldos/ahora                             → respaldo completo ya
   GET    /admin/avisos-clinicas                                     → AvisoClinica[] (Atención/Soporte/Marketing)
   POST   /admin/avisos-clinicas         NuevoAvisoClinica           → AvisoClinica
   PATCH  /admin/avisos-clinicas/:id     { activo }                  → AvisoClinica
   GET    /c/:slug/avisos   (la app de la clínica)                   → { avisos, soporte }
   GET    /admin/cupones                                             → Cupon[]  (permiso Importes)
   POST   /admin/cupones                 NuevoCupon                  → Cupon (lo crea también en Paddle)
   PATCH  /admin/cupones/:id             { activo }                  → Cupon
   GET    /admin/clinicas                                            → Clinica[]
   GET    /admin/contrataciones                                      → Contratacion[]
   PATCH  /admin/contrataciones/:id { notas }                        → Contratacion
   POST   /admin/contrataciones/:id/notas { texto, tarea }           → Contratacion (historial)
   POST   /admin/contrataciones/:id/notas/:notaId/hecha              → Contratacion
   POST   /admin/contrataciones/:id/activar { confirmo, referenciaPago? } → Contratacion
   POST   /admin/contrataciones/:id/rechazar { motivo }              → Contratacion
   POST   /admin/clinicas/:id/recordatorio                           → 204 (aviso de pago por correo/WhatsApp)
   PUT    /admin/clinicas/:id/capacidad { pacientes, usuarios, sucursales, precioMensual, nota } → 204
   POST   /admin/clinicas/:id/soporte    { motivo }                  → { token, slug, clinica, vence }
          (permiso Soporte: «entrar como» la clínica SOLO LECTURA, 30 min; queda auditado)
   GET    /admin/demos                                               → CuentaDemo[]
   PATCH  /admin/demos/:id               { estado?, notas?, responsable? } → CuentaDemo
   POST   /demo/eventos                  (lo envía la app del demo: registro, ingreso, módulo,
                                          plan, cierre, expiración, solicitud) → el backend arma
                                          CuentaDemo (ingresos y solicitudes) y valida los 30 min
                                          y la espera para volver a entrar
   GET    /admin/demo/config                                         → ConfigDemo
   PUT    /admin/demo/config             ConfigDemo                  → ConfigDemo (límites del demo)
   GET    /demo/config                   (público, lo lee el SaaS)   → ConfigDemo
   GET    /admin/notificaciones                                      → Notificacion[]
   PATCH  /admin/notificaciones          { ids | "todas", cambios }  → 204
   POST   /admin/notificaciones/eliminar { ids | "todas" }           → { eliminadas } (solo Dueño)
   GET    /admin/notificaciones/preferencias                         → EstadoPreferencias (las mías)
   PUT    /admin/notificaciones/preferencias PreferenciasNotificaciones → PreferenciasNotificaciones
   POST   /admin/notificaciones/push     PushSubscriptionJSON        → { dispositivos }
   POST   /admin/notificaciones/push/quitar { endpoint }             → 204
   POST   /admin/notificaciones/probar                               → { correo, push }
   GET    /admin/auditoria/sesiones                                  → SesionPanel[] (con IP)
   GET    /admin/auditoria/intentos                                  → IntentoFallido[]
   GET    /admin/empresa/:coleccion                                  → lista (empleados, asistencias,
          ausencias, documentos, liquidaciones, pagosNomina, anticipos, proveedores, gastos,
          contratos, ticketsSoporte, incidentes, tareas, atencionClinicas)
   PUT    /admin/empresa/:coleccion/:id   item                       → item (crea o actualiza)
   DELETE /admin/empresa/:coleccion/:id                              → 204
   GET    /admin/actividad                                           → EventoActividad[]
   GET    /admin/ia/mensual                                          → ConsumoIAMensual[]
   GET    /admin/clinicas/crecimiento                                → { mes, nuevas, total }[]

   ─── Sin backend (ahora) ───
   Funciona con DATOS DE EJEMPLO guardados en este navegador, para revisar el panel completo.
   El panel lo indica con la etiqueta «Datos de ejemplo». */

const API_URL = (import.meta.env["VITE_ADMIN_API_URL"] as string | undefined)?.replace(/\/$/, "");
export const CON_BACKEND = Boolean(API_URL);

export class ErrorApi extends Error {}

async function http<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const token = leerSesion()?.token;
  const r = await fetch(`${API_URL}${ruta}`, {
    method: metodo,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  });
  if (!r.ok) {
    const texto = await r.text().catch(() => "");
    throw new ErrorApi(texto || `Error ${r.status}`);
  }
  return (r.status === 204 ? undefined : await r.json()) as T;
}

/**
 * Sube un documento del personal DIRECTO a Cloudinary (carpeta del panel) y devuelve su dirección.
 * Nunca se guarda el archivo en la base de datos: solo la dirección. Si Cloudinary no está listo, avisa
 * y no guarda nada.
 */
export async function subirDocumentoPanel(archivo: File): Promise<string> {
  if (!CON_BACKEND) throw new ErrorApi("Para guardar archivos el panel tiene que estar conectado al servidor.");
  if (archivo.size > 20 * 1024 * 1024) throw new ErrorApi("El archivo pesa más de 20 MB.");
  const f = await http<{ cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string }>(
    "POST",
    "/admin/empresa/archivos/firma",
  );
  const fd = new FormData();
  fd.append("file", archivo, archivo.name);
  fd.append("api_key", f.apiKey);
  fd.append("timestamp", String(f.timestamp));
  fd.append("signature", f.signature);
  fd.append("folder", f.folder);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${f.cloudName}/auto/upload`, { method: "POST", body: fd });
  const j = r.ok ? ((await r.json()) as { secure_url?: string }) : {};
  if (!j.secure_url) throw new ErrorApi("No se pudo subir el archivo a la nube. Probá de nuevo.");
  return j.secure_url;
}

/* ───────────── Base local (modo sin backend) ───────────── */

/** Mismos valores por defecto que usa el SaaS si no hay configuración. */
export const CONFIG_DEMO_INICIAL: ConfigDemo = {
  limiteActivo: false,
  minutos: 30,
  esperaMinutos: 60,
  avisoMinutos: 5,
  exentos: [],
};

/** Colecciones de los módulos internos de la empresa (CRUD genérico). */
export type Colecciones = {
  empleados: Empleado[];
  asistencias: Asistencia[];
  ausencias: Ausencia[];
  documentos: DocumentoInterno[];
  liquidaciones: Liquidacion[];
  pagosNomina: PagoNomina[];
  anticipos: Anticipo[];
  proveedores: Proveedor[];
  gastos: Gasto[];
  contratos: Contrato[];
  ticketsSoporte: TicketSoporte[];
  incidentes: Incidente[];
  tareas: TareaInterna[];
  paises: PaisOperacion[];
  atencionClinicas: CasoAtencion[];
  llamadas: Llamada[];
  plantillas: Plantilla[];
  guias: Guia[];
  publicaciones: Publicacion[];
  campanas: Campana[];
  ideasMarketing: IdeaMarketing[];
  contactosRedes: ContactoRed[];
  presupuestosIA: PresupuestoIA[];
  consumosIA: ConsumoIA[];
  pedidosLlamada: PedidoLlamada[];
};

const COLECCIONES_INICIALES: Colecciones = {
  // Sin datos ficticios (igual que producción): Personal, Nómina, Gastos, Proveedores,
  // Contratos, Soporte, etc. arrancan vacíos. Solo se conserva el catálogo real de países.
  empleados: [],
  asistencias: [],
  ausencias: [],
  documentos: [],
  liquidaciones: [],
  pagosNomina: [],
  anticipos: [],
  proveedores: [],
  gastos: [],
  contratos: [],
  ticketsSoporte: [],
  incidentes: [],
  tareas: [],
  paises: PAISES_INICIALES,
  atencionClinicas: [],
  llamadas: [],
  plantillas: [],
  guias: [],
  publicaciones: [],
  campanas: [],
  ideasMarketing: [],
  contactosRedes: [],
  presupuestosIA: [],
  consumosIA: [],
  pedidosLlamada: [],
};

type BaseLocal = {
  version: 1 | 2;
  colecciones: Colecciones;
  notificaciones: Notificacion[];
  sesiones: SesionPanel[];
  intentos: IntentoFallido[];
  admins: AdminUser[];
  claves: Record<string, string>; // email → hash
  planes: PlanConfig[];
  clinicas: Clinica[];
  demos: CuentaDemo[];
  configDemo: ConfigDemo;
  actividad: EventoActividad[];
  recuperaciones: { token: string; email: string; vence: number }[];
  /** Cupones (solo modo sin backend; con backend los guarda el servidor y Paddle) */
  cupones?: Cupon[];
  /** Avisos a las clínicas (solo modo sin backend) */
  avisosClinicas?: AvisoClinica[];
};

// v2: el portal arranca sin datos de ejemplo; se descartan los guardados de versiones anteriores.
const KEY = "cloud-esther-admin:datos:v2";
let base: BaseLocal | null = null;

async function hash(texto: string) {
  const datos = new TextEncoder().encode(`cloud-esther-admin:${texto}`);
  // Desde el celular por la IP de la red local (http) el navegador no habilita crypto.subtle:
  // en ese caso se usa un resumen local simple (solo modo demo; el backend valida de verdad).
  if (typeof crypto === "undefined" || !crypto.subtle) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (const b of datos) {
      h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ b, 0x85ebca6b) >>> 0;
    }
    return `local-${h1.toString(16)}${h2.toString(16)}`;
  }
  const digest = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function db(): Promise<BaseLocal> {
  if (base) return base;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    if (raw) {
      const guardada = JSON.parse(raw) as BaseLocal;
      // Datos guardados antes de los módulos internos: se agregan sin perder lo cargado.
      base = {
        ...guardada,
        version: 2,
        colecciones: {
          ...COLECCIONES_INICIALES,
          ...(guardada.colecciones ?? {}),
          // Países nuevos del catálogo (sin pisar los que ya editó el dueño).
          paises: completarPaises(guardada.colecciones?.paises ?? PAISES_INICIALES),
        },
        notificaciones: guardada.notificaciones ?? [],
        sesiones: guardada.sesiones ?? [],
        intentos: guardada.intentos ?? [],
        configDemo: guardada.configDemo ?? CONFIG_DEMO_INICIAL,
      };
      return base;
    }
  } catch {
    /* se regenera */
  }
  const claves: Record<string, string> = {};
  for (const [email, clave] of Object.entries(CLAVES_PRUEBA)) claves[email] = await hash(clave);
  // El portal de Administración arranca igual que producción: SIN datos ficticios.
  // Solo se conserva lo mínimo para iniciar sesión (admins + claves) y la configuración
  // real (planes). Las listas de empresas, demos, auditoría, notificaciones, sesiones e
  // intentos empiezan vacías y se llenan con datos reales a medida que ocurren.
  base = {
    version: 2,
    colecciones: COLECCIONES_INICIALES,
    notificaciones: [],
    sesiones: [],
    intentos: [],
    admins: ADMINS_INICIALES,
    claves,
    planes: PLANES_INICIALES,
    clinicas: [],
    demos: [],
    configDemo: CONFIG_DEMO_INICIAL,
    actividad: [],
    recuperaciones: [],
  };
  guardar();
  return base;
}

function guardar() {
  try {
    if (base) window.localStorage.setItem(KEY, JSON.stringify(base));
  } catch {
    /* sin almacenamiento */
  }
}

/** Copia para que las pantallas nunca compartan objetos con la base local. */
const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const espera = () => new Promise((r) => setTimeout(r, 250));
const nuevoId = (p: string) =>
  `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function registrar(accion: string, tipo: EventoActividad["tipo"]) {
  const b = await db();
  const actor = leerSesion()?.usuario.nombre ?? "Sistema";
  b.actividad = [
    { id: nuevoId("a"), fecha: new Date().toISOString(), actor, accion, tipo },
    ...b.actividad,
  ].slice(0, 300);
  guardar();
}

/** Borra los datos de ejemplo guardados en este navegador (vuelven los iniciales). */
export function reiniciarDatosEjemplo() {
  base = null;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* sin almacenamiento */
  }
}

/* ───────────── Autenticación ───────────── */

// Resultado del primer paso del ingreso (correo + contraseña):
//  * ok        → modo demo (sin backend): entra directo, no hay 2FA.
//  * 2fa_alta  → con backend, primera vez: hay que configurar el 2FA (QR/secreto).
//  * 2fa_codigo → con backend, ya lo tiene: solo falta el código del momento.
export type InicioSesionResultado =
  | { estado: "ok"; sesion: SesionAdmin }
  | { estado: "2fa_alta"; desafio: string; secreto: string; otpauth: string }
  | { estado: "2fa_codigo"; desafio: string };

export async function iniciarSesionAdmin(email: string, clave: string): Promise<InicioSesionResultado> {
  const correo = email.trim().toLowerCase();
  if (CON_BACKEND) {
    // El backend NO devuelve sesión acá: devuelve el estado del 2FA.
    return http<Exclude<InicioSesionResultado, { estado: "ok" }>>("POST", "/admin/auth/login", {
      email: correo,
      clave,
    });
  }
  await espera();
  const b = await db();
  const usuario = b.admins.find((a) => a.email === correo);
  const fallo = (motivo: string) => {
    b.intentos = [
      {
        id: nuevoId("int"),
        fecha: new Date().toISOString(),
        email: correo,
        motivo,
        ...dispositivo(),
      },
      ...b.intentos,
    ].slice(0, 300);
    guardar();
  };
  if (!usuario || b.claves[correo] !== (await hash(clave))) {
    fallo(usuario ? "Contraseña incorrecta" : "Correo sin acceso al panel");
    throw new ErrorApi("El correo o la contraseña no son correctos.");
  }
  if (!usuario.activo) {
    fallo("Acceso desactivado");
    throw new ErrorApi("Tu acceso está desactivado. Hablá con el Dueño.");
  }
  usuario.ultimoAcceso = new Date().toISOString();
  const token = nuevoId("local");
  b.sesiones = [
    {
      id: token,
      usuario: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      inicio: usuario.ultimoAcceso,
      ultimaActividad: usuario.ultimoAcceso,
      fin: null,
      cierre: null,
      ...dispositivo(),
    },
    ...b.sesiones,
  ].slice(0, 500);
  guardar();
  const sesion: SesionAdmin = { usuario, token, inicio: usuario.ultimoAcceso };
  await registrar("Ingresó al panel", "acceso");
  return { estado: "ok", sesion };
}

// 2FA — paso 2, primera vez: confirma el código del QR, activa el 2FA y entra.
// Devuelve también los códigos de recuperación (se muestran UNA sola vez).
export async function completar2faAlta(
  desafio: string,
  codigo: string,
): Promise<{ sesion: SesionAdmin; codigosRecuperacion: string[] }> {
  const r = await http<SesionAdmin & { codigosRecuperacion: string[] }>("POST", "/admin/auth/2fa/alta", {
    desafio,
    codigo,
  });
  const { codigosRecuperacion, ...sesion } = r;
  return { sesion, codigosRecuperacion };
}

// 2FA — paso 2, de siempre: verifica el código (o uno de recuperación) y entra.
export async function completar2faCodigo(desafio: string, codigo: string): Promise<SesionAdmin> {
  return http<SesionAdmin>("POST", "/admin/auth/2fa/codigo", { desafio, codigo });
}

// El Dueño reinicia el 2FA de una persona que perdió el teléfono.
export async function reiniciar2faAdmin(id: string): Promise<void> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http<void>("POST", `/admin/auth/2fa/reset/${id}`, {});
}

/* Mi verificación en dos pasos (Mi perfil): celular nuevo y códigos de recuperación nuevos */
export type EstadoMi2fa = { activa: boolean; desde: string | null; codigosRestantes: number };
export async function verMi2fa(): Promise<EstadoMi2fa> {
  if (!CON_BACKEND) return { activa: true, desde: null, codigosRestantes: 8 };
  return http("GET", "/admin/auth/2fa");
}
export async function iniciarCelularNuevo(clave: string): Promise<{ secreto: string; uri: string }> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http("POST", "/admin/auth/2fa/celular-nuevo", { clave });
}
export async function confirmarCelularNuevo(codigo: string): Promise<{ codigosRecuperacion: string[] }> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http("POST", "/admin/auth/2fa/celular-nuevo/confirmar", { codigo });
}
export async function codigosRecuperacionNuevos(clave: string): Promise<{ codigosRecuperacion: string[] }> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http("POST", "/admin/auth/2fa/codigos-nuevos", { clave });
}
/** Una persona de una clínica perdió el celular y sus códigos: soporte le quita el 2.º paso. */
export async function quitarDosPasosClinica(d: { id: string; email: string; motivo: string }): Promise<{ persona: string }> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http("POST", `/admin/clinicas/${d.id}/quitar-dos-pasos`, { email: d.email, motivo: d.motivo });
}

/** Devuelve el enlace solo en modo sin backend (para poder probar sin correo). */
/** Mis datos y permisos de ahora (si el Dueño cambió mis permisos, se ven al instante). */
export async function obtenerMiUsuario(): Promise<AdminUser | null> {
  if (!CON_BACKEND) return null;
  return http<AdminUser>("GET", "/admin/auth/sesion");
}

export async function solicitarRecuperacion(email: string): Promise<{ enlacePrueba?: string }> {
  const correo = email.trim().toLowerCase();
  if (CON_BACKEND) {
    await http("POST", "/admin/auth/recuperar", { email: correo });
    return {};
  }
  await espera();
  const b = await db();
  // Por seguridad la respuesta es la misma exista o no el correo.
  if (!b.admins.some((a) => a.email === correo)) return {};
  const token = nuevoId("rec") + nuevoId("x");
  b.recuperaciones = [
    ...b.recuperaciones.filter((r) => r.email !== correo),
    { token, email: correo, vence: Date.now() + 30 * 60 * 1000 },
  ];
  guardar();
  return { enlacePrueba: `/admin/restablecer?token=${token}` };
}

export async function restablecerClave(token: string, clave: string) {
  if (CON_BACKEND) return http<void>("POST", "/admin/auth/restablecer", { token, clave });
  await espera();
  const b = await db();
  const rec = b.recuperaciones.find((r) => r.token === token);
  if (!rec || rec.vence < Date.now())
    throw new ErrorApi("El enlace venció o ya se usó. Pedí uno nuevo.");
  b.claves[rec.email] = await hash(clave);
  b.recuperaciones = b.recuperaciones.filter((r) => r.token !== token);
  guardar();
}

export async function cambiarClave(actual: string, nueva: string) {
  if (CON_BACKEND) return http<void>("POST", "/admin/auth/cambiar-clave", { actual, nueva });
  await espera();
  const b = await db();
  const email = leerSesion()?.usuario.email ?? "";
  if (b.claves[email] !== (await hash(actual)))
    throw new ErrorApi("La contraseña actual no es correcta.");
  b.claves[email] = await hash(nueva);
  guardar();
  await registrar("Cambió su contraseña", "acceso");
}

/** Reglas mínimas de contraseña (las mismas que debe validar el backend). */
export function problemaClave(clave: string): string | null {
  if (clave.length < 10) return "Usá al menos 10 caracteres.";
  if (!/[A-Z]/.test(clave) || !/[a-z]/.test(clave)) return "Combiná mayúsculas y minúsculas.";
  if (!/[0-9]/.test(clave)) return "Agregá al menos un número.";
  return null;
}

export async function actualizarPerfil(datos: { nombre: string; telefono: string }) {
  if (CON_BACKEND) return http<AdminUser>("PATCH", "/admin/perfil", datos);
  await espera();
  const b = await db();
  const id = leerSesion()?.usuario.id;
  const u = b.admins.find((a) => a.id === id);
  if (!u) throw new ErrorApi("No se encontró tu usuario.");
  Object.assign(u, datos);
  guardar();
  return copia(u);
}

/** Mi perfil: cuánto tiempo sin usar el panel hasta que se cierra la sesión (5 min a 12 h). */
export async function guardarInactividad(minutos: number) {
  if (CON_BACKEND) return http<AdminUser>("PUT", "/admin/perfil/inactividad", { minutos });
  await espera();
  const b = await db();
  const id = leerSesion()?.usuario.id;
  const u = b.admins.find((a) => a.id === id);
  if (!u) throw new ErrorApi("No se encontró tu usuario.");
  if (u.inactividadMaxMinutos && u.rol !== "owner" && minutos > u.inactividadMaxMinutos)
    throw new ErrorApi("Tu máximo lo fija el Dueño desde Equipo y accesos.");
  u.inactividadMinutos = minutos;
  guardar();
  return copia(u);
}

/* ───────────── Equipo interno ───────────── */

export async function obtenerEquipo(): Promise<AdminUser[]> {
  if (CON_BACKEND) return http("GET", "/admin/equipo");
  return copia((await db()).admins);
}

export async function invitarAdmin(datos: {
  nombre: string;
  email: string;
  rol: AdminRole;
  permisos?: Permiso[];
}): Promise<{ usuario: AdminUser; clavePrueba?: string }> {
  if (CON_BACKEND) return { usuario: await http<AdminUser>("POST", "/admin/equipo", datos) };
  await espera();
  const b = await db();
  const email = datos.email.trim().toLowerCase();
  if (b.admins.some((a) => a.email === email))
    throw new ErrorApi("Ese correo ya tiene acceso al panel.");
  const usuario: AdminUser = {
    id: nuevoId("adm"),
    nombre: datos.nombre.trim(),
    email,
    telefono: "",
    rol: datos.rol,
    activo: true,
    ultimoAcceso: null,
    creado: new Date().toISOString(),
  };
  const clavePrueba = `Temporal${Math.floor(1000 + Math.random() * 9000)}`;
  b.admins = [...b.admins, usuario];
  b.claves[email] = await hash(clavePrueba);
  guardar();
  await registrar(`Dio acceso a ${usuario.nombre}`, "equipo");
  return { usuario, clavePrueba };
}

export async function actualizarAdmin(
  id: string,
  cambios: { rol?: AdminRole; activo?: boolean; permisos?: Permiso[]; inactividadMaxMinutos?: number | null },
) {
  if (CON_BACKEND) return http<AdminUser>("PATCH", `/admin/equipo/${id}`, cambios);
  await espera();
  const b = await db();
  const u = b.admins.find((a) => a.id === id);
  if (!u) throw new ErrorApi("Usuario no encontrado.");
  if (u.rol === "owner" && cambios.activo === false)
    throw new ErrorApi("No se puede desactivar al Dueño.");
  Object.assign(u, cambios);
  if (cambios.inactividadMaxMinutos && (u.inactividadMinutos ?? 30) > cambios.inactividadMaxMinutos)
    u.inactividadMinutos = cambios.inactividadMaxMinutos;
  guardar();
  await registrar(
    cambios.activo === false
      ? `Quitó el acceso de ${u.nombre}`
      : `Actualizó el acceso de ${u.nombre}`,
    "equipo",
  );
  return u;
}

/* ───────────── Auditoría de sesiones del panel ───────────── */

/** Dispositivo y navegador aproximados (la IP la informa el backend). */
function dispositivo() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const navegador = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Otro";
  const tipo = /Mobi|Android|iPhone/.test(ua) ? "Celular" : "Computadora";
  const so = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return { dispositivo: so ? `${tipo} · ${so}` : tipo, navegador };
}

/** Cierre de sesión (manual o por inactividad). TODO backend: POST /admin/auth/logout. */
export async function registrarSalida(motivo: "Manual" | "Inactividad") {
  const token = leerSesion()?.token;
  if (CON_BACKEND) return http<void>("POST", "/admin/auth/logout", { motivo });
  const b = await db();
  const s = b.sesiones.find((x) => x.id === token);
  if (s && !s.fin) {
    s.fin = new Date().toISOString();
    s.cierre = motivo;
    guardar();
    await registrar(
      motivo === "Manual" ? "Cerró sesión" : "Sesión cerrada por inactividad",
      "acceso",
    );
  }
}

/** Última actividad de la sesión abierta (se llama cada tanto mientras se usa el panel). */
export async function marcarActividadSesion() {
  if (CON_BACKEND) return;
  const token = leerSesion()?.token;
  const b = await db();
  const s = b.sesiones.find((x) => x.id === token);
  if (s && !s.fin) {
    s.ultimaActividad = new Date().toISOString();
    guardar();
  }
}

/** Agrega la sección visitada a la sesión abierta (módulo utilizado). TODO backend: lo registra
 *  el servidor con cada pedido autenticado. */
export async function registrarSeccionSesion(seccion: string) {
  if (CON_BACKEND) return;
  const token = leerSesion()?.token;
  const b = await db();
  const s = b.sesiones.find((x) => x.id === token);
  if (!s || s.fin) return;
  const previas = s.secciones ?? [];
  if (!previas.includes(seccion)) {
    s.secciones = [...previas, seccion].slice(-40);
    guardar();
  }
}

export async function obtenerSesiones(): Promise<SesionPanel[]> {
  if (CON_BACKEND) return http("GET", "/admin/auditoria/sesiones");
  return copia((await db()).sesiones);
}

export async function obtenerIntentos(): Promise<IntentoFallido[]> {
  if (CON_BACKEND) return http("GET", "/admin/auditoria/intentos");
  return copia((await db()).intentos);
}

/* ───────────── Notificaciones ───────────── */

export async function obtenerNotificaciones(): Promise<Notificacion[]> {
  if (CON_BACKEND) return http("GET", "/admin/notificaciones");
  return copia((await db()).notificaciones);
}

export async function actualizarNotificaciones(
  ids: string[] | "todas",
  cambios: Partial<Pick<Notificacion, "leida" | "archivada">>,
) {
  if (CON_BACKEND) return http<void>("PATCH", "/admin/notificaciones", { ids, cambios });
  const b = await db();
  b.notificaciones = b.notificaciones.map((n) =>
    ids === "todas" || ids.includes(n.id) ? { ...n, ...cambios } : n,
  );
  guardar();
}

/* ───────────── Capacidad extra de una clínica (Dueño y Socio) ───────────── */

export async function ponerCapacidadExtra(a: {
  id: string;
  pacientes: number;
  usuarios: number;
  sucursales: number;
  precioMensual: number | null;
  nota: string;
}): Promise<void> {
  if (!CON_BACKEND) throw new ErrorApi("La capacidad extra se carga con el servidor conectado.");
  const { id, ...cuerpo } = a;
  return http("PUT", `/admin/clinicas/${id}/capacidad`, cuerpo);
}

/* ───────────── Precios de módulos adicionales (USD por mes) ───────────── */

/** Guarda el precio en el servidor (null = sin precio). Sin servidor no hace nada (queda local). */
export async function guardarPrecioModuloServidor(modulo: string, precio: number | null): Promise<void> {
  if (!CON_BACKEND) return;
  return http("PUT", `/admin/modulos/precios/${encodeURIComponent(modulo)}`, { precio });
}

/* ───────────── Estado del sistema ───────────── */

export async function obtenerEstadoSistema(nuevo = false): Promise<EstadoSistema | null> {
  // Sin servidor no hay nada que revisar (los datos de ejemplo viven en este navegador)
  if (!CON_BACKEND) return null;
  return http("GET", `/admin/sistema${nuevo ? "?nuevo=1" : ""}`);
}

export async function obtenerRespaldos(): Promise<Respaldo[]> {
  if (!CON_BACKEND) return [];
  return http("GET", "/admin/sistema/respaldos");
}

export async function anotarRespaldo(r: { fecha: string; donde: string; nota: string }): Promise<Respaldo> {
  if (!CON_BACKEND) throw new ErrorApi("Los respaldos se anotan con el servidor conectado.");
  return http("POST", "/admin/sistema/respaldos", r);
}

/** Hace ya un respaldo completo de la base (cifrado, en Cloudinary) y lo comprueba. */
export async function respaldarAhora(_: void): Promise<{ carpeta: string; partes: number; bytes: number; filas: number; tablas: number; borrados: number }> {
  if (!CON_BACKEND) throw new ErrorApi("Los respaldos se hacen con el servidor conectado.");
  return http("POST", "/admin/sistema/respaldos/ahora", {});
}

/* ───────────── Conexiones de Cloud Esther (solo el Dueño): ARCA y Meta ───────────── */
export type AmbienteArca = "homologacion" | "produccion";
export type Conexiones = {
  arca: {
    datos: {
      cuit: string;
      organizacion: string;
      alias: string;
      activo: AmbienteArca;
      ambientes: Record<AmbienteArca, { csr: string | null; generado: string | null; certificado: boolean; vence: string | null; sujeto: string | null }>;
    } | null;
    /** De dónde sale el certificado en uso: el panel, las variables de Render o ninguno. */
    enUso: "panel" | "render" | "ninguno";
    ambienteEnUso: AmbienteArca | null;
    cuitEnUso: string | null;
  };
  meta: { configurada: boolean; appId: string; configId: string; secreto: string; verifyToken: string; webhookUrl: string };
};
const sinServidor = () => {
  throw new ErrorApi("Las conexiones se configuran con el servidor conectado.");
};
export async function verConexiones(): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("GET", "/admin/conexiones");
}
export async function guardarDatosArcaCE(d: { cuit: string; organizacion: string; alias: string }): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("PUT", "/admin/conexiones/arca", d);
}
export async function generarPedidoArca(d: { ambiente: AmbienteArca }): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("POST", "/admin/conexiones/arca/pedido", d);
}
export async function subirCertificadoArca(d: { ambiente: AmbienteArca; certificado: string }): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("POST", "/admin/conexiones/arca/certificado", d);
}
export async function cambiarAmbienteArca(d: { ambiente: AmbienteArca }): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("PUT", "/admin/conexiones/arca/activo", d);
}
export async function probarArcaCE(_: void): Promise<{ ok: true; paseHasta: string; ambiente: AmbienteArca }> {
  if (!CON_BACKEND) return sinServidor();
  return http("POST", "/admin/conexiones/arca/probar", {});
}
export async function guardarAppMeta(d: { appId: string; configId: string; appSecret?: string }): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("PUT", "/admin/conexiones/meta", d);
}
export async function quitarAppMeta(_: void): Promise<Conexiones> {
  if (!CON_BACKEND) return sinServidor();
  return http("DELETE", "/admin/conexiones/meta");
}

/* ───────────── Avisos a las clínicas ───────────── */

export async function obtenerAvisosClinicas(): Promise<AvisoClinica[]> {
  if (CON_BACKEND) return http("GET", "/admin/avisos-clinicas");
  return copia((await db()).avisosClinicas ?? []);
}

export async function crearAvisoClinica(a: NuevoAvisoClinica): Promise<AvisoClinica> {
  if (CON_BACKEND) return http("POST", "/admin/avisos-clinicas", a);
  const b = await db();
  const nuevo: AvisoClinica = {
    ...a,
    id: crypto.randomUUID(),
    desde: a.desde ?? new Date().toISOString(),
    activo: true,
    creadoPor: "Equipo",
    creado: new Date().toISOString(),
  };
  b.avisosClinicas = [nuevo, ...(b.avisosClinicas ?? [])];
  guardar();
  return copia(nuevo);
}

export async function cambiarAvisoClinica(a: { id: string; activo: boolean }): Promise<AvisoClinica> {
  if (CON_BACKEND) return http("PATCH", `/admin/avisos-clinicas/${a.id}`, { activo: a.activo });
  const b = await db();
  const x = (b.avisosClinicas ?? []).find((v) => v.id === a.id);
  if (!x) throw new ErrorApi("Aviso no encontrado.");
  x.activo = a.activo;
  guardar();
  return copia(x);
}

/* ───────────── Soporte: «entrar como» una clínica (solo lectura) ───────────── */

export type AccesoSoporte = { token: string; slug: string; clinica: string; vence: string };

export async function entrarComoSoporte(a: { id: string; motivo: string }): Promise<AccesoSoporte> {
  if (!CON_BACKEND)
    throw new ErrorApi("«Entrar como» necesita el servidor: con datos de ejemplo no hay clínica real para ver.");
  return http("POST", `/admin/clinicas/${a.id}/soporte`, { motivo: a.motivo });
}

/* ───────────── Cupones de descuento ───────────── */

export async function obtenerCupones(): Promise<Cupon[]> {
  if (CON_BACKEND) return http("GET", "/admin/cupones");
  return copia((await db()).cupones ?? []);
}

export async function crearCupon(c: NuevoCupon): Promise<Cupon> {
  if (CON_BACKEND) return http("POST", "/admin/cupones", c);
  const b = await db();
  const codigo = c.codigo.trim().toUpperCase();
  if ((b.cupones ?? []).some((x) => x.codigo === codigo))
    throw new ErrorApi(`Ya existe un cupón con el código ${codigo}.`);
  const nuevo: Cupon = {
    ...c,
    codigo,
    id: crypto.randomUUID(),
    usos: 0,
    activo: true,
    creado: new Date().toISOString(),
  };
  b.cupones = [nuevo, ...(b.cupones ?? [])];
  guardar();
  return copia(nuevo);
}

export async function cambiarCupon(a: { id: string; activo: boolean }): Promise<Cupon> {
  if (CON_BACKEND) return http("PATCH", `/admin/cupones/${a.id}`, { activo: a.activo });
  const b = await db();
  const c = (b.cupones ?? []).find((x) => x.id === a.id);
  if (!c) throw new ErrorApi("Cupón no encontrado.");
  c.activo = a.activo;
  guardar();
  return copia(c);
}

/* Preferencias de notificaciones (cada persona las suyas) */
const CATEGORIAS_NOTIF = ["Clínicas", "Suscripciones", "Pagos", "Comercial", "Soporte", "Seguridad", "Sistema"] as const;
export const PREFERENCIAS_INICIALES: PreferenciasNotificaciones = {
  categorias: Object.fromEntries(
    CATEGORIAS_NOTIF.map((c) => [c, { panel: true, correo: c === "Seguridad", push: true }]),
  ) as PreferenciasNotificaciones["categorias"],
  soloImportantes: false,
};
const CLAVE_PREFS_LOCAL = "cloud-esther-admin:preferencias-notificaciones";

export async function obtenerPreferencias(): Promise<EstadoPreferencias> {
  if (CON_BACKEND) return http("GET", "/admin/notificaciones/preferencias");
  let preferencias = PREFERENCIAS_INICIALES;
  try {
    const raw = window.localStorage.getItem(CLAVE_PREFS_LOCAL);
    if (raw) preferencias = JSON.parse(raw) as PreferenciasNotificaciones;
  } catch {
    /* lo de siempre */
  }
  return { preferencias, push: { disponible: false, clavePublica: null, dispositivos: 0 } };
}

export async function guardarPreferencias(p: PreferenciasNotificaciones): Promise<PreferenciasNotificaciones> {
  if (CON_BACKEND) return http("PUT", "/admin/notificaciones/preferencias", p);
  try {
    window.localStorage.setItem(CLAVE_PREFS_LOCAL, JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
  return p;
}

export async function registrarPush(sub: PushSubscriptionJSON): Promise<{ dispositivos: number }> {
  return http("POST", "/admin/notificaciones/push", sub);
}

export async function quitarPush(endpoint: string): Promise<void> {
  if (!CON_BACKEND) return;
  return http("POST", "/admin/notificaciones/push/quitar", { endpoint });
}

export async function probarNotificaciones(): Promise<{ correo: boolean; push: number }> {
  if (!CON_BACKEND) throw new ErrorApi("La prueba necesita el servidor conectado.");
  return http("POST", "/admin/notificaciones/probar", {});
}

/** Elimina notificaciones para todo el equipo (solo el Dueño). */
export async function eliminarNotificaciones(ids: string[] | "todas") {
  if (CON_BACKEND)
    return http<{ eliminadas: number }>("POST", "/admin/notificaciones/eliminar", { ids });
  const b = await db();
  const antes = b.notificaciones.length;
  b.notificaciones = b.notificaciones.filter((n) => ids !== "todas" && !ids.includes(n.id));
  guardar();
  return { eliminadas: antes - b.notificaciones.length };
}

/* ───────────── Módulos internos (CRUD genérico) ───────────── */

export async function listar<K extends keyof Colecciones>(k: K): Promise<Colecciones[K]> {
  if (CON_BACKEND) {
    const datos = await http<Colecciones[K]>("GET", `/admin/empresa/${k}`);
    // Países: se muestran también los de la lista base que todavía no se guardaron
    return (k === "paises" ? completarPaises(datos as PaisOperacion[]) : datos) as Colecciones[K];
  }
  return copia((await db()).colecciones[k]);
}

/** Crea o actualiza (por id). */
export async function guardarEn<K extends keyof Colecciones>(
  k: K,
  item: Colecciones[K][number],
  accion?: string,
) {
  if (CON_BACKEND)
    return http<Colecciones[K][number]>("PUT", `/admin/empresa/${k}/${item.id}`, item);
  await espera();
  const b = await db();
  const lista = b.colecciones[k] as Colecciones[K][number][];
  const existe = lista.some((x) => x.id === item.id);
  (b.colecciones[k] as Colecciones[K][number][]) = existe
    ? lista.map((x) => (x.id === item.id ? item : x))
    : [item, ...lista];
  guardar();
  if (accion) await registrar(accion, "sistema");
  return item;
}

export async function borrarDe<K extends keyof Colecciones>(k: K, id: string, accion?: string) {
  if (CON_BACKEND) return http<void>("DELETE", `/admin/empresa/${k}/${id}`);
  await espera();
  const b = await db();
  (b.colecciones[k] as { id: string }[]) = (b.colecciones[k] as { id: string }[]).filter(
    (x) => x.id !== id,
  );
  guardar();
  if (accion) await registrar(accion, "sistema");
}

export const nuevoIdLocal = nuevoId;

/** Número corto y único para casos y tickets (ej. «AT-K9F2QX»). No depende de cuántos hay:
 *  dos personas que crean uno al mismo tiempo no se pisan. */
export const nuevoNumero = (prefijo: string) =>
  `${prefijo}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

/* ───────────── Planes ───────────── */

/** El backend manda null cuando un plan no tiene límite; en el panel eso es Infinity. */
const sinLimite = (n: number | null) => (n === null ? Number.POSITIVE_INFINITY : n);
type PlanApi = Omit<PlanConfig, "sucursales" | "usuariosInternos" | "pacientesActivos"> & {
  sucursales: number | null;
  usuariosInternos: number | null;
  pacientesActivos: number | null;
};
function desdeApi(p: PlanApi): PlanConfig {
  return {
    ...p,
    sucursales: sinLimite(p.sucursales),
    usuariosInternos: sinLimite(p.usuariosInternos),
    pacientesActivos: sinLimite(p.pacientesActivos),
  };
}

export async function obtenerPlanes(): Promise<PlanConfig[]> {
  if (CON_BACKEND) return (await http<PlanApi[]>("GET", "/admin/planes")).map(desdeApi);
  // (al guardarse en el navegador, Infinity queda como null: se vuelve a convertir)
  return copia((await db()).planes).map((p) => desdeApi(p as PlanApi));
}

/** Guarda SOLO lo que cambió. Límites: null = sin límite. */
export async function guardarPlan(id: PlanId, cambios: CambiosPlan): Promise<PlanConfig> {
  if (CON_BACKEND) return desdeApi(await http<PlanApi>("PUT", `/admin/planes/${id}`, cambios));
  await espera();
  const b = await db();
  const p = b.planes.find((x) => x.id === id);
  if (!p) throw new ErrorApi("Plan no encontrado.");
  const { sucursales, usuariosInternos, pacientesActivos, ...resto } = cambios;
  Object.assign(p, resto);
  if (sucursales !== undefined) p.sucursales = sinLimite(sucursales);
  if (usuariosInternos !== undefined) p.usuariosInternos = sinLimite(usuariosInternos);
  if (pacientesActivos !== undefined) p.pacientesActivos = sinLimite(pacientesActivos);
  guardar();
  await registrar(`Actualizó el plan ${p.nombre}`, "plan");
  return desdeApi(copia(p) as PlanApi);
}

/* ───────────── Clínicas, demos y operación ───────────── */

export async function obtenerClinicas(): Promise<Clinica[]> {
  if (CON_BACKEND) return http("GET", "/admin/clinicas");
  return copia((await db()).clinicas);
}

/* ───────────── Contrataciones (Etapa 3b) ─────────────
   Solo con backend: sin servidor no llegan solicitudes al panel. */

const SOLO_CON_SERVIDOR = "Las contrataciones se manejan con el servidor conectado.";

export async function obtenerContrataciones(): Promise<Contratacion[]> {
  if (CON_BACKEND) return http("GET", "/admin/contrataciones");
  return [];
}

/** Facturación en línea (Paddle): cobros, suscripciones y reembolsos. Solo Dueño y Socio. */
export async function obtenerFacturacion(): Promise<Facturacion> {
  if (CON_BACKEND) return http("GET", "/admin/facturacion");
  return { pagosEnLinea: false, suscripciones: [], pagos: [], ajustes: [] };
}

/** Notas internas (Dueño, Socio y Secretaría). */
export async function guardarNotasContratacion(a: { id: string; notas: string }): Promise<Contratacion> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("PATCH", `/admin/contrataciones/${a.id}`, { notas: a.notas });
}

/** Historial: agregar una nota o una tarea pendiente (no se borran ni se editan). */
export async function agregarNotaContratacion(a: { id: string; texto: string; tarea: boolean }): Promise<Contratacion> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("POST", `/admin/contrataciones/${a.id}/notas`, { texto: a.texto, tarea: a.tarea });
}

/** Historial: marcar una tarea como hecha (queda quién y cuándo). */
export async function marcarTareaHecha(a: { id: string; notaId: string }): Promise<Contratacion> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("POST", `/admin/contrataciones/${a.id}/notas/${a.notaId}/hecha`, {});
}

/** ACTIVAR (Dueño, Socio y Secretaría): después de revisar y cobrar. Crea la clínica. */
export async function activarContratacion(a: {
  id: string;
  referenciaPago?: string;
}): Promise<Contratacion> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("POST", `/admin/contrataciones/${a.id}/activar`, {
    confirmo: true,
    ...(a.referenciaPago?.trim() ? { referenciaPago: a.referenciaPago.trim() } : {}),
  });
}

/** Etapa 8a: reenviar al Administrador de la clínica el enlace para crear su contraseña. */
export async function reenviarAccesoClinica(a: { id: string }): Promise<{ direccion: string }> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("POST", `/admin/contrataciones/${a.id}/reenviar-acceso`, {});
}

/** RECHAZAR (Dueño, Socio y Secretaría), con motivo. */
export async function rechazarContratacion(a: { id: string; motivo: string }): Promise<Contratacion> {
  if (!CON_BACKEND) throw new ErrorApi(SOLO_CON_SERVIDOR);
  return http("POST", `/admin/contrataciones/${a.id}/rechazar`, { motivo: a.motivo });
}

/** Montos del contrato de una clínica (tenant): monto inicial y monto mensual, en US$.
 *  null = sin definir. TODO backend: PATCH /admin/clinicas/:id/montos (solo Dueño). */
export async function guardarMontosClinica(a: {
  id: string;
  montoInicial: number | null;
  montoMensual: number | null;
}) {
  if (CON_BACKEND)
    return http<void>("PATCH", `/admin/clinicas/${a.id}/montos`, {
      montoInicial: a.montoInicial,
      montoMensual: a.montoMensual,
    });
  await espera();
  const b = await db();
  const c = b.clinicas.find((x) => x.id === a.id);
  if (!c) throw new Error("No se encontró la clínica.");
  c.montoInicial = a.montoInicial;
  c.importe = a.montoMensual;
  guardar();
  await registrar(`Actualizó los montos de ${c.nombre}`, "plan");
}

export async function enviarRecordatorioPago(id: string) {
  if (CON_BACKEND) return http<void>("POST", `/admin/clinicas/${id}/recordatorio`, {});
  await espera();
  const c = (await db()).clinicas.find((x) => x.id === id);
  await registrar(`Envió recordatorio de pago a ${c?.nombre ?? id}`, "pago");
}

export async function obtenerDemos(): Promise<CuentaDemo[]> {
  if (CON_BACKEND) return http("GET", "/admin/demos");
  return copia((await db()).demos);
}

/* ───────────── Papelera de demos (solo Dueño y Socio, con servidor) ───────────── */

export type DemoEnPapelera = {
  id: string;
  email: string;
  nombre: string;
  clinica: string;
  pais: string;
  registrado: string;
  enviadoPor: string;
  enviado: string;
  motivo: string;
  /** Unido a una contratación: no se puede eliminar definitivamente */
  conContratacion: boolean;
};
export type RegistroPapelera = {
  id: string;
  accion: "papelera" | "restaurar" | "eliminar";
  email: string;
  nombre: string;
  clinica: string;
  quien: string;
  motivo: string;
  fecha: string;
};
export type PapeleraDemos = { demos: DemoEnPapelera[]; registro: RegistroPapelera[] };
export type ResultadoPapelera = { hechos: number; omitidos: { id: string; motivo: string }[] };

const SIN_SERVIDOR_PAPELERA = "La papelera necesita el servidor conectado.";

export async function obtenerPapeleraDemos(): Promise<PapeleraDemos> {
  if (!CON_BACKEND) return { demos: [], registro: [] };
  return http<PapeleraDemos>("GET", "/admin/demos/papelera");
}
export async function moverDemosAPapelera(a: { ids: string[]; motivo?: string }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera", a);
}
export async function restaurarDemos(a: { ids: string[] }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera/restaurar", a);
}
export async function eliminarDemosDefinitivo(a: { ids: string[]; motivo?: string }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera/eliminar", a);
}
export async function vaciarPapeleraDemos(a: { motivo?: string }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera/vaciar", a);
}
/** Todos los demos de la lista a la papelera (sin límite) */
export async function moverTodosLosDemosAPapelera(a: { motivo?: string }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera/todos", a);
}
/** Eliminar TODOS los demos para siempre (los de la lista y los de la papelera), con registro */
export async function eliminarTodosLosDemos(a: { motivo?: string }): Promise<ResultadoPapelera> {
  if (!CON_BACKEND) throw new ErrorApi(SIN_SERVIDOR_PAPELERA);
  return http<ResultadoPapelera>("POST", "/admin/demos/papelera/eliminar-todo", a);
}

/** Con servidor, la configuración general es: tiempo de cada demo nuevo y aviso antes del cierre.
 *  (El tiempo de cada demo se maneja uno por uno con su reloj.) */
type ConfigDemoServidor = { minutosIniciales: number; avisoMinutos: number };

export async function obtenerConfigDemo(): Promise<ConfigDemo> {
  if (CON_BACKEND) {
    const c = await http<ConfigDemoServidor>("GET", "/admin/demo/config");
    return { limiteActivo: true, minutos: c.minutosIniciales, esperaMinutos: 0, avisoMinutos: c.avisoMinutos, exentos: [] };
  }
  return copia((await db()).configDemo);
}

export async function guardarConfigDemo(c: ConfigDemo, accion: string) {
  if (CON_BACKEND) {
    await http<ConfigDemoServidor>("PUT", "/admin/demo/config", {
      minutosIniciales: c.minutos,
      avisoMinutos: c.avisoMinutos,
    });
    return c;
  }
  await espera();
  const b = await db();
  b.configDemo = c;
  guardar();
  // El panel vive en la misma aplicación que el SaaS: sin backend, se aplica en este navegador.
  try {
    window.localStorage.setItem("cloud-esther:demo:config", JSON.stringify(c));
  } catch {
    /* sin almacenamiento */
  }
  await registrar(accion, "demo");
  return c;
}

export async function actualizarDemo(
  id: string,
  cambios: Partial<Pick<CuentaDemo, "estado" | "notas" | "responsable" | "responsableId">>,
) {
  if (CON_BACKEND) {
    // El servidor identifica al responsable por su id (no por el nombre)
    const { responsable: _nombre, ...resto } = cambios;
    return http<CuentaDemo>("PATCH", `/admin/demos/${id}`, resto);
  }
  await espera();
  const b = await db();
  const d = b.demos.find((x) => x.id === id);
  if (!d) throw new ErrorApi("Demo no encontrada.");
  Object.assign(d, cambios);
  guardar();
  if (cambios.estado)
    await registrar(`Marcó la demo de ${d.clinica} como «${cambios.estado}»`, "demo");
  return d;
}

/** Reloj de un demo (solo con servidor). sumar = darle X más · dejar = que le queden X (0 = terminar). */
export async function cambiarTiempoDemo(
  id: string,
  c: { modo: "sumar" | "dejar"; minutos: number; motivo?: string; solicitudId?: string },
): Promise<CuentaDemo> {
  if (!CON_BACKEND) throw new ErrorApi("El reloj de cada demo necesita el servidor conectado.");
  return http<CuentaDemo>("POST", `/admin/demos/${id}/tiempo`, c);
}

export async function obtenerHistorialTiempoDemo(id: string): Promise<CambioTiempoDemo[]> {
  if (!CON_BACKEND) return [];
  return http<CambioTiempoDemo[]>("GET", `/admin/demos/${id}/tiempo`);
}

export async function atenderPedidoDemo(id: string, solicitudId: string): Promise<CuentaDemo> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http<CuentaDemo>("PATCH", `/admin/demos/${id}/solicitudes/${solicitudId}`, {});
}

export async function denegarPedidoDemo(id: string, solicitudId: string, motivo?: string): Promise<CuentaDemo> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http<CuentaDemo>("PATCH", `/admin/demos/${id}/solicitudes/${solicitudId}`, {
    decision: "denegar",
    ...(motivo ? { motivo } : {}),
  });
}

/** Autorizar ingresos extra (opcional: respondiendo un pedido). */
export async function autorizarIngresosDemo(
  id: string,
  c: { cantidad: number; motivo?: string; solicitudId?: string },
): Promise<CuentaDemo> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http<CuentaDemo>("POST", `/admin/demos/${id}/ingresos`, c);
}

export async function revocarAutorizacionDemo(id: string, autorizacionId: string, motivo?: string): Promise<CuentaDemo> {
  if (!CON_BACKEND) throw new ErrorApi("Necesita el servidor conectado.");
  return http<CuentaDemo>("POST", `/admin/demos/${id}/ingresos/${autorizacionId}/revocar`, motivo ? { motivo } : {});
}

export async function obtenerActividad(): Promise<EventoActividad[]> {
  if (CON_BACKEND) return http("GET", "/admin/actividad");
  return copia((await db()).actividad);
}

export async function obtenerConsumoIA(): Promise<ConsumoIAMensual[]> {
  if (CON_BACKEND) return http("GET", "/admin/ia/mensual");
  // Sin datos de ejemplo: se llena con el consumo real.
  return [];
}

export async function obtenerCrecimiento(): Promise<
  { mes: string; nuevas: number; total: number }[]
> {
  if (CON_BACKEND) return http("GET", "/admin/clinicas/crecimiento");
  // Sin datos de ejemplo: se llena con el crecimiento real.
  return [];
}

/* ───────────── Borrar empresas de prueba (solo etapa de pruebas) ─────────────
   El servidor decide si está prendido (ALLOW_TEST_PURGE). En producción está apagado:
   «habilitado» viene en false y el panel ni muestra el botón. Sin backend, nunca aparece. */

export type EmpresaBorrada = {
  id: string;
  clinica: string;
  direccion: string;
  quien: string;
  motivo: string;
  fecha: string;
};

export async function verBorradoPruebas(): Promise<{ habilitado: boolean; registro: EmpresaBorrada[] }> {
  if (CON_BACKEND) return http("GET", "/admin/clinicas/borrado-pruebas");
  return { habilitado: false, registro: [] };
}

export async function borrarEmpresaPrueba(a: { id: string; confirmacion: string; motivo: string }) {
  if (!CON_BACKEND) throw new Error("Solo disponible con el servidor de pruebas.");
  return http<{ ok: true }>("POST", `/admin/clinicas/${a.id}/borrar-prueba`, {
    confirmacion: a.confirmacion,
    motivo: a.motivo,
  });
}
