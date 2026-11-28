/* Ubicación: src/lib/cloud-esther/medios-pais.ts
   CÓMO SE PAGA EN CADA PAÍS. Cada país tiene sus billeteras y transferencias inmediatas
   (Nequi en Colombia, Yape y Plin en Perú, SINPE Móvil en Costa Rica, Yappy en Panamá, Bizum
   en España…). La clínica carga su número o llave en las que usa, y el paciente las ve en su
   enlace de pago con un botón para copiar. Además, en los países donde existe Mercado Pago la
   clínica puede conectar su cuenta para cobrar online (Integraciones). */

export type MedioPais = {
  /** Nombre como lo conoce la gente */
  nombre: string;
  /** Qué dato carga la clínica */
  dato: string;
  ejemplo: string;
};

const MERCADO_PAGO = (dato: string, ejemplo: string): MedioPais => ({ nombre: "Mercado Pago", dato, ejemplo });
const TIGO = { nombre: "Tigo Money", dato: "Número de celular", ejemplo: "Ej. 9876 5432" };

export const MEDIOS_POR_PAIS: Record<string, MedioPais[]> = {
  AR: [MERCADO_PAGO("Alias o CVU", "Ej. clinica.sonrisa.mp"), { nombre: "MODO", dato: "Alias o CBU", ejemplo: "Ej. clinica.sonrisa" }],
  UY: [MERCADO_PAGO("Correo o número de cuenta", "Ej. pagos@clinica.com.uy"), { nombre: "Prex", dato: "Número de cuenta", ejemplo: "Ej. 1234567" }],
  CL: [{ nombre: "MACH", dato: "Número de celular", ejemplo: "Ej. +56 9 1234 5678" }, MERCADO_PAGO("Correo de la cuenta", "Ej. pagos@clinica.cl")],
  MX: [
    MERCADO_PAGO("CLABE", "Ej. 7229 6901 2345 6789 01"),
    { nombre: "DiMo", dato: "Número de celular", ejemplo: "Ej. 55 1234 5678" },
    { nombre: "Depósito en OXXO", dato: "Número de tarjeta", ejemplo: "Ej. 4152 3138 1234 5678" },
  ],
  CO: [
    { nombre: "Nequi", dato: "Número de celular", ejemplo: "Ej. 300 123 4567" },
    { nombre: "Daviplata", dato: "Número de celular", ejemplo: "Ej. 310 123 4567" },
    { nombre: "Llave Bre-B", dato: "Tu llave (celular, cédula o correo)", ejemplo: "Ej. @clinicasonrisa" },
  ],
  PE: [
    { nombre: "Yape", dato: "Número de celular", ejemplo: "Ej. 987 654 321" },
    { nombre: "Plin", dato: "Número de celular", ejemplo: "Ej. 987 654 321" },
  ],
  EC: [{ nombre: "DeUna", dato: "Número de celular", ejemplo: "Ej. 099 123 4567" }],
  BO: [
    { nombre: "QR Simple", dato: "A nombre de quién sale el QR", ejemplo: "Ej. Clínica Sonrisa S.R.L." },
    { nombre: "Yape", dato: "Número de celular", ejemplo: "Ej. 7123 4567" },
    TIGO,
  ],
  PY: [TIGO, { nombre: "Billetera Personal", dato: "Número de celular", ejemplo: "Ej. 0981 123 456" }],
  VE: [
    { nombre: "Pago Móvil", dato: "Banco, teléfono y cédula/RIF", ejemplo: "Ej. Banesco · 0414 123 4567 · J-12345678-9" },
    { nombre: "Zelle", dato: "Correo o teléfono", ejemplo: "Ej. pagos@clinica.com" },
  ],
  CR: [{ nombre: "SINPE Móvil", dato: "Número de celular", ejemplo: "Ej. 8888 8888" }],
  PA: [
    { nombre: "Yappy", dato: "Número de celular o @usuario", ejemplo: "Ej. 6123 4567" },
    { nombre: "Nequi", dato: "Número de celular", ejemplo: "Ej. 6123 4567" },
  ],
  GT: [TIGO],
  HN: [TIGO],
  SV: [TIGO],
  DO: [{ nombre: "tPago", dato: "Número de celular", ejemplo: "Ej. 809 123 4567" }],
  CU: [
    { nombre: "Transfermóvil", dato: "Número de tarjeta y móvil para confirmar", ejemplo: "Ej. 9227 0699 1234 5678 · 5 123 4567" },
    { nombre: "EnZona", dato: "Número de tarjeta", ejemplo: "Ej. 9227 0699 1234 5678" },
  ],
  PR: [
    { nombre: "ATH Móvil", dato: "Número de celular", ejemplo: "Ej. 787 123 4567" },
    { nombre: "Zelle", dato: "Correo o teléfono", ejemplo: "Ej. pagos@clinica.com" },
  ],
  ES: [{ nombre: "Bizum", dato: "Número de móvil", ejemplo: "Ej. 612 345 678" }],
  BR: [{ nombre: "PIX", dato: "Chave PIX", ejemplo: "Ex. CNPJ, celular ou e-mail" }, MERCADO_PAGO("Chave ou e-mail", "Ex. pagos@clinica.com.br")],
  NI: [],
};

/** Las billeteras del país (sin país conocido, ninguna: queda la transferencia y «Otra»). */
export function mediosDelPais(pais: string | undefined | null): MedioPais[] {
  return MEDIOS_POR_PAIS[(pais || "").toUpperCase()] ?? [];
}

/** Países donde la clínica puede conectar Mercado Pago para cobrar online (Integraciones). */
export const PAISES_MERCADO_PAGO = ["AR", "BR", "MX", "CL", "CO", "PE", "UY"];
