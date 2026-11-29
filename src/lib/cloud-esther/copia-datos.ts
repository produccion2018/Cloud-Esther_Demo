import { pedirAClinica } from "@/lib/clinica/api";
import { clinicaReal } from "@/lib/clinica/modo-clinica";
import { claveLocalDeModulo } from "@/lib/cloud-esther/tenant-store";
import type { HojaExcel } from "@/components/cloud-esther/rrhh/excel";

/* Ubicación: src/lib/cloud-esther/copia-datos.ts
   COPIA DE TODOS LOS DATOS DE LA CLÍNICA en un Excel (una hoja por tema).
   Clínica real: se trae cada módulo del servidor (solo el Administrador puede leerlos todos).
   Demo: se lee lo que quedó guardado en este navegador.
   Las claves y contraseñas nunca salen en la copia. Las imágenes van como enlace (están en la nube). */

const MODULOS: [string, string][] = [
  ["pacientes", "Pacientes"],
  ["agenda", "Agenda"],
  ["registros", "Fichas"],
  ["odontograma", "Odontograma"],
  ["odontograma-historial", "Odontograma hist."],
  ["rayos-x", "Rayos X"],
  ["radiografias", "Radiografías"],
  ["simulador-sonrisa", "Simulador"],
  ["equipo", "Equipo"],
  ["comunicacion", "Comunicación"],
  ["mensajes-equipo", "Chat interno"],
  ["notificaciones", "Avisos"],
  ["marketing", "Marketing"],
  ["inventario", "Insumos"],
  ["laboratorios", "Laboratorios"],
  ["rrhh", "RRHH"],
  ["liquidaciones-profesionales", "Liquidaciones"],
  ["facturacion", "Facturación"],
  ["presupuestos-config", "Presupuestos"],
  ["finanzas", "Finanzas"],
  ["analitica", "Analítica"],
  ["automatizaciones-activas", "Automatizaciones"],
  ["agente-ia", "Agente IA"],
  ["ia", "Esther IA"],
  ["configuracion", "Configuración"],
  ["portal", "Portal paciente"],
  ["portal-equipo", "Portal equipo"],
  ["autorizaciones", "Autorizaciones"],
  ["modulos-extra", "Módulos extra"],
  ["multiempresa", "Multiempresa"],
];

const SECRETO = /token|secret|password|contrase|apikey|api_key|clave(api|privada|secreta)|llave/i;
const MAX_CELDA = 32_000;

type Celda = string | number;

function aCelda(k: string, v: unknown): Celda {
  if (v === null || v === undefined) return "";
  if (SECRETO.test(k) && v !== "") return "(oculto)";
  if (typeof v === "number") return Number.isFinite(v) ? v : "";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "string") return v.length > MAX_CELDA ? `${v.slice(0, MAX_CELDA)}…` : v;
  if (Array.isArray(v) && v.every((x) => x === null || ["string", "number", "boolean"].includes(typeof x)))
    return v.join(", ").slice(0, MAX_CELDA);
  const j = JSON.stringify(v, (kk, vv: unknown) => (kk && SECRETO.test(kk) && vv ? "(oculto)" : vv));
  return j.length > MAX_CELDA ? `${j.slice(0, MAX_CELDA)}…` : j;
}

const esObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Una lista de cosas → filas (una columna por campo). */
function hojaDeLista(nombre: string, lista: unknown[], idCol?: string): HojaExcel | null {
  const filas: Record<string, Celda>[] = [];
  const cols: string[] = [];
  const ver = new Set<string>();
  const col = (k: string) => {
    if (!ver.has(k)) {
      ver.add(k);
      cols.push(k);
    }
  };
  if (idCol) col(idCol);
  for (const it of lista) {
    if (esObj(it)) {
      const f: Record<string, Celda> = {};
      for (const [k, v] of Object.entries(it)) {
        col(k);
        f[k] = aCelda(k, v);
      }
      filas.push(f);
    } else {
      col("valor");
      filas.push({ valor: aCelda("valor", it) });
    }
  }
  if (!filas.length) return null;
  return {
    nombre,
    columnas: cols.map((c) => ({ titulo: c, clave: c, ancho: Math.min(40, Math.max(12, c.length + 4)) })),
    filas,
  };
}

