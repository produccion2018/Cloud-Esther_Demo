import { useEffect, useState } from "react";

import type { PaisOperacion } from "@/lib/admin/tipos-empresa";
import { DEMO_EN_SERVIDOR, usePaisesVenta } from "@/lib/cloud-esther/demo-servidor";

/* Ubicación: src/lib/paises.ts
   Países donde se vende Cloud Esther. Los elige el dueño en su panel (/admin/paises → «Países
   seleccionados»): lo que está «Activo» es lo que la web ofrece y el servidor acepta (demo,
   registro, contratación y «Te llamamos»). De entrada: los 7 de siempre.
   TODO backend: GET /paises (públicos, solo los seleccionados) y PUT /admin/empresa/paises. */

/** Dónde se vende: los países de habla hispana de la Copa América (sin Venezuela ni Bolivia),
 *  más México y España. Brasil queda afuera. Datos fiscales de referencia: verificarlos con un
 *  contador de cada país antes de facturar. Datos de ejemplo hasta conectar el backend. */
export const PAISES_BASE: PaisOperacion[] = [
  {
    id: "pais-ar",
    codigo: "AR",
    nombre: "Argentina",
    estado: "Activo",
    moneda: "ARS · Peso argentino",
    facturacion: "ARCA (ex AFIP) · factura electrónica",
    impuesto: "IVA 21 %",
    zonaHoraria: "America/Argentina/Buenos_Aires (UTC−3)",
    desde: "2025-03-01",
    notas: "País de origen. Cobro en pesos y en dólares.",
  },
  {
    id: "pais-uy",
    codigo: "UY",
    nombre: "Uruguay",
    estado: "Activo",
    moneda: "UYU · Peso uruguayo",
    facturacion: "DGI · CFE (comprobante fiscal electrónico)",
    impuesto: "IVA 22 %",
    zonaHoraria: "America/Montevideo (UTC−3)",
    desde: "2026-02-01",
    notas: "",
  },
  {
    id: "pais-cl",
    codigo: "CL",
    nombre: "Chile",
    estado: "Activo",
    moneda: "CLP · Peso chileno",
    facturacion: "SII · boleta y factura electrónica",
    impuesto: "IVA 19 %",
    zonaHoraria: "America/Santiago (UTC−4/−3)",
    desde: "2026-06-01",
    notas: "",
  },
  {
    id: "pais-mx",
    codigo: "MX",
    nombre: "México",
    estado: "Activo",
    moneda: "MXN · Peso mexicano",
    facturacion: "SAT · CFDI 4.0",
    impuesto: "IVA 16 %",
    zonaHoraria: "America/Mexico_City (UTC−6)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-co",
    codigo: "CO",
    nombre: "Colombia",
    estado: "Activo",
    moneda: "COP · Peso colombiano",
    facturacion: "DIAN · factura electrónica",
    impuesto: "IVA 19 %",
    zonaHoraria: "America/Bogota (UTC−5)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-pe",
    codigo: "PE",
    nombre: "Perú",
    estado: "Activo",
    moneda: "PEN · Sol",
    facturacion: "SUNAT · comprobante de pago electrónico",
    impuesto: "IGV 18 %",
    zonaHoraria: "America/Lima (UTC−5)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-ec",
    codigo: "EC",
    nombre: "Ecuador",
    estado: "Activo",
    moneda: "USD · Dólar estadounidense",
    facturacion: "SRI · comprobante electrónico",
    impuesto: "IVA 15 %",
    zonaHoraria: "America/Guayaquil (UTC−5)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-py",
    codigo: "PY",
    nombre: "Paraguay",
    estado: "Activo",
    moneda: "PYG · Guaraní",
    facturacion: "DNIT (ex SET) · SIFEN",
    impuesto: "IVA 10 %",
    zonaHoraria: "America/Asuncion (UTC−3)",
    desde: "",
    notas: "Evaluando socio local para la implementación.",
  },
  {
    id: "pais-cr",
    codigo: "CR",
    nombre: "Costa Rica",
    estado: "Activo",
    moneda: "CRC · Colón",
    facturacion: "Ministerio de Hacienda · comprobante electrónico",
    impuesto: "IVA 13 %",
    zonaHoraria: "America/Costa_Rica (UTC−6)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-pa",
    codigo: "PA",
    nombre: "Panamá",
    estado: "Activo",
    moneda: "PAB / USD",
    facturacion: "DGI · factura electrónica",
    impuesto: "ITBMS 7 %",
    zonaHoraria: "America/Panama (UTC−5)",
    desde: "",
    notas: "",
  },
  {
    id: "pais-es",
    codigo: "ES",
    nombre: "España",
    estado: "Activo",
    moneda: "EUR · Euro",
    facturacion: "AEAT · factura electrónica (Verifactu)",
    impuesto: "IVA 21 % (sanidad: exento)",
    zonaHoraria: "Europe/Madrid (UTC+1/+2)",
    desde: "",
    notas: "",
  },
];

/** Completa una lista guardada con los países que falten (sin pisar lo que eligió el dueño). */
export function completarPaises(guardados: PaisOperacion[]): PaisOperacion[] {
  const codigos = new Set(guardados.map((p) => p.codigo.toUpperCase()));
  return [...guardados, ...PAISES_BASE.filter((p) => !codigos.has(p.codigo))];
}

/** Todos los países donde Cloud Esther puede operar (para selectores de configuración). */
export const PAISES_SOPORTADOS = PAISES_BASE;

/** Países donde el servicio de pagos (Paddle) no cobra: no se pueden activar. */
export const PAISES_SIN_PAGOS = new Set(["VE", "CU", "NI"]);

/** Un país está «seleccionado» (se vende y las clínicas pueden elegirlo) cuando está Activo. */
export const estaSeleccionado = (p: PaisOperacion) => p.estado === "Activo";

/** Bandera a partir del código ISO (AR → 🇦🇷). */
export function bandera(codigo: string) {
  const c = codigo.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "🌐";
  return String.fromCodePoint(...[...c].map((l) => 0x1f1e6 + l.charCodeAt(0) - 65));
}

/** Países seleccionados por el dueño. En modo local se leen de los datos del panel. */
export function leerPaisesSeleccionados(): PaisOperacion[] {
  let lista = PAISES_BASE;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem("cloud-esther-admin:datos");
      const guardados = raw
        ? (JSON.parse(raw) as { colecciones?: { paises?: PaisOperacion[] } }).colecciones?.paises
        : undefined;
      if (Array.isArray(guardados) && guardados.length) lista = completarPaises(guardados);
    } catch {
      /* datos corruptos: se usan los de ejemplo */
    }
  }
  return lista.filter(estaSeleccionado);
}

/** Hook: países seleccionados (se leen después de montar, igual en servidor y cliente).
    Con servidor: los que el Dueño marcó «Activo» en el panel (GET /paises). */
export function usePaisesSeleccionados() {
  const venta = usePaisesVenta();
  const [paises, setPaises] = useState<PaisOperacion[]>(() => PAISES_BASE.filter(estaSeleccionado));
  useEffect(() => setPaises(leerPaisesSeleccionados()), []);
  if (DEMO_EN_SERVIDOR) return PAISES_BASE.filter((p) => venta.some((v) => v.codigo === p.codigo));
  return paises;
}
