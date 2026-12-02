import { Link } from "@tanstack/react-router";
import { AvisosEnEsteDispositivo, AvisosPorCorreo } from "@/components/cloud-esther/Notificaciones";
import { ICONOS_INTEGRACION, useIntegracionesReales } from "@/components/cloud-esther/Integraciones";
import { CaraEsther } from "@/components/cloud-esther/esther-ai/CaraEsther";
import { useTenantActual } from "@/lib/cloud-esther/tenant-store";
import { useEffect, useState } from "react";
import {
  Settings,
  Crown,
  Eye,
  Palette,
  ShieldCheck,
  Bell,
  Moon,
  Type,
  Users,
  FolderOpen,
  FileClock,
  PlugZap,
  Building2,
  Trash2,
  Plus,
  Search,
  ChevronRight,
  Copy,
  Globe,
  CalendarX,
  Download,
  ExternalLink,
  LockKeyhole,
  CheckCircle2,
  Clock3,
  Image,
  Receipt,
  ClipboardList,
  UserRound,
} from "lucide-react";
import { nivelModulo, useConIA, type NivelModulo } from "@/lib/cloud-esther/niveles";

import { MODULES, ModuleIcon, PLANS, availableIn, planLevel, useCloudEsther, type PlanId } from "@/lib/cloud-esther/data";
import { SedesEditor } from "@/components/cloud-esther/SedesEditor";
import { idFiscalDe } from "@/lib/cloud-esther/id-fiscal";
import { PAISES_FISCALES, setFacturacion, storeFacturacion, type ConfigFiscal } from "@/lib/cloud-esther/facturacion-store";
import { capitalizarSede } from "@/lib/utils";
import { descargarCopiaCompleta } from "@/lib/cloud-esther/copia-datos";
import { FeriadosClinica } from "@/components/cloud-esther/FeriadosClinica";
import { ModulosAdicionales } from "@/components/cloud-esther/facturacion/ModulosAdicionales";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { SLUG_DEMO } from "@/lib/clinica/demo-admin";
import { ROLES_VISTA, useVistaRol, type RolVista } from "@/lib/cloud-esther/vista-demo-store";

import {
  cargarSettings,
  DEFAULT_SETTINGS,
  guardarSettings,
  SIDEBAR_COLORS,
  FONT_SIZES,
  type ClinicSettings,
  type DatosClinica,
  type SidebarColor,
  type FontSize,
} from "@/lib/cloud-esther/settings-store";

import { ToggleSwitch } from "./ToggleSwitch";
import { MarcaClinicaCard } from "./configuracion/MarcaClinica";
import { buildSidebarPalette } from "@/lib/cloud-esther/sidebar-paleta";
import { SeguridadAuditoria } from "./configuracion/SeguridadAuditoria";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { PAISES_BASE, bandera, usePaisesSeleccionados } from "@/lib/paises";
import { registrarEventoAuditoria } from "@/lib/cloud-esther/auditoria-store";
import { Seleccion } from "@/components/ui/seleccion";

const CARD =
  "rounded-2xl border border-primary/12 bg-gradient-to-br from-card to-primary/[0.03] shadow-[0_14px_34px_-26px_rgba(124,58,237,0.5)] backdrop-blur-sm transition-shadow duration-200 hover:shadow-[0_22px_44px_-26px_rgba(124,58,237,0.6)]";

const INNER_CARD = "rounded-xl border border-border/60 bg-background/70";

type TabId =
  | "general"
  | "miplan"
  | "vercomo"
  | "profesionales"
  | "directorio"
  | "apariencia"
  | "notificaciones"
  | "integraciones"
  | "seguridad";

const TABS: {
  id: TabId;
  label: string;
  icon: typeof Settings;
  /** Nivel de plan mínimo para ver la pestaña (1 Start, 2 Pro, 3 Plus, 4 Enterprise). */
  min?: number;
}[] = [
  { id: "general", label: "General", icon: Settings },
  // Desde acá cada plan ve su plan actual, cambia el odontograma 2D/3D y suma módulos adicionales.
  { id: "miplan", label: "Mi plan", icon: Crown },
  // Previsualizar cómo le queda el menú a cada rol (según los permisos configurados).
  { id: "vercomo", label: "Ver como", icon: Eye },
  { id: "profesionales", label: "Profesionales", icon: Users },
  { id: "directorio", label: "Documentos", icon: FolderOpen, min: 2 },
  { id: "apariencia", label: "Apariencia", icon: Palette },
  { id: "notificaciones", label: "Notificaciones", icon: Bell },
  { id: "integraciones", label: "Integraciones", icon: PlugZap, min: 2 },
  { id: "seguridad", label: "Seguridad y auditoría", icon: ShieldCheck, min: 3 },
];

/** Nombres legibles de los ajustes (para el registro de auditoría). */
const ETIQUETA_AJUSTE: Partial<Record<keyof ClinicSettings, string>> = {
  darkModePage: "Modo oscuro",
  darkModeSidebar: "Menú lateral oscuro",
  sidebarColor: "Color del menú lateral",
  fontSize: "Tamaño de letra",
  aiEnabled: "Esther Infinity",
  notificationsEnabled: "Notificaciones",
  advancedSecurityEnabled: "Seguridad avanzada",
  auditLogEnabled: "Registrar accesos a módulos",
  auditRetentionDays: "Conservación de registros de auditoría",
  datosClinica: "Datos de la clínica",
  sucursales: "Sucursales",
  marca: "Marca de la clínica (logo y color)",
};

type Props = {
  onToast: (msg: string) => void;
};

type ExtraSidebarColor = {
  id: string;
  label: string;
  hex: string;
};

const EXTRA_SIDEBAR_COLORS: ExtraSidebarColor[] = [
  {
    id: "blanco",
    label: "Blanco",
    hex: "#ffffff",
  },
  {
    id: "negro",
    label: "Negro",
    hex: "#000000",
  },
];

