import { useEffect, useState } from "react";
import { tenantActual, useTenantActual } from "@/lib/cloud-esther/tenant-store";
import { almacenClinico, useAlmacen } from "@/lib/clinica/almacen-clinico";

export type SidebarColor =
  | "violeta"
  | "azul"
  | "verde"
  | "amarillo"
  | "rojo"
  | "rosa"
  | "naranja"
  | "gris"
  | "blanco"
  | "negro";

export const SIDEBAR_COLORS: { id: SidebarColor; label: string; hex: string }[] = [
  { id: "violeta", label: "Violeta", hex: "#7c3aed" },
  { id: "azul", label: "Azul", hex: "#2563eb" },
  { id: "verde", label: "Verde", hex: "#16a34a" },
  { id: "amarillo", label: "Amarillo", hex: "#eab308" },
  { id: "rojo", label: "Rojo", hex: "#dc2626" },
  { id: "rosa", label: "Rosa", hex: "#db2777" },
  { id: "naranja", label: "Naranja", hex: "#ea580c" },
  { id: "gris", label: "Gris oscuro", hex: "#475569" },
  { id: "blanco", label: "Blanco", hex: "#ffffff" },
  { id: "negro", label: "Negro", hex: "#000000" },
];

export type FontSize = "sm" | "md" | "lg";

export const FONT_SIZES: { id: FontSize; label: string }[] = [
  { id: "sm", label: "Pequeño" },
  { id: "md", label: "Mediano" },
  { id: "lg", label: "Grande" },
];

export const FONT_SIZE_PX: Record<FontSize, string> = {
  sm: "14px",
  md: "16px",
  lg: "18px",
};

/** Datos de la clínica (por empresa). Vacíos hasta que la clínica los complete.
 *  TODO backend: GET/PUT /clinicas/:id (el país debe ser uno de los «países seleccionados»). */
export interface DatosClinica {
  nombre: string;
  identificacionFiscal: string;
  direccion: string;
  telefono: string;
  email: string;
  /** Código ISO del país (AR, UY, CL…). */
  pais: string;
}

export const DATOS_CLINICA_VACIOS: DatosClinica = {
  nombre: "",
  identificacionFiscal: "",
  direccion: "",
  telefono: "",
  email: "",
  pais: "",
};

export interface ClinicSettings {
  darkModePage: boolean;
  darkModeSidebar: boolean;
  sidebarColor: SidebarColor;
  fontSize: FontSize;
  aiEnabled: boolean;
  notificationsEnabled: boolean;
  advancedSecurityEnabled: boolean;
  auditLogEnabled: boolean;
  /** Días que se conservan los registros de auditoría. */
  auditRetentionDays: number;
  /** Formato de hora: "auto" (según el país), "12h" (a. m./p. m.) o "24h". */
  formatoHora: "auto" | "12h" | "24h";
  datosClinica: DatosClinica;
  /** Sucursales (sedes) de la clínica, con los nombres que elige el dueño (ej. "Sede Centro").
      Vacío = una sola sede con el nombre de la clínica. El límite depende del plan. */
  sucursales: string[];
  /** Datos de cada sede (por nombre): dirección, teléfono y horario. */
  sedesDatos?: Record<string, { direccion?: string; telefono?: string; horario?: string }>;
  /** Última copia de todos los datos que bajó el Administrador */
  ultimaCopia?: { fecha: string; por: string; hojas: number; filas: number };
  /** Marca propia (white label, Plus y Enterprise): logo y color de la clínica */
  marca?: MarcaClinica;
  /** Plantillas de evolución propias de la clínica (se suman a las de Cloud Esther). */
  plantillasEvolucion?: PlantillaEvolucion[];
  /** Plantillas propias de la clínica para informar estudios (por tipo de estudio). */
  plantillasInforme?: PlantillaInforme[];
  /** Medicamentos frecuentes de la clínica (su propio vademécum para recetar con un toque). */
  medicamentosFrecuentes?: MedicamentoFrecuente[];
}

