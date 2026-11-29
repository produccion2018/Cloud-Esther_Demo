/* Ubicación: src/lib/cloud-esther/feriados-pais.ts
   FERIADOS NACIONALES de cada país donde se vende Cloud Esther, calculados para cualquier año
   (fijos, los que dependen de Semana Santa y los que se pasan al lunes por ley).
   Algunos países mueven feriados por decreto cada año y hay feriados provinciales o de cada
   ciudad: por eso la clínica siempre puede quitar, agregar o cerrar días propios. */

import { useEffect, useRef } from "react";
import { storeAgenda, type Feriado } from "@/lib/cloud-esther/agenda-store";
import { moduloCargado } from "@/lib/clinica/sincronizar";

export type FeriadoPais = { fecha: string; nombre: string };

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dia = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const sumar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/** Domingo de Pascua (calendario gregoriano). */
export function pascua(y: number): Date {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const d2 = ((h + l - 7 * m + 114) % 31) + 1;
  return dia(y, mes, d2);
}

/** Al lunes siguiente si no cae lunes (Colombia, Ley Emiliani). */
const lunesSiguiente = (d: Date) => (d.getDay() === 1 ? d : sumar(d, (8 - d.getDay()) % 7));
/** Mar/Mié → lunes anterior; Jue/Vie → lunes siguiente (Argentina y Uruguay, trasladables). */
const alLunesCercano = (d: Date) => {
  const w = d.getDay();
  if (w === 2 || w === 3) return sumar(d, 1 - w);
  if (w === 4 || w === 5) return sumar(d, 8 - w);
  return d;
};
/** Chile (Ley 19.668): mar/mié/jue → lunes anterior; vie → lunes siguiente. */
const alLunesChile = (d: Date) => {
  const w = d.getDay();
  if (w >= 2 && w <= 4) return sumar(d, 1 - w);
  if (w === 5) return sumar(d, 3);
  return d;
};
/** N-ésimo lunes del mes (México). */
const nLunes = (y: number, m: number, n: number) => {
  const primero = dia(y, m, 1);
  return sumar(primero, ((8 - primero.getDay()) % 7) + (n - 1) * 7);
};

