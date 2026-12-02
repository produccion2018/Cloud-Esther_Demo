import { crearStorePorEmpresa, claveTenant } from "@/lib/cloud-esther/tenant-store";

/* Ubicación: src/lib/cloud-esther/portal-equipo-store.ts

   Portal del equipo (odontólogos, secretarias, asistentes y administración), por empresa:
   accesos con código, fichajes de entrada/salida, checklist diario del gabinete y actividad.
   El dueño lo monitorea desde Equipo → Portal del equipo.
   TODO backend: login del equipo con el usuario real (JWT con clinicId + rol + permisos). */

export type AccesoEquipo = {
  codigo: string;
  estado: "Activo" | "Revocado";
  ultimoIngreso?: string;
  ingresos: number;
};
export type Fichaje = {
  id: string;
  miembroId: string;
  fecha: string;
  entrada: string;
  salida?: string;
};
export type EventoEquipo = {
  id: string;
  fecha: string;
  miembroId: string;
  accion: string;
  detalle: string;
};

export const CHECKLIST_GABINETE = [
  "Esterilizar instrumental del turno",
  "Reponer guantes, barbijos y baberos",
  "Desinfectar sillón y superficies",
  "Preparar bandeja del primer paciente",
  "Revisar autoclave y registrar ciclo",
  "Controlar anestesia y descartables",
];

type Estado = {
  accesos: Record<string, AccesoEquipo>;
  fichajes: Fichaje[];
  checklist: Record<string, string[]>; // `${miembroId}:${fecha}` -> tareas hechas
  eventos: EventoEquipo[];
};

/** Código viejo, calculado a partir del integrante: ya no se usa para entrar (se reemplaza al azar). */
export function codigoInicial(miembroId: string) {
  let h = 0;
  for (const c of miembroId) h = (h * 31 + c.charCodeAt(0)) % 900000;
  return String(100000 + ((h * 7919 + 424242) % 900000));
}

export const storeEquipoPortal = crearStorePorEmpresa<Estado>(
  // Sin datos de ejemplo: el demo arranca vacío, igual que una clínica real.
  () => ({
    accesos: {},
    fichajes: [],
    checklist: {},
    eventos: [],
  }),
  { persistir: "portal-equipo" },
);

export function setEquipoPortal<K extends keyof Estado>(
  clave: K,
  fn: (prev: Estado[K]) => Estado[K],
) {
  const actual = storeEquipoPortal.leer();
  storeEquipoPortal.poner({ ...actual, [clave]: fn(actual[clave]) });
}

export function registrarEventoEquipo(miembroId: string, accion: string, detalle: string) {
  setEquipoPortal("eventos", (prev) =>
    [
      {
        id: `${Date.now()}-${Math.random()}`,
        fecha: new Date().toISOString(),
        miembroId,
        accion,
        detalle,
      },
      ...prev,
    ].slice(0, 300),
  );
}

/** Acceso del integrante; si no tiene y está activo, se crea con su código inicial. */
/** Código de 6 números al azar (no se puede adivinar a partir del integrante). */
export function codigoAlAzar(): string {
  const n = new Uint32Array(1);
  globalThis.crypto.getRandomValues(n);
  return String(100000 + ((n[0] ?? 0) % 900000));
}

/** Acceso del integrante al portal. Si no tenía, o tenía el código viejo calculable, se le da uno al azar. */
export function asegurarAcceso(miembroId: string): AccesoEquipo {
  const actual = storeEquipoPortal.leer().accesos[miembroId];
  if (actual && actual.codigo !== codigoInicial(miembroId)) return actual;
  const nuevo: AccesoEquipo = { estado: "Activo", ingresos: 0, ...actual, codigo: codigoAlAzar() };
  setEquipoPortal("accesos", (prev) => ({ ...prev, [miembroId]: nuevo }));
  return nuevo;
}

const CLAVE_SESION = "cloud-esther:portal-equipo:sesion";
export function leerSesionEquipo(): string | null {
  try {
    return sessionStorage.getItem(claveTenant(CLAVE_SESION));
  } catch {
    return null;
  }
}
export function guardarSesionEquipo(id: string | null) {
  try {
    if (id === null) sessionStorage.removeItem(claveTenant(CLAVE_SESION));
    else sessionStorage.setItem(claveTenant(CLAVE_SESION), id);
  } catch {
    /* sin almacenamiento */
  }
}