/**
 * Lista única de colores del sidebar: los de settings-store más los extra,
 * sin duplicados (blanco y negro ya están en settings-store).
 */
const ALL_SIDEBAR_COLORS: ExtraSidebarColor[] = [
  ...SIDEBAR_COLORS.map((color) => ({
    id: color.id as string,
    label: color.label,
    hex: color.hex,
  })),
  ...EXTRA_SIDEBAR_COLORS.filter((extra) => !SIDEBAR_COLORS.some((color) => color.id === extra.id)),
];

/* Cada carpeta lleva al módulo donde hoy viven esos documentos.
   TODO backend: almacenamiento de archivos con conteo real por carpeta. */
const DIRECTORIO_ITEMS = [
  {
    title: "Documentos clínicos",
    description: "Historias, consentimientos y formularios.",
    modulo: "Historia clínica",
    to: "/demo/historia",
    icon: FolderOpen,
  },
  {
    title: "Imágenes",
    description: "Fotos, radiografías y estudios visuales.",
    modulo: "Estudios",
    to: "/demo/estudios",
    icon: Image,
  },
  {
    title: "Recetas y estudios",
    description: "Recetas, órdenes y estudios complementarios.",
    modulo: "Recetas",
    to: "/demo/recetas",
    icon: ClipboardList,
  },
  {
    title: "Facturación",
    description: "Comprobantes, facturas y presupuestos.",
    modulo: "Facturación",
    to: "/demo/facturacion",
    icon: Receipt,
  },
  {
    title: "RRHH",
    description: "Legajos, contratos y capacitaciones.",
    modulo: "RRHH",
    to: "/demo/rrhh",
    icon: UserRound,
  },
];