export function feriadosNacionales(pais: string, y: number): FeriadoPais[] {
  const P = pascua(y);
  const out: [Date, string][] = [];
  const f = (m: number, d: number, n: string) => out.push([dia(y, m, d), n]);
  const p = (offset: number, n: string) => out.push([sumar(P, offset), n]);
  switch (pais.toUpperCase()) {
    case "AR": {
      f(1, 1, "Año Nuevo");
      p(-48, "Carnaval");
      p(-47, "Carnaval");
      f(3, 24, "Día de la Memoria por la Verdad y la Justicia");
      f(4, 2, "Día del Veterano y de los Caídos en Malvinas");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajador");
      f(5, 25, "Revolución de Mayo");
      {
        // Güemes: miércoles → lunes anterior; jueves o viernes → lunes siguiente
        const g = dia(y, 6, 17);
        const w = g.getDay();
        out.push([w === 3 ? sumar(g, -2) : w === 4 || w === 5 ? sumar(g, 8 - w) : g, "Paso a la Inmortalidad de Güemes"]);
      }
      f(6, 20, "Día de la Bandera");
      f(7, 9, "Día de la Independencia");
      out.push([alLunesCercano(dia(y, 8, 17)), "Paso a la Inmortalidad de San Martín"]);
      out.push([alLunesCercano(dia(y, 10, 12)), "Día del Respeto a la Diversidad Cultural"]);
      out.push([alLunesCercano(dia(y, 11, 20)), "Día de la Soberanía Nacional"]);
      f(12, 8, "Inmaculada Concepción");
      f(12, 25, "Navidad");
      break;
    }
    case "UY": {
      f(1, 1, "Año Nuevo");
      out.push([alLunesCercano(dia(y, 1, 6)), "Día de Reyes"]);
      p(-48, "Carnaval");
      p(-47, "Carnaval");
      p(-3, "Semana de Turismo (jueves)");
      p(-2, "Semana de Turismo (viernes)");
      out.push([alLunesCercano(dia(y, 4, 19)), "Desembarco de los 33 Orientales"]);
      f(5, 1, "Día de los Trabajadores");
      out.push([alLunesCercano(dia(y, 5, 18)), "Batalla de Las Piedras"]);
      f(6, 19, "Natalicio de Artigas");
      f(7, 18, "Jura de la Constitución");
      f(8, 25, "Declaratoria de la Independencia");
      out.push([alLunesCercano(dia(y, 10, 12)), "Día de la Diversidad Cultural"]);
      f(11, 2, "Día de los Difuntos");
      f(12, 25, "Navidad");
      break;
    }
    case "CL": {
      f(1, 1, "Año Nuevo");
      p(-2, "Viernes Santo");
      p(-1, "Sábado Santo");
      f(5, 1, "Día del Trabajo");
      f(5, 21, "Día de las Glorias Navales");
      f(6, y % 4 <= 1 ? 20 : 21, "Día de los Pueblos Indígenas");
      out.push([alLunesChile(dia(y, 6, 29)), "San Pedro y San Pablo"]);
      f(7, 16, "Virgen del Carmen");
      f(8, 15, "Asunción de la Virgen");
      f(9, 18, "Independencia Nacional");
      f(9, 19, "Glorias del Ejército");
      out.push([alLunesChile(dia(y, 10, 12)), "Encuentro de Dos Mundos"]);
      {
        // Iglesias Evangélicas: martes → viernes anterior; miércoles → viernes siguiente
        const e = dia(y, 10, 31);
        const w = e.getDay();
        out.push([w === 2 ? sumar(e, -4) : w === 3 ? sumar(e, 2) : e, "Día de las Iglesias Evangélicas"]);
      }
      f(11, 1, "Día de Todos los Santos");
      f(12, 8, "Inmaculada Concepción");
      f(12, 25, "Navidad");
      break;
    }
    case "CO": {
      f(1, 1, "Año Nuevo");
      out.push([lunesSiguiente(dia(y, 1, 6)), "Día de los Reyes Magos"]);
      out.push([lunesSiguiente(dia(y, 3, 19)), "Día de San José"]);
      p(-3, "Jueves Santo");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajo");
      p(43, "Ascensión del Señor");
      p(64, "Corpus Christi");
      p(71, "Sagrado Corazón");
      out.push([lunesSiguiente(dia(y, 6, 29)), "San Pedro y San Pablo"]);
      f(7, 20, "Día de la Independencia");
      f(8, 7, "Batalla de Boyacá");
      out.push([lunesSiguiente(dia(y, 8, 15)), "Asunción de la Virgen"]);
      out.push([lunesSiguiente(dia(y, 10, 12)), "Día de la Raza"]);
      out.push([lunesSiguiente(dia(y, 11, 1)), "Todos los Santos"]);
      out.push([lunesSiguiente(dia(y, 11, 11)), "Independencia de Cartagena"]);
      f(12, 8, "Inmaculada Concepción");
      f(12, 25, "Navidad");
      break;
    }
    case "PE": {
      f(1, 1, "Año Nuevo");
      p(-3, "Jueves Santo");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajo");
      f(6, 7, "Batalla de Arica y Día de la Bandera");
      f(6, 29, "San Pedro y San Pablo");
      f(7, 23, "Día de la Fuerza Aérea");
      f(7, 28, "Fiestas Patrias");
      f(7, 29, "Fiestas Patrias");
      f(8, 6, "Batalla de Junín");
      f(8, 30, "Santa Rosa de Lima");
      f(10, 8, "Combate de Angamos");
      f(11, 1, "Día de Todos los Santos");
      f(12, 8, "Inmaculada Concepción");
      f(12, 9, "Batalla de Ayacucho");
      f(12, 25, "Navidad");
      break;
    }
    case "EC": {
      f(1, 1, "Año Nuevo");
      p(-48, "Carnaval");
      p(-47, "Carnaval");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajo");
      f(5, 24, "Batalla de Pichincha");
      f(8, 10, "Primer Grito de Independencia");
      f(10, 9, "Independencia de Guayaquil");
      f(11, 2, "Día de los Difuntos");
      f(11, 3, "Independencia de Cuenca");
      f(12, 25, "Navidad");
      break;
    }
    case "PY": {
      f(1, 1, "Año Nuevo");
      f(3, 1, "Día de los Héroes");
      p(-3, "Jueves Santo");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajador");
      f(5, 14, "Independencia Nacional");
      f(5, 15, "Independencia Nacional");
      f(6, 12, "Paz del Chaco");
      f(8, 15, "Fundación de Asunción");
      f(9, 29, "Victoria de Boquerón");
      f(12, 8, "Virgen de Caacupé");
      f(12, 25, "Navidad");
      break;
    }
    case "CR": {
      f(1, 1, "Año Nuevo");
      p(-3, "Jueves Santo");
      p(-2, "Viernes Santo");
      f(4, 11, "Día de Juan Santamaría");
      f(5, 1, "Día del Trabajador");
      f(7, 25, "Anexión del Partido de Nicoya");
      f(8, 2, "Virgen de los Ángeles");
      f(8, 15, "Día de la Madre");
      f(9, 15, "Día de la Independencia");
      f(12, 1, "Abolición del Ejército");
      f(12, 25, "Navidad");
      break;
    }
    case "PA": {
      f(1, 1, "Año Nuevo");
      f(1, 9, "Día de los Mártires");
      p(-48, "Carnaval");
      p(-47, "Carnaval");
      p(-2, "Viernes Santo");
      f(5, 1, "Día del Trabajador");
      f(11, 3, "Separación de Panamá de Colombia");
      f(11, 4, "Día de los Símbolos Patrios");
      f(11, 5, "Día de Colón");
      f(11, 10, "Primer Grito de Independencia");
      f(11, 28, "Independencia de Panamá de España");
      f(12, 8, "Día de las Madres");
      f(12, 20, "Día de Duelo Nacional");
      f(12, 25, "Navidad");
      break;
    }
    case "MX": {
      f(1, 1, "Año Nuevo");
      out.push([nLunes(y, 2, 1), "Día de la Constitución"]);
      out.push([nLunes(y, 3, 3), "Natalicio de Benito Juárez"]);
      f(5, 1, "Día del Trabajo");
      f(9, 16, "Día de la Independencia");
      if ((y - 2024) % 6 === 0) f(10, 1, "Transmisión del Poder Ejecutivo");
      out.push([nLunes(y, 11, 3), "Día de la Revolución"]);
      f(12, 25, "Navidad");
      break;
    }
    case "ES": {
      f(1, 1, "Año Nuevo");
      f(1, 6, "Epifanía del Señor");
      p(-2, "Viernes Santo");
      f(5, 1, "Fiesta del Trabajo");
      f(8, 15, "Asunción de la Virgen");
      f(10, 12, "Fiesta Nacional de España");
      f(11, 1, "Todos los Santos");
      f(12, 6, "Día de la Constitución");
      f(12, 8, "Inmaculada Concepción");
      f(12, 25, "Navidad");
      break;
    }
    default:
      return [];
  }
  const vistos = new Set<string>();
  return out
    .map(([d, nombre]) => ({ fecha: iso(d), nombre }))
    .filter((x) => (vistos.has(x.fecha) ? false : (vistos.add(x.fecha), true)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Qué conviene revisar en cada país (se muestra junto a la lista). */
export const NOTA_FERIADOS: Record<string, string> = {
  AR: "Los «días no laborables» y los fines de semana largos por decreto agregalos vos.",
  UY: "Los trasladables siguen la ley; revisá si el Gobierno cambió alguno este año.",
  CL: "Los feriados regionales (ej.: Arica, Chillán) agregalos vos.",
  CO: "Los festivos que caen en otro día ya están pasados al lunes.",
  PE: "Los días no laborables del sector público agregalos si cerrás.",
  EC: "El Gobierno suele mover feriados cada año: revisá el calendario oficial.",
  PY: "Si el Gobierno traslada algún feriado, movelo acá.",
  CR: "Algunos años se pasan al lunes: revisá el calendario oficial.",
  PA: "Si algún feriado cae domingo, el lunes también es libre: agregalo.",
  MX: "Son los días de descanso obligatorio de la Ley Federal del Trabajo.",
  ES: "Son los nacionales comunes: agregá los de tu comunidad autónoma y tu ciudad.",
};

/* ───────────── Carga automática en la agenda de la clínica ───────────── */

/** Carga los feriados nacionales de este año y el próximo (una sola vez por año y país).
    Si la clínica cambió de país, se sacan los feriados futuros del país anterior.
    Lo que la clínica quitó no se vuelve a poner. Devuelve true si cambió algo. */
export function sincronizarFeriadosPais(pais: string, hoy = new Date()): boolean {
  const P = pais.toUpperCase();
  if (!P || !feriadosNacionales(P, hoy.getFullYear()).length) return false;
  const st = storeAgenda.leer();
  const hoyIso = iso(hoy);
  let feriados: Feriado[] = st.feriados ?? [];
  let conf = st.feriadosPais ?? { pais: P, anios: [], quitados: [] };
  if (conf.pais !== P) {
    feriados = feriados.filter((f) => f.origen !== "pais" || f.fecha < hoyIso);
    conf = { pais: P, anios: [], quitados: [] };
  }
  const anios = [hoy.getFullYear(), hoy.getFullYear() + 1].filter((y) => !conf.anios.includes(y));
  if (!anios.length && st.feriadosPais?.pais === P) return false;
  const ocupadas = new Set(feriados.map((f) => f.fecha));
  const quitados = new Set(conf.quitados);
  let id = Date.now();
  const nuevos: Feriado[] = [];
  for (const y of anios)
    for (const f of feriadosNacionales(P, y))
      if (!ocupadas.has(f.fecha) && !quitados.has(f.fecha)) nuevos.push({ id: id++, fecha: f.fecha, nombre: f.nombre, origen: "pais" });
  storeAgenda.poner({
    ...st,
    feriados: [...feriados, ...nuevos].sort((a, b) => a.fecha.localeCompare(b.fecha)),
    feriadosPais: { ...conf, anios: [...conf.anios, ...anios].sort() },
  });
  return true;
}

/** Quitar un día (si era del país, se recuerda para no volver a cargarlo). */
export function quitarFeriado(f: Feriado) {
  const st = storeAgenda.leer();
  const quitar = f.grupo ? (x: Feriado) => x.grupo === f.grupo : (x: Feriado) => x.id === f.id;
  const conf = st.feriadosPais;
  storeAgenda.poner({
    ...st,
    feriados: (st.feriados ?? []).filter((x) => !quitar(x)),
    ...(f.origen === "pais" && conf ? { feriadosPais: { ...conf, quitados: [...new Set([...conf.quitados, f.fecha])] } } : {}),
  });
}

/** La clínica cierra uno o varios días seguidos (vacaciones, mudanza, capacitación…). */
export function agregarCierre(desde: string, hasta: string, nombre: string): number {
  const st = storeAgenda.leer();
  const actuales = st.feriados ?? [];
  const ocupadas = new Set(actuales.map((x) => x.fecha));
  const grupo = Date.now();
  const nuevos: Feriado[] = [];
  const fin = hasta && hasta >= desde ? hasta : desde;
  for (let d = new Date(`${desde}T12:00:00`), n = 0; iso(d) <= fin && n < 120; d = sumar(d, 1), n++) {
    const f = iso(d);
    if (!ocupadas.has(f)) nuevos.push({ id: grupo + n, fecha: f, nombre, ...(fin !== desde ? { grupo } : {}) });
  }
  storeAgenda.poner({ ...st, feriados: [...actuales, ...nuevos].sort((a, b) => a.fecha.localeCompare(b.fecha)) });
  return nuevos.length;
}

/** En la app: carga sola los feriados del país de la clínica (lo hace quien administra,
    recién cuando la agenda ya llegó del servidor, para no pisar nada). */
export function useFeriadosDelPais(pais: string, puedeEscribir: boolean, esReal: boolean) {
  const hecho = useRef("");
  useEffect(() => {
    const clave = `${pais}|${new Date().getFullYear()}`;
    if (!puedeEscribir || !pais || hecho.current === clave) return;
    let vueltas = 0;
    const id = window.setInterval(() => {
      vueltas++;
      const listo = !esReal || moduloCargado("agenda");
      if (!listo && vueltas < 40) return;
      window.clearInterval(id);
      if (!listo) return;
      hecho.current = clave;
      sincronizarFeriadosPais(pais);
    }, 500);
    return () => window.clearInterval(id);
  }, [pais, puedeEscribir, esReal]);
}
