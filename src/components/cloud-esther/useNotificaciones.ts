import { useEffect, useRef } from "react";
import { MODULES, availableIn, useCloudEsther } from "@/lib/cloud-esther/data";
import { clinicaReal } from "@/lib/clinica/modo-clinica";

/** Quién es para las preferencias de avisos (su usuario; en el demo, «demo») */
export const quienSoyEnAvisos = () => clinicaReal()?.sesion.usuario.id ?? "demo";
import { storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { storeComunicacion } from "@/lib/cloud-esther/comunicacion-store";
import { usePacientes } from "@/lib/cloud-esther/pacientes";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import {
  diasParaVencer,
  nivelStock,
  storeInventario,
  sucursalesDelPlan,
} from "@/lib/cloud-esther/inventario-store";
import {
  storeNotificaciones,
  type CategoriaNotif,
  type EstadoNotif,
  type PrioridadNotif,
} from "@/lib/cloud-esther/notificaciones-store";
import { insightsRRHH, storeRRHH } from "@/lib/cloud-esther/rrhh-store";
import { estadoComprobante, saldo, storeFacturacion } from "@/lib/cloud-esther/facturacion-store";
import { storeFinanzas } from "@/lib/cloud-esther/finanzas-store";
import { useTodosLosRegistros } from "@/components/cloud-esther/PacienteSecciones";

/* Ubicación: src/components/cloud-esther/useNotificaciones.ts

   Junta en una sola lista las alertas automáticas (calculadas en vivo desde Agenda,
   Comunicación, Laboratorio, Inventario, Pacientes y Equipo) y los avisos creados a mano.
   Cada plan recibe solo las alertas de los módulos que tiene contratados.
   TODO backend: estas reglas pasan a ejecutarse en el servidor (jobs por clinicId). */

export type Notif = {
  id: string;
  origen: "auto" | "manual";
  titulo: string;
  detalle: string;
  categoria: CategoriaNotif;
  prioridad: PrioridadNotif;
  fecha: string; // ISO: cuándo ocurrió o para cuándo es
  vence: string; // yyyy-mm-dd o ""
  horaVence: string;
  asignado: string;
  creadaPor: string;
  accion?: { label: string; to: string };
  estado: EstadoNotif;
  /** Pasos para tildar (tareas de una rutina) */
  checklist?: { texto: string; hecho: boolean; quien?: string }[];
};

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sumarDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fechaCorta(iso: string) {
  return iso.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
}

const MODULO_DE_CATEGORIA: Partial<Record<CategoriaNotif, string>> = {
  Comunicación: "comunicaciones",
  Laboratorio: "laboratorio",
  Insumos: "inventario",
};

export function useNotificaciones() {
  const { plan } = useCloudEsther();
  const { manuales, estados, preferencias } = storeNotificaciones.usar();
  // Áreas que ESTA persona apagó para ella (cada uno elige qué ve en la app)
  const misOcultas = new Set(preferencias.ocultasPorPersona?.[quienSoyEnAvisos()] ?? []);
  const { turnos, espera, tareas } = storeAgenda.usar();
  const inventario = storeInventario.usar();
  storeRRHH.usar(); // recalcula las alertas de RRHH cuando cambian legajos o solicitudes
  const { conversaciones, recordatorios } = storeComunicacion.usar();
  const { pacientes } = usePacientes();
  const { miembros, especialidades } = useEquipo();
  const registros = useTodosLosRegistros();
  const { comprobantes } = storeFacturacion.usar();
  const { cuentasPagar } = storeFinanzas.usar();

  const tiene = (moduloId: string) => {
    const m = MODULES.find((x) => x.id === moduloId);
    return !!m && availableIn(m, plan);
  };
  const conComunicacion = tiene("comunicaciones");

  const hoy = hoyISO();
  const manana = sumarDias(hoy, 1);
  const auto: Omit<Notif, "estado" | "origen" | "vence" | "horaVence" | "creadaPor">[] = [];

  /* ── Agenda ── */
  const pendientesHoy = turnos.filter((t) => t.fecha === hoy && t.estado === "Pendiente");
  if (pendientesHoy.length) {
    auto.push({
      id: `agenda-hoy-${hoy}`,
      titulo: `${pendientesHoy.length} ${pendientesHoy.length === 1 ? "turno de hoy sin confirmar" : "turnos de hoy sin confirmar"}`,
      detalle: pendientesHoy.map((t) => `${t.hora} ${t.paciente}`).join(" · "),
      categoria: "Agenda",
      prioridad: "Urgente",
      fecha: `${hoy}T07:30:00`,
      asignado: "Recepción",
      accion: { label: "Ver agenda", to: "/demo/agenda" },
    });
  }
  const pendientesManana = turnos.filter((t) => t.fecha === manana && t.estado === "Pendiente");
  if (pendientesManana.length) {
    const sinAviso = pendientesManana.filter((t) => !recordatorios[t.id]).length;
    auto.push({
      id: `agenda-manana-${manana}`,
      titulo: `${pendientesManana.length} ${pendientesManana.length === 1 ? "turno de mañana sin confirmar" : "turnos de mañana sin confirmar"}`,
      detalle: `${pendientesManana.map((t) => `${t.hora} ${t.paciente}`).join(" · ")}${conComunicacion && sinAviso ? ` — ${sinAviso} sin recordatorio enviado` : ""}`,
      categoria: "Agenda",
      prioridad: "Alta",
      fecha: `${hoy}T07:00:00`,
      asignado: "Recepción",
      accion: conComunicacion
        ? { label: "Enviar recordatorios", to: "/demo/comunicaciones" }
        : { label: "Ver agenda", to: "/demo/agenda" },
    });
  }
  for (const t of turnos.filter((x) => x.fecha === hoy && x.estado === "Ausente")) {
    auto.push({
      id: `agenda-ausente-${t.id}`,
      titulo: `${t.paciente} no asistió a su turno`,
      detalle: `${t.hora} hs · ${t.tratamiento} con ${t.odontologo}. Ofrecele un nuevo turno.`,
      categoria: "Agenda",
      prioridad: "Normal",
      fecha: `${t.fecha}T${t.hora}:00`,
      asignado: "Recepción",
      accion: { label: "Reprogramar", to: "/demo/agenda" },
    });
  }
  if (espera.length) {
    auto.push({
      id: `agenda-espera-${espera.length}`,
      titulo: `${espera.length} ${espera.length === 1 ? "paciente en lista de espera" : "pacientes en lista de espera"}`,
      detalle: espera
        .map((e) => `${e.nombre} (${e.motivo}, ${e.franja.toLowerCase()})`)
        .join(" · "),
      categoria: "Agenda",
      prioridad: "Baja",
      fecha: `${hoy}T08:00:00`,
      asignado: "Recepción",
      accion: { label: "Asignar turno", to: "/demo/agenda" },
    });
  }
  for (const t of tareas.filter((x) => !x.hecha && x.fecha <= hoy)) {
    auto.push({
      id: `tarea-${t.id}`,
      titulo: t.texto,
      detalle: `Tarea de la agenda${t.paciente ? ` · ${t.paciente}` : ""}${t.fecha < hoy ? ` · vencida el ${fechaCorta(t.fecha)}` : " · para hoy"}`,
      categoria: "Agenda",
      prioridad: t.fecha < hoy ? "Alta" : "Normal",
      fecha: `${t.fecha}T09:00:00`,
      asignado: "",
      accion: { label: "Ver tareas", to: "/demo/agenda" },
    });
  }

  /* ── Comunicación ── */
  if (conComunicacion) {
    const sinLeer = conversaciones.filter((c) => c.noLeidos > 0);
    if (sinLeer.length) {
      const total = sinLeer.reduce((a, c) => a + c.noLeidos, 0);
      const ultima = sinLeer
        .map((c) => c.mensajes.at(-1)?.fecha ?? "")
        .sort()
        .at(-1);
      auto.push({
        id: `com-sinleer-${total}-${ultima}`,
        titulo: `${total} ${total === 1 ? "mensaje sin leer" : "mensajes sin leer"}`,
        detalle: `De ${sinLeer.map((c) => c.paciente).join(", ")}`,
        categoria: "Comunicación",
        prioridad: "Alta",
        fecha: ultima || `${hoy}T08:00:00`,
        asignado: "Recepción",
        accion: { label: "Responder", to: "/demo/comunicaciones" },
      });
    }
  }

  /* ── Laboratorio y presupuestos (registros de pacientes) ── */
  const nombreDe = (id: number) => {
    const p = pacientes.find((x) => x.id === id);
    return p ? `${p.nombre} ${p.apellido}` : "Paciente";
  };
  for (const [idTxt, reg] of Object.entries(registros)) {
    const pid = Number(idTxt);
    if (tiene("laboratorio")) {
      for (const l of reg.laboratorio) {
        if (l.estado === "Listo para retirar") {
          auto.push({
            id: `lab-listo-${pid}-${l.id}`,
            titulo: `${l.tipo} listo para retirar`,
            detalle: `${nombreDe(pid)}${l.pieza ? ` · pieza ${l.pieza}` : ""} · ${l.proveedor || "Laboratorio"}. Coordiná el turno de colocación.`,
            categoria: "Laboratorio",
            prioridad: "Normal",
            fecha: `${hoy}T09:00:00`,
            asignado: l.profesional ?? "",
            accion: { label: "Ver trabajo", to: "/demo/laboratorio" },
          });
        } else if (
          (l.estado === "Enviado" || l.estado === "En proceso") &&
          l.fechaEntregaEstimada &&
          l.fechaEntregaEstimada < hoy
        ) {
          auto.push({
            id: `lab-demora-${pid}-${l.id}`,
            titulo: `${l.tipo} demorado en el laboratorio`,
            detalle: `${nombreDe(pid)} · entrega prevista el ${fechaCorta(l.fechaEntregaEstimada)} · ${l.proveedor || "Laboratorio"}. Reclamá al proveedor.`,
            categoria: "Laboratorio",
            prioridad: "Alta",
            fecha: `${l.fechaEntregaEstimada}T18:00:00`,
            asignado: l.profesional ?? "",
            accion: { label: "Ver trabajo", to: "/demo/laboratorio" },
          });
        }
      }
    }
    for (const p of reg.presupuestos.filter((x) => x.estado === "Enviado")) {
      auto.push({
        id: `pres-${pid}-${p.id}`,
        titulo: `Presupuesto ${p.numero} sin respuesta`,
        detalle: `${nombreDe(pid)} todavía no lo aprobó. Hacé un seguimiento.`,
        categoria: "Administración",
        prioridad: "Normal",
        fecha: `${p.fecha}T10:00:00`,
        asignado: p.profesional ?? "",
        accion: {
          label: "Ver presupuesto",
          to: tiene("presupuestos") ? "/demo/presupuestos" : "/demo/pacientes",
        },
      });
    }
  }

  /* ── Insumos: stock bajo, agotados, vencimientos y pedidos del equipo ── */
  if (tiene("inventario")) {
    const sedes = sucursalesDelPlan(plan);
    const prov = (id: string) => inventario.proveedores.find((p) => p.id === id)?.nombre ?? "—";
    for (const s of inventario.insumos.filter((x) => sedes.includes(x.sucursal))) {
      const nivel = nivelStock(s);
      if (nivel === "Bajo" || nivel === "Agotado")
        auto.push({
          id: `stock-${s.id}-${s.stock}`,
          titulo: nivel === "Agotado" ? `Sin stock: ${s.nombre}` : `Stock bajo: ${s.nombre}`,
          detalle: `Quedan ${s.stock} ${s.unidad} en ${s.sucursal} (mínimo ${s.minimo}). Proveedor: ${prov(s.proveedorId)}.`,
          categoria: "Insumos",
          prioridad: nivel === "Agotado" || s.stock <= s.minimo / 2 ? "Urgente" : "Alta",
          fecha: `${hoy}T07:15:00`,
          asignado: "Administración",
          accion: { label: "Pedir reposición", to: "/demo/inventario" },
        });
      const dv = diasParaVencer(s);
      if (dv !== null && dv <= 30 && s.stock > 0)
        auto.push({
          id: `vence-${s.id}-${s.vencimiento}`,
          titulo: dv < 0 ? `Insumo vencido: ${s.nombre}` : `Vence pronto: ${s.nombre}`,
          detalle: `Lote ${s.lote || "s/d"} en ${s.sucursal}: ${dv < 0 ? `venció hace ${-dv} días` : `vence en ${dv} días`} (${s.stock} ${s.unidad}).`,
          categoria: "Insumos",
          prioridad: dv < 0 ? "Urgente" : "Normal",
          fecha: `${hoy}T07:20:00`,
          asignado: "Administración",
          accion: { label: "Ver vencimientos", to: "/demo/inventario" },
        });
    }
    for (const p of inventario.pedidos.filter(
      (x) => x.estado === "Pendiente" && sedes.includes(x.sucursal),
    ))
      auto.push({
        id: `pedido-${p.id}`,
        titulo: `Pedido de insumos de ${p.autor}`,
        detalle: `${p.detalle} (${p.sucursal}).`,
        categoria: "Insumos",
        prioridad: "Alta",
        fecha: p.fecha,
        asignado: "Administración",
        accion: { label: "Ver pedido", to: "/demo/inventario" },
      });
  }

  /* ── Recursos humanos: solicitudes, contratos, documentos y capacitaciones ── */
  if (tiene("rrhh")) {
    for (const i of insightsRRHH().filter((x) => x.nivel !== "info")) {
      auto.push({
        id: `rrhh-${i.id}`,
        titulo: i.titulo,
        detalle: i.detalle,
        categoria: "Equipo",
        prioridad: i.nivel === "alta" ? "Alta" : "Normal",
        fecha: `${hoy}T07:40:00`,
        asignado: "Administración",
        accion: { label: "Abrir RRHH", to: "/demo/rrhh" },
      });
    }
  }

  /* ── Facturación: facturas vencidas y por vencer (todos los planes) ── */
  const facturas = comprobantes.filter((c) => c.clase === "Factura" && !c.anulada);
  const vencidas = facturas.filter((c) => estadoComprobante(c) === "Vencida");
  if (vencidas.length) {
    const total = vencidas.reduce((a, c) => a + saldo(c), 0);
    auto.push({
      id: `fact-vencidas-${hoy}-${vencidas.length}`,
      titulo: `${vencidas.length} ${vencidas.length === 1 ? "factura vencida" : "facturas vencidas"}`,
      detalle: `Saldo pendiente de cobro: $ ${Math.round(total).toLocaleString("es-AR")}.`,
      categoria: "Administración",
      prioridad: "Alta",
      fecha: `${hoy}T08:05:00`,
      asignado: "Administración",
      accion: { label: "Ver cobranzas", to: "/demo/facturacion" },
    });
  }
  const en3 = sumarDias(hoy, 3);
  const porVencer = facturas.filter(
    (c) =>
      estadoComprobante(c) !== "Vencida" &&
      saldo(c) > 0 &&
      c.vencimiento >= hoy &&
      c.vencimiento <= en3,
  );
  if (porVencer.length)
    auto.push({
      id: `fact-por-vencer-${hoy}-${porVencer.length}`,
      titulo: `${porVencer.length} ${porVencer.length === 1 ? "factura vence" : "facturas vencen"} en los próximos 3 días`,
      detalle: "Conviene enviar el recordatorio de pago o el link de cobro.",
      categoria: "Administración",
      prioridad: "Normal",
      fecha: `${hoy}T08:10:00`,
      asignado: "Administración",
      accion: { label: "Ver facturas", to: "/demo/facturacion" },
    });

  /* ── Finanzas: pagos a proveedores vencidos o próximos ── */
  if (tiene("finanzas")) {
    const pagar = cuentasPagar.filter((c) => c.estado === "Pendiente" && c.vence <= en3);
    const vencidasPagar = pagar.filter((c) => c.vence < hoy);
    if (pagar.length)
      auto.push({
        id: `fin-pagar-${hoy}-${pagar.length}`,
        titulo: vencidasPagar.length
          ? `${vencidasPagar.length} ${vencidasPagar.length === 1 ? "pago a proveedor vencido" : "pagos a proveedores vencidos"}`
          : `${pagar.length} ${pagar.length === 1 ? "pago a proveedor vence" : "pagos a proveedores vencen"} pronto`,
        detalle: `Total: $ ${Math.round(pagar.reduce((a, c) => a + c.monto, 0)).toLocaleString("es-AR")}.`,
        categoria: "Administración",
        prioridad: vencidasPagar.length ? "Alta" : "Normal",
        fecha: `${hoy}T08:15:00`,
        asignado: "Administración",
        accion: { label: "Ver cuentas a pagar", to: "/demo/finanzas" },
      });
  }

  /* ── Equipo: especialidades sin profesional y odontólogos sin horarios ── */
  const activos = miembros.filter((m) => m.status !== "pendiente");
  // Especialidades que la clínica REALMENTE ofrece: las que al menos un integrante del
  // equipo declara practicar. La lista precargada (ESPECIALIDADES) es solo un menú para
  // elegir; no significa que la clínica ofrezca las 8, así que no se avisa por ellas.
  // Clínica nueva sin equipo cargado → ninguna ofrecida → ninguna alerta (dato real).
  const ofrecidas = especialidades.filter((e) =>
    miembros.some((m) => (m.specialties ?? []).includes(e)),
  );
  // De las ofrecidas, las que no tienen ningún odontólogo activo que las cubra.
  const sinProfesional = ofrecidas.filter(
    (e) => !activos.some((m) => m.role === "odontologo" && (m.specialties ?? []).includes(e)),
  );
  if (sinProfesional.length)
    auto.push({
      id: `esp-sin-prof-${sinProfesional.join("|")}`,
      titulo: `${sinProfesional.length} ${sinProfesional.length === 1 ? "especialidad sin profesional asignado" : "especialidades sin profesional asignado"}`,
      detalle: `${sinProfesional.slice(0, 3).join(", ")}${sinProfesional.length > 3 ? "…" : ""}. No se pueden agendar turnos de esas especialidades.`,
      categoria: "Equipo",
      prioridad: "Baja",
      fecha: `${hoy}T08:20:00`,
      asignado: "Administración",
      accion: { label: "Ver especialidades", to: "/demo/equipo-profesional/especialidades" },
    });
  for (const m of activos.filter(
    (x) => x.role === "odontologo" && !x.schedule.some((d) => d.active),
  ))
    auto.push({
      id: `equipo-sin-horario-${m.id}`,
      titulo: `${m.firstName} ${m.lastName} no tiene horarios cargados`,
      detalle: "Sin agenda configurada no aparece disponible para dar turnos.",
      categoria: "Equipo",
      prioridad: "Normal",
      fecha: `${hoy}T08:25:00`,
      asignado: "Administración",
      accion: { label: "Configurar horarios", to: "/demo/equipo-profesional/agendas-horarios" },
    });

  /* ── Pacientes: cumpleaños ── */
  const md = (iso: string) => iso.slice(5, 10);
  const proximos7 = Array.from({ length: 7 }, (_, i) => md(sumarDias(hoy, i)));
  for (const p of pacientes.filter(
    (x) => x.estado === "Activo" && x.fechaNacimiento && proximos7.includes(md(x.fechaNacimiento)),
  )) {
    const esHoy = md(p.fechaNacimiento) === md(hoy);
    auto.push({
      id: `cumple-${p.id}-${hoy.slice(0, 4)}`,
      titulo: esHoy
        ? `Hoy cumple años ${p.nombre} ${p.apellido} 🎂`
        : `${p.nombre} ${p.apellido} cumple años el ${fechaCorta(`${hoy.slice(0, 4)}-${md(p.fechaNacimiento)}`)}`,
      detalle: conComunicacion
        ? "Mandale un saludo desde Comunicación."
        : "Un buen momento para saludarlo.",
      categoria: "Pacientes",
      prioridad: esHoy ? "Normal" : "Baja",
      fecha: `${hoy}T06:00:00`,
      asignado: "Recepción",
      accion: conComunicacion
        ? { label: "Saludar", to: "/demo/comunicaciones" }
        : { label: "Ver paciente", to: "/demo/pacientes" },
    });
  }

  /* ── Equipo ── */
  for (const m of miembros.filter((x) => x.status === "pendiente")) {
    auto.push({
      id: `equipo-${m.id}`,
      titulo: `Invitación pendiente: ${m.firstName} ${m.lastName}`,
      detalle: `Todavía no activó su cuenta${m.email ? ` (${m.email})` : ""}. Reenviá la invitación.`,
      categoria: "Equipo",
      prioridad: "Baja",
      fecha: `${hoy}T08:30:00`,
      asignado: "Administración",
      accion: { label: "Ver equipo", to: "/demo/equipo" },
    });
  }

  const ahora = new Date().toISOString();
  const todas: Notif[] = [
    ...auto.map((n) => ({
      ...n,
      origen: "auto" as const,
      vence: "",
      horaVence: "",
      creadaPor: "Cloud Esther",
      estado: estados[n.id] ?? {},
    })),
    ...manuales.map((m) => ({
      id: m.id,
      origen: "manual" as const,
      titulo: m.titulo,
      detalle: m.detalle,
      categoria: m.categoria,
      prioridad: m.prioridad,
      fecha: m.vence ? `${m.vence}T${m.horaVence || "09:00"}:00` : m.creada,
      vence: m.vence,
      horaVence: m.horaVence,
      asignado: m.asignado,
      creadaPor: m.creadaPor,
      estado: estados[m.id] ?? {},
      ...(m.checklist ? { checklist: m.checklist } : {}),
    })),
  ].filter((n) => {
    const modulo = MODULO_DE_CATEGORIA[n.categoria];
    if (n.origen === "auto" && modulo && !tiene(modulo)) return false;
    const pref = preferencias.categorias[n.categoria];
    if (n.origen === "auto" && (!pref.activa || !pref.app || misOcultas.has(n.categoria)))
      return false;
    return !n.estado.oculta;
  });

  const visibles = todas.filter(
    (n) => !n.estado.pospuestaHasta || n.estado.pospuestaHasta <= ahora,
  );
  const pospuestas = todas.filter(
    (n) => n.estado.pospuestaHasta && n.estado.pospuestaHasta > ahora,
  );
  const sinLeer = visibles.filter((n) => !n.estado.leida && !n.estado.completada).length;

  return { notificaciones: visibles, pospuestas, sinLeer, tiene };
}

/* Sonido y «No molestar» de verdad: con la app abierta, cuando aparece un aviso urgente
   nuevo suena un pitido corto (si la persona dejó el sonido prendido y no está en su horario de silencio). */
function enHorarioDeSilencio(desde: string, hasta: string, ahora = new Date()): boolean {
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const aMin = (h: string) => {
    const [a, b] = h.split(":").map(Number);
    return (a ?? 0) * 60 + (b ?? 0);
  };
  const d = aMin(desde);
  const h = aMin(hasta);
  return d <= h ? min >= d && min < h : min >= d || min < h;
}

function pitidoCorto() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.35);
  } catch {
    /* sin audio disponible */
  }
}

export function useSonidoDeUrgentes(activo: boolean) {
  const { notificaciones } = useNotificaciones();
  const { preferencias } = storeNotificaciones.usar();
  const vistos = useRef<Set<string> | null>(null);
  const urgentes = notificaciones
    .filter((n) => n.prioridad === "Urgente" && !n.estado.leida && !n.estado.completada)
    .map((n) => n.id);
  const clave = urgentes.join("|");
  useEffect(() => {
    if (!activo) return;
    // La primera vez solo anota lo que ya había: suena por lo NUEVO
    if (!vistos.current) {
      vistos.current = new Set(urgentes);
      return;
    }
    const nuevos = urgentes.filter((id) => !vistos.current!.has(id));
    for (const id of urgentes) vistos.current.add(id);
    if (!nuevos.length || !preferencias.sonido) return;
    const nm = preferencias.noMolestar;
    if (nm.activo && enHorarioDeSilencio(nm.desde, nm.hasta)) return;
    pitidoCorto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, activo]);
}