export function ConfiguracionModule({ onToast }: Props) {
  const { clinic, plan } = useCloudEsther();

  // «/demo/configuracion#miplan» abre directo Mi plan (módulos adicionales y capacidad)
  const [tab, setTab] = useState<TabId>(() =>
    typeof window !== "undefined" && window.location.hash === "#miplan" ? "miplan" : "general",
  );
  // Si se cambia a un plan que no incluye la pestaña abierta, se vuelve a General.
  useEffect(() => {
    const t = TABS.find((x) => x.id === tab);
    if (t?.min && planLevel(plan) < t.min) setTab("general");
  }, [plan, tab]);

  const [settings, setSettings] = useState<ClinicSettings>(DEFAULT_SETTINGS);
  const { clinicId, sesion } = useSesion();
  // Ajustes de la empresa de la sesión (se recargan si cambia la sesión).
  const tenant = useTenantActual();

  useEffect(() => {
    setSettings(cargarSettings(clinic));
  }, [clinic, tenant]);

  const actualizar = <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => {
    // Sobre lo último guardado: las sedes se editan aparte (SedesEditor) y no se deben pisar
    const next = {
      ...settings,
      ...cargarSettings(clinic),
      [key]: value,
    };

    setSettings(next);
    guardarSettings(clinic, next);
    // Auditoría: los cambios de configuración se registran siempre.
    if (clinicId && sesion)
      registrarEventoAuditoria(clinicId, {
        usuario: sesion.usuario.nombre,
        email: sesion.usuario.email,
        rol: "Propietario",
        tipo: "Configuración",
        accion: `Cambió «${ETIQUETA_AJUSTE[key] ?? String(key)}»`,
        modulo: "Configuración",
      });
  };

  const avanzada = planLevel(plan) >= 3;
  const visibles = TABS.filter((t) => !t.min || planLevel(plan) >= t.min);

  return (
    <div>
      <div className="relative">
        <section className="relative overflow-hidden rounded-[30px] border border-primary/15 bg-gradient-to-br from-white via-white/96 to-primary/[0.045] shadow-[0_20px_55px_-38px_rgba(76,29,149,0.55)]">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-primary/55 via-primary to-pink-400/60" />
          <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-primary/[0.055] blur-2xl" />
          <div className="relative p-5 md:p-7">
            <ConfiguracionHeader
              conPro={planLevel(plan) >= 2}
              avanzada={avanzada}
              planNombre={PLANS[plan].name}
            />
            <nav
              className="mt-5 flex flex-wrap gap-1.5 rounded-2xl border border-primary/10 bg-primary/[0.025] p-1.5"
              aria-label="Secciones de configuración"
            >
              {visibles.map((item) => {
                const Icon = item.icon;
                const activo = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-pressed={activo}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                      activo
                        ? "bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(124,58,237,0.8)]"
                        : "text-muted-foreground hover:bg-card hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </section>

        <div className="mt-5">
          {tab === "general" && (
            <GeneralTab
              settings={settings}
              actualizar={actualizar}
              onToast={onToast}
              nombreSesion={sesion?.clinica.nombre ?? ""}
            />
          )}
          {tab === "general" && <TusPaginas onToast={onToast} />}
          {tab === "general" && <FeriadosConfig pais={settings.datosClinica.pais} onToast={onToast} />}
          {tab === "general" && <TusDatos settings={settings} actualizar={actualizar} onToast={onToast} />}

          {tab === "miplan" && <MiPlanStartTab onToast={onToast} />}

          {tab === "vercomo" && <VistaComoTab />}

          {tab === "profesionales" && <ProfesionalesTab onToast={onToast} />}

          {tab === "directorio" && <DirectorioTab />}

          {tab === "apariencia" && (
            <>
              <AparienciaTab
                settings={settings}
                actualizar={actualizar}
                nivel={nivelModulo("configuracion", plan)}
              />
              <MarcaClinicaCard
                settings={settings}
                actualizar={actualizar}
                habilitada={planLevel(plan) >= 3}
                onToast={onToast}
              />
            </>
          )}

          {tab === "notificaciones" && (
            <NotificacionesTab settings={settings} actualizar={actualizar} onToast={onToast} />
          )}

          {tab === "integraciones" && <IntegracionesTab irAMiPlan={() => setTab("miplan")} />}

          {tab === "seguridad" && (
            <SeguridadAuditoria
              plan={plan}
              settings={settings}
              actualizar={actualizar}
              onToast={onToast}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     MI PLAN (solo Start) — sumar módulos                    */
/* -------------------------------------------------------------------------- */

/** Pestaña «Mi plan» de Configuración: cada plan ve su plan actual, cambia el odontograma 2D/3D y
    suma los módulos adicionales (misma tarjeta que Pro/Plus también tienen en Facturación). */
function MiPlanStartTab({ onToast }: { onToast: (m: string) => void }) {
  const { plan } = useCloudEsther();
  return (
    <div className="space-y-4">
      <div className={`${CARD} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_14px_30px_-14px_rgba(124,58,237,0.9)]">
              <Crown className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary/75">
                Tu plan
              </p>
              <p className="font-display text-lg font-bold tracking-tight">
                Plan {PLANS[plan].name}
              </p>
            </div>
          </div>
          <p className="max-w-sm text-[12px] leading-relaxed text-muted-foreground">
            Cambiá el odontograma entre 2D y 3D, y sumá los módulos que tu plan no incluye sin
            cambiar de plan. El cargo se agrega a tu próxima factura de Cloud Esther.
          </p>
        </div>
      </div>

      <ModulosAdicionales onToast={onToast} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                 VER COMO — preview del menú por rol                        */
/* -------------------------------------------------------------------------- */

/** Apartado «Ver como»: el dueño elige un rol y ve un PREVIEW de cómo le quedaría el menú a esa
    persona, según los permisos que configuró en Accesos. No cambia el menú real ni ningún dato. */
function VistaComoTab() {
  const { plan } = useCloudEsther();
  const real = useClinicaReal();
  const slug = real?.slug ?? SLUG_DEMO;
  const [rol, setRol] = useState<RolVista | null>(null);
  const { ve } = useVistaRol(rol, slug);
  const activo = ROLES_VISTA.find((r) => r.id === rol);

  const delPlan = MODULES.filter((m) => availableIn(m, plan) && m.id !== "admin");
  const visibles = delPlan.filter((m) => ve(m.id));
  const grupos = [...new Set(delPlan.map((m) => m.group))];

  const Pill = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-all ${
        on
          ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-[0_8px_18px_-10px_rgba(124,58,237,0.9)]"
          : "bg-card text-muted-foreground ring-1 ring-primary/15 hover:-translate-y-0.5 hover:text-foreground hover:ring-primary/30"
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-5`}>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_14px_30px_-14px_rgba(124,58,237,0.9)]">
            <Eye className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary/75">Ver como</p>
            <p className="font-display text-lg font-bold tracking-tight">Previsualizá el menú por rol</p>
          </div>
        </div>
        <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">
          Elegí un rol y mirá acá abajo cómo le queda el menú a esa persona, según los permisos que
          configuraste en Accesos → «Qué ve cada rol». Es solo una vista previa: no cambia el menú
          real ni ningún dato.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Pill on={!rol} onClick={() => setRol(null)}>Dueño</Pill>
          {ROLES_VISTA.map((r) => (
            <Pill key={r.id} on={rol === r.id} onClick={() => setRol(r.id)}>
              {r.label}
            </Pill>
          ))}
        </div>
      </div>

      {/* Preview del menú */}
      <div className={`${CARD} overflow-hidden p-0`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-gradient-to-br from-primary/[0.05] to-transparent px-5 py-3">
          <p className="text-sm font-semibold">
            {activo ? `Así ve el menú ${activo.label}` : "Tu menú completo (Dueño)"}
          </p>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            Ve {visibles.length} de {delPlan.length} módulos
          </span>
        </div>
        <div className="space-y-4 p-5">
          {grupos.map((g) => {
            const items = visibles.filter((m) => m.group === g);
            if (!items.length) return null;
            return (
              <div key={g}>
                <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="h-1 w-3 rounded-full bg-gradient-to-r from-primary to-fuchsia-500" />
                  {g}
                </p>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center gap-2.5 rounded-xl border border-primary/10 bg-background/70 px-3 py-2"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <ModuleIcon name={m.icon} className="size-4" />
                      </span>
                      <span className="truncate text-[13px] font-semibold">{m.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {rol && visibles.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Con los permisos actuales, este rol no ve ningún módulo del menú.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               HEADER                                       */
/* -------------------------------------------------------------------------- */

function ConfiguracionHeader({
  avanzada,
  planNombre,
  conPro,
}: {
  avanzada: boolean;
  planNombre: string;
  conPro: boolean;
}) {
  const { setPlan, planContratado } = useCloudEsther();
  return (
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-primary/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            <Settings className="size-3.5" />
            Sistema
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${avanzada ? "border-primary/20 bg-primary/10 text-primary" : "border-sky-200 bg-sky-50 text-sky-700"}`}
          >
            Plan {planNombre}
          </span>
        </div>
        <h1 className="mt-4 text-[32px] font-bold tracking-[-0.035em] md:text-[40px]">
          Configuración
        </h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground md:text-sm">
          {avanzada
            ? "Datos de la clínica, profesionales, apariencia, documentos, notificaciones, integraciones y seguridad y auditoría."
            : conPro
              ? "Datos de la clínica, profesionales, apariencia, documentos, notificaciones e integraciones. Seguridad y auditoría vienen con Plus y Enterprise."
              : "Datos de la clínica, profesionales, modo oscuro y notificaciones. Documentos, integraciones y más opciones de apariencia vienen con Pro."}
        </p>
      </div>
      {!avanzada && !planContratado && (
        <button type="button" className="btn-ce-outline" onClick={() => setPlan("avanzada")}>
          Probar Seguridad y auditoría (Plus)
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                GENERAL                                     */
/* -------------------------------------------------------------------------- */

/* Sucursales (sedes) de la clínica: la misma lista que Multiempresa (ver SedesEditor). */
function SucursalesCard({ onToast, nombreClinica }: { onToast: (msg: string) => void; nombreClinica: string }) {
  return (
    <div className={`${CARD} p-5 xl:col-span-full`}>
      <SectionHeader
        icon={Building2}
        title="Sucursales"
        description="Las sedes de tu clínica, con su dirección, teléfono y horario. Se usan en la Agenda, los turnos online, Finanzas, Inventario y Equipo."
      />
      <div className="mt-4">
        <SedesEditor onToast={onToast} nombreClinica={nombreClinica} />
      </div>
    </div>
  );
}

function GeneralTab({
  settings,
  actualizar,
  onToast,
  nombreSesion,
}: {
  settings: ClinicSettings;
  actualizar: <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => void;
  onToast: (msg: string) => void;
  nombreSesion: string;
}) {
  // El interruptor de Esther Infinity solo existe en planes con IA (Plus y Enterprise).
  const conIA = useConIA();
  const { plan } = useCloudEsther();
  // País: solo los que el dueño de Cloud Esther tiene seleccionados para vender.
  const paisesVenta = usePaisesSeleccionados();
  // El país de la clínica siempre aparece, aunque hoy no se venda ahí
  const paises =
    settings.datosClinica.pais && !paisesVenta.some((p) => p.codigo === settings.datosClinica.pais)
      ? [...paisesVenta, ...PAISES_BASE.filter((p) => p.codigo === settings.datosClinica.pais)]
      : paisesVenta;
  const [datos, setDatos] = useState<DatosClinica>(settings.datosClinica);
  useEffect(() => setDatos(settings.datosClinica), [settings.datosClinica]);
  const set = (k: keyof DatosClinica) => (e: { target: { value: string } }) =>
    setDatos((d) => ({ ...d, [k]: e.target.value }));
  const paisElegido = paises.find((p) => p.codigo === datos.pais);
  // La identificación fiscal como se llama en el país de la clínica (y si está bien escrita)
  const idf = idFiscalDe(datos.pais);
  const [errorFiscal, setErrorFiscal] = useState("");
  const revisarFiscal = (v: string) => {
    const e = v.trim() ? idf.validar(v) : null;
    setErrorFiscal(e ?? "");
    return e;
  };
  const guardarDatos = () => {
    const fiscal = datos.identificacionFiscal.trim();
    if (fiscal && revisarFiscal(fiscal)) return onToast(`Revisá el ${idf.nombre} antes de guardar`);
    const limpios: DatosClinica = {
      ...datos,
      nombre: capitalizarSede(datos.nombre) || nombreSesion,
      identificacionFiscal: fiscal ? idf.formatear(fiscal) : "",
      direccion: datos.direccion.trim(),
      telefono: datos.telefono.trim(),
      email: datos.email.trim().toLowerCase(),
    };
    setDatos(limpios);
    actualizar("datosClinica", limpios);
    // Facturación usa los mismos datos: se completan solos (sin pisar lo que ya cargaste ahí)
    const antes = settings.datosClinica;
    setFacturacion("config", (c) => {
      const sinComprobantes = storeFacturacion.leer().comprobantes.length === 0;
      return {
        ...c,
        ...(limpios.pais && sinComprobantes && PAISES_FISCALES.some((p) => p.id === limpios.pais) ? { pais: limpios.pais as ConfigFiscal["pais"] } : {}),
        ...(!c.idFiscal.trim() || c.idFiscal === antes.identificacionFiscal ? { idFiscal: limpios.identificacionFiscal } : {}),
        ...(!c.razonSocial.trim() || c.razonSocial === antes.nombre ? { razonSocial: limpios.nombre } : {}),
        ...(!c.domicilio.trim() || c.domicilio === antes.direccion ? { domicilio: limpios.direccion } : {}),
      };
    });
    onToast("Datos de la clínica guardados: salen así en recetas, presupuestos, comprobantes y el portal");
  };
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.1fr_1fr_300px]">
      <SucursalesCard onToast={onToast} nombreClinica={datos.nombre || nombreSesion} />
      <div className={`${CARD} p-5`}>
        <SectionHeader
          icon={Building2}
          title="Información de la clínica"
          description="Datos principales de tu clínica u organización."
        />

        <div className="mt-5 space-y-3">
          <CampoTexto
            label="Nombre de la clínica"
            value={datos.nombre}
            placeholder={nombreSesion || "Nombre de tu clínica"}
            onChange={set("nombre")}
          />
          <label className="block">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              País
            </span>
            <Seleccion value={datos.pais} onChange={set("pais")} className={CAMPO}>
              <option value="">Elegí el país</option>
              {paises.map((p) => (
                <option key={p.id} value={p.codigo}>
                  {bandera(p.codigo)} {p.nombre}
                </option>
              ))}
            </Seleccion>
            {paisElegido && (
              <span className="mt-1 block text-[11px] text-muted-foreground">
                {paisElegido.moneda} · {paisElegido.impuesto} · {paisElegido.facturacion}
              </span>
            )}
          </label>
          <div>
            <CampoTexto
              label={idf.nombre}
              value={datos.identificacionFiscal}
              placeholder={idf.ejemplo ? `Ej. ${idf.ejemplo}` : "Sin completar"}
              onChange={(e) => {
                set("identificacionFiscal")(e);
                if (errorFiscal) revisarFiscal(e.target.value);
              }}
              onBlur={() => {
                if (!revisarFiscal(datos.identificacionFiscal) && datos.identificacionFiscal.trim())
                  setDatos((d) => ({ ...d, identificacionFiscal: idf.formatear(d.identificacionFiscal) }));
              }}
            />
            {errorFiscal && <p className="mt-1 text-[11px] font-medium text-rose-600">{errorFiscal}</p>}
          </div>
          <CampoTexto label="Dirección" value={datos.direccion} onChange={set("direccion")} />
          <CampoTexto
            label="Teléfono"
            type="tel"
            value={datos.telefono}
            onChange={set("telefono")}
          />
          <CampoTexto
            label="Email de contacto"
            type="email"
            value={datos.email}
            onChange={set("email")}
          />
        </div>

        <button type="button" onClick={guardarDatos} className="btn-ce mt-4">
          <CheckCircle2 className="size-4" />
          Guardar cambios
        </button>
      </div>

      <div className={`${CARD} p-5`}>
        <SectionHeader
          icon={CaraEsther}
          title="Preferencias generales"
          description="Configurá el comportamiento de la plataforma."
        />

        <div className="mt-4 divide-y divide-border/60">
          <FilaSwitch
            icon={Moon}
            titulo="Modo oscuro"
            descripcion="Activa el modo oscuro para toda la aplicación."
            checked={settings.darkModePage}
            onChange={(value) => actualizar("darkModePage", value)}
          />

          {conIA && (
            <FilaSwitch
              icon={CaraEsther}
              titulo="Esther Infinity"
              descripcion="Asistente inteligente disponible en la plataforma."
              checked={settings.aiEnabled}
              onChange={(value) => {
                actualizar("aiEnabled", value);
                onToast(value ? "Esther Infinity activada" : "Esther Infinity desactivada");
              }}
            />
          )}

        </div>
      </div>

      <PreviewSidebar settings={settings} actualizar={actualizar} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              PROFESIONALES                                 */
/* -------------------------------------------------------------------------- */

function ProfesionalesTab({ onToast }: { onToast: (msg: string) => void }) {
  // El equipo real de la empresa (Equipo profesional), no una lista fija.
  const { miembros } = useEquipo();
  const [busqueda, setBusqueda] = useState("");
  const texto = busqueda.trim().toLowerCase();
  const odontologos = miembros.filter((m) => m.role === "odontologo");
  const ESTADO: Record<string, { label: string; clase: string }> = {
    activo: { label: "Activo", clase: "bg-emerald-500/10 text-emerald-600" },
    pendiente: { label: "Pendiente", clase: "bg-amber-500/10 text-amber-600" },
    inactivo: { label: "Inactivo", clase: "bg-muted text-muted-foreground" },
  };
  const profesionales = odontologos
    .filter((m) =>
      `${m.firstName} ${m.lastName} ${(m.specialties ?? []).join(" ")}`
        .toLowerCase()
        .includes(texto),
    )
    .map((m) => ({
      initials: `${m.firstName[0] ?? ""}${m.lastName[0] ?? ""}`.toUpperCase(),
      name: `${m.firstName} ${m.lastName}`.trim(),
      specialty: m.specialties?.join(", ") || "Odontología general",
      status: ESTADO[m.status]?.label ?? m.status,
      statusClass: ESTADO[m.status]?.clase ?? "bg-muted text-muted-foreground",
    }));
  const activos = odontologos.filter((m) => m.status === "activo").length;

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-5`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <SectionHeader
            icon={Users}
            title="Profesionales"
            description="Gestioná los profesionales que forman parte de tu clínica."
          />

          <a
            href="/demo/equipo-profesional"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            Abrir equipo profesional
            <ExternalLink className="size-3.5" />
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard icon={Users} label="Profesionales" value={String(odontologos.length)} />

          <StatCard icon={CheckCircle2} label="Activos" value={String(activos)} />

          <StatCard
            icon={Clock3}
            label="Pendientes"
            value={String(odontologos.filter((m) => m.status === "pendiente").length)}
          />
        </div>

        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar profesionales..."
            className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {profesionales.map((profesional, index) => (
          <div key={`${profesional.initials}-${index}`} className={`${CARD} p-5`}>
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                {profesional.initials}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-display text-sm font-bold text-foreground">
                    {profesional.name}
                  </p>

                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${profesional.statusClass}`}
                  >
                    {profesional.status}
                  </span>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">{profesional.specialty}</p>
              </div>
            </div>

            <div className="mt-4 border-t border-border/60 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Agenda</span>

                <span className="font-semibold text-foreground">Disponible</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <InfoBanner
        icon={Users}
        title="Estructura preparada"
        description="Esta sección utiliza la estructura actual de profesionales como base visual. Más adelante podés reemplazar estos datos directamente por los del backend."
        onClick={() => onToast("Sección de profesionales")}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                DIRECTORIO                                  */
/* -------------------------------------------------------------------------- */

function DirectorioTab() {
  return (
    <div className="space-y-4">
      <div className={`${CARD} p-5`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeader
            icon={FolderOpen}
            title="Directorio"
            description="Gestioná los archivos y documentos de tu clínica."
          />
        </div>

        <div className="mt-4 rounded-xl border border-primary/10 bg-primary/[0.045] p-3">
          <div className="flex items-start gap-2.5">
            <FolderOpen className="mt-0.5 size-4 shrink-0 text-primary" />

            <p className="text-xs leading-relaxed text-muted-foreground">
              El directorio agrupa los documentos de tu clínica por tipo. Tocá una carpeta para ir
              al módulo donde están. El almacenamiento centralizado de archivos (con espacio usado y
              cantidad por carpeta) se habilita cuando se conecte el servidor.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DIRECTORIO_ITEMS.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.title}
              to={item.to as never}
              className={`${CARD} group block p-5 text-left transition hover:-translate-y-0.5 hover:border-primary/30`}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
                  <Icon className="size-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-foreground">{item.title}</p>

                  <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                </div>

                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>

              <div className="mt-4 border-t border-border/60 pt-3 text-[11px] font-medium text-muted-foreground">
                Están en <span className="font-semibold text-primary">{item.modulo}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                APARIENCIA                                  */
/* -------------------------------------------------------------------------- */

function AparienciaTab({
  settings,
  actualizar,
  nivel,
}: {
  settings: ClinicSettings;
  actualizar: <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => void;
  nivel: NivelModulo;
}) {
  // Start: solo modo oscuro. Pro: modo oscuro y menú lateral. Plus y Enterprise: todo.
  const conMenu = nivel !== "basico";
  const conLetra = nivel === "completo";
  const modoOscuro = (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-bold text-foreground">Modo oscuro</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Activá el tema oscuro de la plataforma.
        </p>
      </div>
      <ToggleSwitch
        checked={settings.darkModePage}
        onChange={(value) => actualizar("darkModePage", value)}
        label="Modo oscuro"
      />
    </div>
  );
  if (!conMenu) {
    return (
      <div className={`${CARD} max-w-2xl p-5`}>
        <SectionHeader
          icon={Palette}
          title="Apariencia"
          description="Elegí entre el tema claro y el oscuro."
        />
        <div className="mt-5">{modoOscuro}</div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_340px]">
      <div className={`${CARD} p-5`}>
        <SectionHeader
          icon={Palette}
          title="Apariencia"
          description="Personalizá cómo se ve Cloud Esther para tu clínica."
        />

        <div className="mt-5">
          <p className="text-xs font-bold text-foreground">Color del sidebar</p>

          <p className="mt-1 text-[11px] text-muted-foreground">
            Elegí el color principal del menú lateral.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {ALL_SIDEBAR_COLORS.map((color) => {
              const activo = settings.sidebarColor === color.id;

              return (
                <ColorOption
                  key={color.id}
                  label={color.label}
                  hex={color.hex}
                  activo={activo}
                  onClick={() => actualizar("sidebarColor", color.id as SidebarColor)}
                />
              );
            })}
          </div>
        </div>

        <div className="mt-6 border-t border-border/60 pt-5">{modoOscuro}</div>

        <div className="mt-4 border-t border-border/60 pt-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-foreground">Sidebar oscuro</p>

              <p className="mt-1 text-xs text-muted-foreground">
                Oscurece el color elegido del menú lateral. El negro siempre se ve oscuro.
              </p>
            </div>

            <ToggleSwitch
              checked={settings.darkModeSidebar}
              onChange={(value) => actualizar("darkModeSidebar", value)}
              label="Sidebar oscuro"
            />
          </div>
        </div>

        {conLetra && (
          <div className="mt-5 border-t border-border/60 pt-5">
            <p className="text-xs font-bold text-foreground">Tamaño de letra</p>

            <p className="mt-1 text-[11px] text-muted-foreground">
              Ajustá el tamaño del texto en toda la plataforma.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {FONT_SIZES.map((font) => {
                const activo = settings.fontSize === font.id;

                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => actualizar("fontSize", font.id as FontSize)}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      activo
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background text-foreground hover:bg-muted/60"
                    }`}
                  >
                    <Type className="mr-1.5 inline-block size-3.5" />
                    {font.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <PreviewSidebar settings={settings} actualizar={actualizar} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              NOTIFICACIONES                                */
/* -------------------------------------------------------------------------- */

function NotificacionesTab({
  onToast,
}: {
  settings: ClinicSettings;
  actualizar: <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => void;
  onToast: (msg: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <SectionHeader
          icon={Bell}
          title="Tus avisos"
          description="Cada persona elige qué avisos recibe y por dónde. Lo que elegís acá es solo para vos."
        />
        <Link to={"/demo/notificaciones" as never} hash="preferencias" className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/[0.05]">
          Qué ves en la app <ChevronRight className="size-4" />
        </Link>
      </div>
      <AvisosEnEsteDispositivo onToast={onToast} />
      <AvisosPorCorreo onToast={onToast} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              INTEGRACIONES                                 */
/* -------------------------------------------------------------------------- */

function IntegracionesTab({ irAMiPlan }: { irAMiPlan: () => void }) {
  const { catalogo, incluido, estadoReal, textoEstado, detalle } = useIntegracionesReales();
  const delPlan = catalogo.filter(incluido);
  const fuera = catalogo.length - delPlan.length;
  const ORDEN = { conectado: 0, "sin-conectar": 1, demo: 2, "no-pais": 3, proximamente: 4 } as const;
  const lista = [...delPlan].sort((x, y) => ORDEN[estadoReal(x)] - ORDEN[estadoReal(y)]);
  const conectadas = delPlan.filter((c) => estadoReal(c) === "conectado").length;
  const listas = delPlan.filter((c) => !["proximamente", "no-pais"].includes(estadoReal(c))).length;
  const enDemo = delPlan.some((c) => estadoReal(c) === "demo");
  return (
    <div className="space-y-4">
      <div className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <SectionHeader
          icon={PlugZap}
          title="Integraciones"
          description={`El mismo estado que en el módulo Integraciones: ${listas} de ${delPlan.length} listas para usar en tu plan${enDemo ? " (en el demo se simulan)" : `, ${conectadas} conectadas`}.`}
        />
        <Link
          to={"/demo/integraciones" as never}
          className="inline-flex items-center gap-1.5 rounded-xl border border-primary/15 bg-white px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary/[0.05]"
        >
          Ir a Integraciones <ChevronRight className="size-4" />
        </Link>
      </div>

      <div data-movil="1col" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {lista.map((c) => {
          const Icon = ICONOS_INTEGRACION[c.icon] ?? PlugZap;
          const e = estadoReal(c);
          const apagado = e === "proximamente" || e === "no-pais";
          const badge =
            e === "conectado"
              ? "bg-emerald-50 text-emerald-700"
              : e === "sin-conectar"
                ? "bg-amber-50 text-amber-700"
                : e === "demo"
                  ? "bg-sky-50 text-sky-700"
                  : "bg-muted text-muted-foreground";
          const punto =
            e === "conectado"
              ? "bg-emerald-500"
              : e === "sin-conectar"
                ? "bg-amber-500"
                : e === "demo"
                  ? "bg-sky-500"
                  : "bg-muted-foreground/50";
          return (
            <div key={c.id} className={`${CARD} flex flex-col p-5`}>
              <div className="flex items-start gap-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${apagado ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}
                >
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-foreground">{c.nombre}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detalle(c)}</p>
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${badge}`}>
                  <span className={`size-1.5 rounded-full ${punto}`} />
                  {textoEstado(c, e)}
                </span>
                {!apagado && (
                  <Link to={"/demo/integraciones" as never} className="text-xs font-semibold text-primary hover:underline">
                    {e === "sin-conectar" ? "Conectar" : "Ver"}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {fuera > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          {fuera === 1 ? "Hay 1 integración más" : `Hay ${fuera} integraciones más`} en planes superiores.{" "}
          <button type="button" className="font-semibold text-primary hover:underline" onClick={irAMiPlan}>
            Ver Mi plan
          </button>
        </p>
      )}
    </div>
  );
}

function TusPaginas({ onToast }: { onToast: (msg: string) => void }) {
  const real = useClinicaReal();
  const { plan } = useCloudEsther();
  const [origen, setOrigen] = useState("");
  useEffect(() => setOrigen(window.location.origin), []);
  const slug = real?.slug ?? "demo";
  const paginas = [
    { t: "Página de turnos", d: "Tus pacientes sacan turno solos, las 24 horas.", url: `${origen}/turnos/${slug}`, ok: true },
    {
      t: "Portal del paciente",
      d: plan === "grupo" ? "Cada paciente ve sus turnos, papeles y pagos desde el celular." : "Incluido en Enterprise.",
      url: `${origen}/mi-portal/${slug}`,
      ok: plan === "grupo" && !!real,
    },
  ];
  return (
    <div className={`${CARD} mt-4 p-5`}>
      <SectionHeader icon={Globe} title="Tus páginas para pacientes" description="Las direcciones públicas de tu clínica: compartilas en Instagram, Google o WhatsApp." />
      <div data-movil="1col" className="mt-4 grid gap-3 md:grid-cols-2">
        {paginas.map((p) => (
          <div key={p.t} className="rounded-2xl border border-primary/12 bg-primary/[0.03] p-4">
            <p className="text-sm font-semibold">{p.t}</p>
            <p className="text-xs text-muted-foreground">{p.d}</p>
            <p className="mt-2 truncate rounded-xl bg-white px-3 py-2 font-mono text-[11px] ring-1 ring-primary/10 dark:bg-card">{p.url}</p>
            {p.ok ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <a href={p.url} target="_blank" rel="noreferrer" className="btn-ce !min-h-9 !px-3 !text-xs">
                  <ExternalLink className="size-3.5" /> Ver página
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(p.url).catch(() => {});
                    onToast("Link copiado");
                  }}
                  className="btn-ce-outline !min-h-9 !px-3 !text-xs"
                >
                  <Copy className="size-3.5" /> Copiar link
                </button>
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {plan === "grupo" ? "Se usa con una clínica real (el paciente entra con su código)." : "Disponible en el plan Enterprise."}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function FeriadosConfig({ pais, onToast }: { pais: string; onToast: (msg: string) => void }) {
  const real = useClinicaReal();
  const puedeEditar = !real || real.rol === "admin";
  useEffect(() => {
    if (window.location.hash === "#feriados")
      window.setTimeout(() => document.getElementById("feriados")?.scrollIntoView({ behavior: "smooth" }), 300);
  }, []);
  return (
    <div id="feriados" className={`${CARD} mt-4 scroll-mt-24 p-5`}>
      <SectionHeader
        icon={CalendarX}
        title="Feriados y días que cerrás"
        description="La Agenda los marca y los turnos online no ofrecen horarios esos días."
      />
      <div className="mt-4">
        <FeriadosClinica pais={real?.sesion.clinica.pais || pais} puedeEditar={puedeEditar} onToast={onToast} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                 TUS DATOS: copia completa en Excel                          */
/* -------------------------------------------------------------------------- */

function TusDatos({
  settings,
  actualizar,
  onToast,
}: {
  settings: ClinicSettings;
  actualizar: <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => void;
  onToast: (msg: string) => void;
}) {
  const real = useClinicaReal();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const [bajando, setBajando] = useState<string | null>(null);
  if (!montado || (real && real.rol !== "admin")) return null;
  const ultima = settings.ultimaCopia;
  const dias = ultima ? Math.floor((Date.now() - new Date(ultima.fecha).getTime()) / 86_400_000) : null;
  const por = real?.sesion.usuario.nombre || real?.sesion.usuario.email || "Administrador";
  const bajar = async () => {
    setBajando("Preparando…");
    try {
      const r = await descargarCopiaCompleta({
        clinica: settings.datosClinica.nombre || real?.sesion.clinica.nombre || "",
        por,
        extras: [
          { etiqueta: "Datos de la clínica", datos: { ...settings.datosClinica } },
          ...(settings.sucursales.length ? [{ etiqueta: "Sedes", datos: settings.sucursales }] : []),
        ],
        alAvanzar: (t) => setBajando(`Juntando ${t}…`),
      });
      actualizar("ultimaCopia", { fecha: new Date().toISOString(), por, hojas: r.hojas, filas: r.filas });
      onToast(r.filas ? `Listo: ${r.filas} filas en ${r.hojas} ${r.hojas === 1 ? "hoja" : "hojas"}` : "Listo: todavía no hay datos cargados");
    } catch {
      onToast("No se pudo armar la copia. Probá de nuevo en un rato.");
    } finally {
      setBajando(null);
    }
  };
  return (
    <div className={`${CARD} mt-4 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          icon={Download}
          title="Tus datos"
          description="Bajá una copia de todo lo de tu clínica en un Excel: pacientes, turnos, fichas, cobros, equipo y más. Son tus datos."
        />
        <button type="button" className="btn-ce" disabled={!!bajando} onClick={() => void bajar()}>
          <Download className="size-4" /> {bajando ?? "Descargar todo (Excel)"}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs">
        {ultima ? (
          <span className="text-muted-foreground">
            Última copia: <b className="text-foreground">{new Date(ultima.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</b>{" "}
            ({dias === 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`}) por {ultima.por} · {ultima.filas} filas
          </span>
        ) : (
          <span className="text-muted-foreground">Todavía no bajaste ninguna copia.</span>
        )}
        {(dias === null || dias > 30) && (
          <span className="rounded-full bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700">Te recomendamos bajar una por mes</span>
        )}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Las claves y contraseñas no salen en la copia. Las imágenes quedan en la nube y en el Excel va su enlace. Guardala en un lugar seguro: tiene datos de salud de tus pacientes.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                COMPONENTES                                 */
/* -------------------------------------------------------------------------- */

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Settings;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
        <Icon className="size-4.5" />
      </span>

      <div className="min-w-0">
        <h2 className="font-display text-base font-bold tracking-tight text-foreground">{title}</h2>

        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function FilaSwitch({
  icon: Icon,
  titulo,
  descripcion,
  checked,
  onChange,
}: {
  icon: typeof Settings;
  titulo: string;
  descripcion: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
          <Icon className="size-4" />
        </span>

        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-foreground">{titulo}</p>

          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{descripcion}</p>
        </div>
      </div>

      <ToggleSwitch checked={checked} onChange={onChange} label={titulo} />
    </div>
  );
}


const CAMPO =
  "h-11 w-full rounded-lg border border-border/70 bg-background px-3 text-base text-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 sm:h-9 sm:text-xs";

function CampoTexto({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  onBlur,
}: {
  label: string;
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  placeholder?: string;
  type?: string;
  onBlur?: () => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder ?? "Sin completar"}
        className={CAMPO}
      />
    </label>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Settings;
  label: string;
  value: string;
}) {
  return (
    <div className={`${INNER_CARD} p-4`}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
          <Icon className="size-4" />
        </span>

        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      </div>

      <p className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function ActividadRow({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Settings;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3 py-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
        <Icon className="size-4" />
      </span>

      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>

        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}


function InfoBanner({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: typeof Settings;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-primary/10 bg-primary/[0.045] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
          <Icon className="size-4" />
        </span>

        <div>
          <p className="text-xs font-bold text-foreground">{title}</p>

          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClick}
        className="shrink-0 rounded-lg border border-primary/20 bg-background px-3 py-2 text-[11px] font-bold text-primary"
      >
        Entendido
      </button>
    </div>
  );
}

function ColorOption({
  label,
  hex,
  activo,
  onClick,
}: {
  label: string;
  hex: string;
  activo: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-2.5 text-left transition-all ${
        activo
          ? "border-primary bg-primary/[0.06] shadow-sm"
          : "border-border/60 bg-background hover:border-primary/30"
      }`}
    >
      <span
        className={`relative block h-12 rounded-lg border ${
          label === "Blanco" ? "border-border" : "border-transparent"
        }`}
        style={{ backgroundColor: hex }}
      >
        {activo && (
          <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-white shadow">
            <CheckCircle2 className="size-3.5 text-primary" />
          </span>
        )}
      </span>

      <span className="mt-2 block text-[10px] font-bold text-foreground">{label}</span>
    </button>
  );
}

function PreviewSidebar({
  settings,
  actualizar,
}: {
  settings: ClinicSettings;
  actualizar: <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => void;
}) {
  const selectedColor =
    ALL_SIDEBAR_COLORS.find((color) => color.id === settings.sidebarColor)?.hex ?? "#7c3aed";

  // Misma paleta que el sidebar real (claro / oscuro y casos blanco y negro).
  const paleta = buildSidebarPalette(selectedColor, settings.darkModeSidebar);
  return (
    <div className={`${CARD} p-4`}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.6)]">
          <Palette className="size-4" />
        </span>

        <div>
          <p className="text-sm font-bold text-foreground">Vista previa</p>

          <p className="text-[10px] text-muted-foreground">Así se verá tu sidebar.</p>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border/60 shadow-sm">
        <div
          className="p-3"
          style={{ ...paleta, background: "var(--sidebar)", color: "var(--sidebar-foreground)" }}
        >
          <div className="flex items-center gap-2">
            <span
              className="grid size-7 place-items-center rounded-lg text-white"
              style={{ background: "linear-gradient(135deg,#b463f0,#4c1d95)" }}
            >
              <Settings className="size-3.5" />
            </span>
            <div>
              <p className="text-[10px] font-bold">Cloud Esther</p>
              <p className="text-[7px] opacity-60">Dental Suite</p>
            </div>
          </div>
          <div className="mt-4 space-y-1">
            {[
              "Dashboard",
              "Agenda y turnos",
              "Pacientes",
              "Historia clínica",
              "Odontograma",
              "Facturación",
              "Configuración",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[8px]"
                style={
                  item === "Configuración"
                    ? { background: "var(--sidebar-accent)", fontWeight: 700 }
                    : { opacity: 0.85 }
                }
              >
                {item}
                {item === "Agenda y turnos" && (
                  <span
                    className="rounded-full px-1.5 text-[7px] font-bold"
                    style={{
                      background: "var(--sidebar-primary)",
                      color: "var(--sidebar-primary-foreground)",
                    }}
                  >
                    3
                  </span>
                )}
              </div>
            ))}
          </div>
          <div
            className="mt-3 rounded-lg border px-2.5 py-2 text-[8px]"
            style={{ background: "var(--sidebar-accent)", borderColor: "var(--sidebar-border)" }}
          >
            Tu plan
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-muted-foreground">Modo oscuro</span>

          <ToggleSwitch
            checked={settings.darkModeSidebar}
            onChange={(value) => actualizar("darkModeSidebar", value)}
            label="Modo oscuro del sidebar"
          />
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-2 text-[10px] text-muted-foreground">
          <span
            className="size-3 rounded-full border border-border"
            style={{
              backgroundColor: selectedColor,
            }}
          />
          Sidebar seleccionado
        </div>
      </div>
    </div>
  );
}