/** Un módulo → sus hojas. */
function hojasDeModulo(etiqueta: string, datos: unknown): HojaExcel[] {
  if (Array.isArray(datos)) {
    const h = hojaDeLista(etiqueta, datos);
    return h ? [h] : [];
  }
  if (!esObj(datos)) return [];
  const hojas: HojaExcel[] = [];
  const sueltos: { campo: string; valor: Celda }[] = [];
  const listas = Object.entries(datos).filter(
    ([, v]) => (Array.isArray(v) && v.length) || (esObj(v) && Object.keys(v).length && Object.values(v).every(esObj)),
  );
  for (const [k, v] of Object.entries(datos)) {
    const nombre = listas.length === 1 ? etiqueta : `${etiqueta} - ${k}`;
    if (Array.isArray(v)) {
      if (!v.length) continue;
      const h = hojaDeLista(nombre, v);
      if (h) hojas.push(h);
    } else if (esObj(v) && Object.keys(v).length && Object.values(v).every(esObj)) {
      // Un objeto por id (ej.: la ficha de cada paciente)
      const h = hojaDeLista(nombre, Object.entries(v).map(([id, x]) => ({ id, ...(x as object) })), "id");
      if (h) hojas.push(h);
    } else if (v !== null && v !== undefined && v !== "" && !(esObj(v) && !Object.keys(v).length)) {
      sueltos.push({ campo: k, valor: aCelda(k, v) });
    }
  }
  // Módulo que es directamente «un objeto por id» (sin listas adentro)
  if (!hojas.length && !sueltos.length) return [];
  if (sueltos.length)
    hojas.push({
      nombre: `${etiqueta} - datos`,
      columnas: [
        { titulo: "Campo", clave: "campo", ancho: 28 },
        { titulo: "Valor", clave: "valor", ancho: 80 },
      ],
      filas: sueltos,
    });
  return hojas;
}

async function leerModulo(clave: string): Promise<unknown> {
  const real = clinicaReal();
  if (!real) {
    try {
      const raw = window.localStorage.getItem(claveLocalDeModulo(clave));
      return raw ? (JSON.parse(raw) as unknown) : null;
    } catch {
      return null;
    }
  }
  try {
    const r = await pedirAClinica<{ datos: unknown }>(real.slug, "GET", `/datos/${clave}`);
    return r?.datos ?? null;
  } catch {
    return null; // todavía no hay datos (o no corresponde a su plan)
  }
}

/** Nombres de hoja de Excel: hasta 31 letras, sin []:*?/\ y sin repetir. */
function nombresValidos(hojas: HojaExcel[]) {
  const usados = new Set<string>();
  for (const h of hojas) {
    let base = h.nombre.replace(/[[\]:*?/\\]/g, " ").slice(0, 31).trim() || "Hoja";
    let n = 2;
    let nombre = base;
    while (usados.has(nombre.toLowerCase())) {
      const suf = ` (${n++})`;
      nombre = base.slice(0, 31 - suf.length) + suf;
    }
    usados.add(nombre.toLowerCase());
    h.nombre = nombre;
    base = nombre;
  }
}

export type ResultadoCopia = { hojas: number; filas: number; archivo: string };

export async function descargarCopiaCompleta(opciones: {
  clinica: string;
  por: string;
  extras?: { etiqueta: string; datos: unknown }[];
  alAvanzar?: (texto: string) => void;
}): Promise<ResultadoCopia> {
  const hojas: HojaExcel[] = [];
  for (const e of opciones.extras ?? []) hojas.push(...hojasDeModulo(e.etiqueta, e.datos));
  for (const [clave, etiqueta] of MODULOS) {
    opciones.alAvanzar?.(etiqueta);
    const datos = await leerModulo(clave);
    if (datos) hojas.push(...hojasDeModulo(etiqueta, datos));
  }
  nombresValidos(hojas);
  const filas = hojas.reduce((t, h) => t + h.filas.length, 0);
  const ahora = new Date();
  const indice: HojaExcel = {
    nombre: "Índice",
    nota: `Copia de ${opciones.clinica || "la clínica"} · ${ahora.toLocaleString("es-AR")} · descargada por ${opciones.por}. Las imágenes y archivos están en la nube: acá va su enlace.`,
    columnas: [
      { titulo: "Hoja", clave: "hoja", ancho: 34 },
      { titulo: "Filas", clave: "filas", ancho: 10 },
    ],
    filas: hojas.length
      ? hojas.map((h) => ({ hoja: h.nombre, filas: h.filas.length }))
      : [{ hoja: "Todavía no hay datos cargados", filas: 0 }],
  };
  const { descargarExcel } = await import("@/components/cloud-esther/rrhh/excel");
  const slug = (opciones.clinica || "clinica")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const archivo = `cloud-esther-${slug}-${ahora.toISOString().slice(0, 10)}.xlsx`;
  await descargarExcel(archivo, [indice, ...hojas]);
  return { hojas: hojas.length, filas, archivo };
}
