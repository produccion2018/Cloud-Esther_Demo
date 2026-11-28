/* Ubicación: src/lib/cloud-esther/id-fiscal.ts
   IDENTIFICACIÓN FISCAL DE LA CLÍNICA, SEGÚN SU PAÍS. Cada país la llama distinto y tiene su
   forma (y casi siempre un dígito verificador). Acá: cómo se llama, un ejemplo, cómo se escribe
   y si está bien. Se revisa la FORMA (el dígito verificador cuando lo hay); que exista de verdad
   lo confirma el organismo de cada país. */

export type IdFiscal = {
  /** Cómo se llama en ese país */
  nombre: string;
  ejemplo: string;
  /** null si está bien; si no, qué está mal */
  validar: (valor: string) => string | null;
  /** Cómo se escribe prolijo (sin cambiar los números) */
  formatear: (valor: string) => string;
};

const soloDigitos = (v: string) => v.replace(/\D/g, "");
const sinEspacios = (v: string) => v.toUpperCase().replace(/[\s.\-/]/g, "");

/* Argentina: CUIT 11 dígitos, verificador módulo 11 */
function cuitOk(d: string) {
  if (!/^\d{11}$/.test(d)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const s = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  let v = 11 - (s % 11);
  if (v === 11) v = 0;
  if (v === 10) v = 9;
  return v === Number(d[10]);
}
/* Chile: RUT con dígito verificador (0-9 o K), módulo 11 */
function rutChileOk(v: string) {
  const m = /^(\d{7,8})([\dK])$/.exec(v);
  if (!m) return false;
  let s = 0;
  let mul = 2;
  for (const c of [...m[1]!].reverse()) {
    s += Number(c) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const r = 11 - (s % 11);
  const dv = r === 11 ? "0" : r === 10 ? "K" : String(r);
  return dv === m[2];
}
/* Uruguay: RUT 12 dígitos, verificador módulo 11 */
function rutUyOk(d: string) {
  if (!/^\d{12}$/.test(d)) return false;
  const pesos = [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const s = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  let v = 11 - (s % 11);
  if (v === 11) v = 0;
  if (v === 10) return false;
  return v === Number(d[11]);
}
/* Colombia: NIT + dígito de verificación (DIAN) */
function nitOk(d: string) {
  if (!/^\d{9,10}$/.test(d)) return false;
  const base = d.slice(0, -1);
  const pesos = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  const s = [...base].reverse().reduce((a, c, i) => a + Number(c) * pesos[i]!, 0);
  const r = s % 11;
  const dv = r > 1 ? 11 - r : r;
  return dv === Number(d[d.length - 1]);
}
/* Perú: RUC 11 dígitos, verificador módulo 11 */
function rucPeOk(d: string) {
  if (!/^(10|15|16|17|20)\d{9}$/.test(d)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const s = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  let v = 11 - (s % 11);
  if (v === 10) v = 0;
  if (v === 11) v = 1;
  return v === Number(d[10]);
}
/* Ecuador: RUC 13 dígitos (provincia 01-24 o 30) y termina en 001 */
function rucEcOk(d: string) {
  if (!/^\d{13}$/.test(d)) return false;
  const prov = Number(d.slice(0, 2));
  return ((prov >= 1 && prov <= 24) || prov === 30) && /\d{3}$/.test(d) && d.slice(10) !== "000";
}
/* Paraguay: RUC = número + guion + dígito verificador (módulo 11, base 11) */
function rucPyOk(v: string) {
  const m = /^(\d{5,9})-?(\d)$/.exec(v);
  if (!m) return false;
  let s = 0;
  let k = 2;
  for (const c of [...m[1]!].reverse()) {
    s += Number(c) * k;
    k = k === 11 ? 2 : k + 1;
  }
  const r = s % 11;
  const dv = r > 1 ? 11 - r : 0;
  return dv === Number(m[2]);
}
/* España: NIF (DNI), NIE o CIF */
const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";
function nifOk(v: string) {
  if (/^\d{8}[A-Z]$/.test(v)) return LETRAS_DNI[Number(v.slice(0, 8)) % 23] === v[8];
  if (/^[XYZ]\d{7}[A-Z]$/.test(v)) {
    const n = Number(String("XYZ".indexOf(v[0]!)) + v.slice(1, 8));
    return LETRAS_DNI[n % 23] === v[8];
  }
  const cif = /^([ABCDEFGHJKLMNPQRSUVW])(\d{7})([0-9A-J])$/.exec(v);
  if (!cif) return false;
  const dig = cif[2]!;
  let par = 0;
  let impar = 0;
  for (let i = 0; i < 7; i++) {
    const n = Number(dig[i]);
    if (i % 2 === 0) {
      const x = n * 2;
      impar += Math.floor(x / 10) + (x % 10);
    } else par += n;
  }
  const c = (10 - ((par + impar) % 10)) % 10;
  return cif[3] === String(c) || cif[3] === "JABCDEFGHI"[c];
}

const conGuion = (d: string, corte: number) => (d.length > corte ? `${d.slice(0, corte)}-${d.slice(corte)}` : d);

export const ID_FISCAL: Record<string, IdFiscal> = {
  AR: {
    nombre: "CUIT",
    ejemplo: "30-71234567-1",
    validar: (v) => (cuitOk(soloDigitos(v)) ? null : "El CUIT tiene 11 números y el último no coincide. Revisalo."),
    formatear: (v) => {
      const d = soloDigitos(v);
      return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : v.trim();
    },
  },
  UY: {
    nombre: "RUT",
    ejemplo: "211234560019",
    validar: (v) => (rutUyOk(soloDigitos(v)) ? null : "El RUT tiene 12 números y el último no coincide. Revisalo."),
    formatear: (v) => soloDigitos(v) || v.trim(),
  },
  CL: {
    nombre: "RUT",
    ejemplo: "76.123.456-0",
    validar: (v) => (rutChileOk(sinEspacios(v)) ? null : "El RUT no es válido: revisá los números y el dígito verificador (0-9 o K)."),
    formatear: (v) => {
      const s = sinEspacios(v);
      const m = /^(\d{7,8})([\dK])$/.exec(s);
      return m ? `${m[1]!.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${m[2]}` : v.trim();
    },
  },
  CO: {
    nombre: "NIT",
    ejemplo: "900123456-8",
    validar: (v) => (nitOk(soloDigitos(v)) ? null : "El NIT no es válido: revisá los números y el dígito de verificación (el del final)."),
    formatear: (v) => {
      const d = soloDigitos(v);
      return d.length >= 9 ? conGuion(d, d.length - 1) : v.trim();
    },
  },
  PE: {
    nombre: "RUC",
    ejemplo: "20123456786",
    validar: (v) => (rucPeOk(soloDigitos(v)) ? null : "El RUC tiene 11 números (empieza con 10 o 20) y el último no coincide. Revisalo."),
    formatear: (v) => soloDigitos(v) || v.trim(),
  },
  EC: {
    nombre: "RUC",
    ejemplo: "1790012345001",
    validar: (v) => (rucEcOk(soloDigitos(v)) ? null : "El RUC tiene 13 números y termina en 001. Revisalo."),
    formatear: (v) => soloDigitos(v) || v.trim(),
  },
  PY: {
    nombre: "RUC",
    ejemplo: "80012345-0",
    validar: (v) => (rucPyOk(v.replace(/[\s.]/g, "")) ? null : "El RUC es el número, un guion y el dígito verificador. Revisalo."),
    formatear: (v) => {
      const m = /^(\d{5,9})-?(\d)$/.exec(v.replace(/[\s.]/g, ""));
      return m ? `${m[1]}-${m[2]}` : v.trim();
    },
  },
  CR: {
    nombre: "Cédula jurídica",
    ejemplo: "3-101-123456",
    validar: (v) => {
      const d = soloDigitos(v);
      if (/^3\d{9}$/.test(d)) return null; // persona jurídica
      if (/^[1-9]\d{8}$/.test(d)) return null; // cédula física
      if (/^\d{11,12}$/.test(d)) return null; // DIMEX
      return "La cédula jurídica tiene 10 números y empieza con 3 (la física, 9). Revisala.";
    },
    formatear: (v) => {
      const d = soloDigitos(v);
      return /^3\d{9}$/.test(d) ? `${d[0]}-${d.slice(1, 4)}-${d.slice(4)}` : d || v.trim();
    },
  },
  PA: {
    nombre: "RUC",
    ejemplo: "155612345-2-2021 DV 45",
    validar: (v) => {
      const s = v.toUpperCase().replace(/\s+/g, " ").trim();
      // Natural (8-123-456), jurídica (155612345-2-2021) u otros; con o sin DV
      return /^(\d{1,2}|PE|E|N|\d{1,2}(AV|PI))-\d{1,4}-\d{1,6}( ?DV ?\d{1,2})?$/.test(s) || /^\d{5,10}-\d{1,4}-\d{1,6}( ?DV ?\d{1,2})?$/.test(s)
        ? null
        : "El RUC va con guiones, por ejemplo 155612345-2-2021 (y su DV). Revisalo.";
    },
    formatear: (v) => v.toUpperCase().replace(/\s+/g, " ").trim(),
  },
  MX: {
    nombre: "RFC",
    ejemplo: "CDE210315AB1",
    validar: (v) =>
      /^[A-ZÑ&]{3,4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[A-Z\d]{2}[A\d]$/.test(sinEspacios(v))
        ? null
        : "El RFC tiene 12 caracteres (empresa) o 13 (persona): letras, fecha y homoclave. Revisalo.",
    formatear: (v) => sinEspacios(v),
  },
  ES: {
    nombre: "NIF",
    ejemplo: "B12345674",
    validar: (v) => (nifOk(sinEspacios(v)) ? null : "El NIF/CIF no es válido: revisá la letra del final (o la del principio)."),
    formatear: (v) => sinEspacios(v),
  },
};

/** La del país de la clínica (si no hay país, una genérica que no controla). */
export function idFiscalDe(pais: string | undefined | null): IdFiscal {
  return (
    ID_FISCAL[(pais || "").toUpperCase()] ?? {
      nombre: "Identificación fiscal",
      ejemplo: "",
      validar: () => null,
      formatear: (v) => v.trim(),
    }
  );
}