/** Plantilla de informe de estudio guardada por la clínica. */
export interface PlantillaInforme {
  id: string;
  /** Tipo de estudio al que aplica (ej. «Radiografía periapical») */
  tipo: string;
  nombre: string;
  texto: string;
}

/** Medicamento que la clínica receta seguido: se carga completo con un toque. */
export interface MedicamentoFrecuente {
  id: string;
  nombre: string;
  presentacion: string;
  via: string;
  posologia: string;
}

/** Texto listo para cargar una evolución con un toque. */
export interface PlantillaEvolucion {
  id: string;
  nombre: string;
  motivo: string;
  detalle: string;
  indicaciones?: string;
  proximoControl?: string;
}

/** Marca propia de la clínica. El logo viaja como imagen chica (máx. 256 px);
    TODO Cloudinary: subir el logo al almacenamiento de imágenes y guardar solo la dirección. */
export interface MarcaClinica {
  logo: string;
  color: string;
  enPortal: boolean;
  enDocumentos: boolean;
}

export const MARCA_VACIA: MarcaClinica = { logo: "", color: "#7c3aed", enPortal: true, enDocumentos: true };

export const DEFAULT_SETTINGS: ClinicSettings = {
  darkModePage: false,
  darkModeSidebar: false,
  sidebarColor: "violeta",
  fontSize: "md",
  aiEnabled: true,
  notificationsEnabled: true,
  advancedSecurityEnabled: false,
  auditLogEnabled: true,
  auditRetentionDays: 365,
  formatoHora: "auto",
  datosClinica: DATOS_CLINICA_VACIOS,
  sucursales: [],
};

/* Los ajustes (colores, modo oscuro, etc.) se guardan por empresa de la sesión:
   lo que configura una clínica nunca cambia la apariencia de otra. */
function clave(clinicId: string) {
  return `cloud-esther:settings:${tenantActual()}:${clinicId}`;
}

const EVENTO_CAMBIO = "cloud-esther-settings-changed";

/**
 * Publica el color del sidebar en <html> para que el CSS
 * (sidebar-colors.css) pinte el sidebar real con el color elegido.
 */
function aplicarSidebarAlDocumento(settings: ClinicSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset["sidebarColor"] = settings.sidebarColor;
  root.dataset["sidebarDark"] = settings.darkModeSidebar ? "true" : "false";
}

export function cargarSettings(clinicId: string): ClinicSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = almacenClinico.getItem(clave(clinicId));
    if (!raw) return DEFAULT_SETTINGS;
    const guardados = JSON.parse(raw) as Partial<ClinicSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...guardados,
      datosClinica: { ...DATOS_CLINICA_VACIOS, ...(guardados.datosClinica ?? {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function guardarSettings(clinicId: string, settings: ClinicSettings) {
  if (typeof window === "undefined") return;
  try {
    almacenClinico.setItem(clave(clinicId), JSON.stringify(settings));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
  aplicarSidebarAlDocumento(settings);
  window.dispatchEvent(new CustomEvent(EVENTO_CAMBIO, { detail: { clinicId } }));
}

/** Hook para leer los settings de una clínica y reaccionar cuando cambian
 *  (incluso desde otro componente, como la página de Configuración). */
export function useClinicSettings(clinicId: string): ClinicSettings {
  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_SETTINGS);
  const tenant = useTenantActual();
  // Clínica real: la configuración llega del servidor; al llegar (o cambiar) se vuelve a leer
  const delServidor = useAlmacen("configuracion");

  useEffect(() => {
    setSettings(cargarSettings(clinicId));

    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ clinicId: string }>).detail;
      if (!detail || detail.clinicId === clinicId) {
        setSettings(cargarSettings(clinicId));
      }
    };

    window.addEventListener(EVENTO_CAMBIO, handler);
    return () => window.removeEventListener(EVENTO_CAMBIO, handler);
  }, [clinicId, tenant, delServidor]);

  // Mantiene el color del sidebar aplicado en <html> al cargar y al cambiar.
  useEffect(() => {
    aplicarSidebarAlDocumento(settings);
  }, [settings]);

  return settings;
}
