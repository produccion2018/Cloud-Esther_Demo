/* Ubicación: src/components/cloud-esther/ficha-paciente/resumen.tsx

   Resumen visual del paciente: línea de tiempo, alertas, pieza dental y auditoría.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useState } from "react";
import { useConIA } from "@/lib/cloud-esther/niveles";
import {
  ChevronDown,
  History,
  Stethoscope,
  ReceiptText,
  CalendarDays,
  Wallet,
  Pill,
  Images,
  Activity,
  Mic,
  Clock3,
  Camera,
  ScanLine,
  Bell,
  ClipboardList,
  UserRound,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import {
  BTN_PRIMARIO,
  BTN_SECUNDARIO,
  Badge,
  CIRCULO_ICONO,
  Modal,
  TONO_DIAGNOSTICO,
  TONO_INFORME,
  TONO_MOVIMIENTO,
  TONO_PRESUPUESTO,
  TONO_RECETA,
  TONO_TRATAMIENTO,
  TONO_TURNO,
  type Tono,
} from "@/components/cloud-esther/ficha-paciente/comun";
import { ResumenCuenta } from "@/components/cloud-esther/ficha-paciente/cuenta";
import {
  type ContextoPaciente,
  type Registros,
  type SeccionRegistros,
  formatearFecha,
  formatearMonto,
  hoyISO,
  iniciales,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Resumen visual del paciente ───────────── */

export const TIMELINE_VISIBLES = 5;

export function TimelinePaciente({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  // Se muestran los más recientes; el resto se despliega con "Ver todos" para no dejar la ficha tan larga.
  const [verTodos, setVerTodos] = useState(false);
  const conIA = useConIA();
  type Evento = {
    id: string;
    fecha: string;
    hora?: string;
    titulo: string;
    detalle: string;
    icon: LucideIcon;
    seccion: SeccionRegistros;
    tono: Tono;
  };
  const eventos: Evento[] = (
    [
      ...datos.turnos.map((t) => ({
        id: `turno-${t.id}`,
        fecha: t.fecha,
        hora: t.hora,
        titulo: "Turno",
        detalle: `${t.motivo}${t.profesional ? ` · ${t.profesional}` : ""}`,
        icon: CalendarDays,
        seccion: "turnos" as SeccionRegistros,
        tono: TONO_TURNO[t.estado],
      })),
      ...datos.historia.map((e) => ({
        id: `hist-${e.id}`,
        fecha: e.fecha,
        titulo: "Consulta / evolución",
        detalle: `${e.motivo}${e.pieza ? ` · pieza ${e.pieza}` : ""}`,
        icon: History,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.notasClinicas.map((n) => ({
        id: `nota-${n.id}`,
        fecha: n.fecha,
        hora: n.hora,
        titulo: "Nota clínica",
        detalle: `${n.motivoConsulta}${n.piezas ? ` · piezas ${n.piezas}` : ""}`,
        icon: ClipboardList,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...(conIA ? datos.notasVoz : []).map((n) => ({
        id: `voz-${n.id}`,
        fecha: n.fecha,
        hora: n.hora,
        titulo: "Nota de voz",
        detalle: `${n.profesional} · ${n.duracionSegundos}s`,
        icon: Mic,
        seccion: "historia" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.diagnosticos.map((d) => ({
        id: `diag-${d.id}`,
        fecha: d.fecha,
        titulo: "Diagnóstico",
        detalle: `${d.titulo}${d.pieza ? ` · pieza ${d.pieza}` : ""}`,
        icon: Activity,
        seccion: "estudios" as SeccionRegistros,
        tono: TONO_DIAGNOSTICO[d.estado],
      })),
      ...datos.tratamientos.map((t) => ({
        id: `trat-${t.id}`,
        fecha: t.inicio || hoyISO(),
        titulo: "Tratamiento",
        detalle: `${t.nombre}${t.pieza ? ` · pieza ${t.pieza}` : ""}`,
        icon: Stethoscope,
        seccion: "tratamientos" as SeccionRegistros,
        tono: TONO_TRATAMIENTO[t.estado],
      })),
      ...datos.fotografias.map((f) => ({
        id: `foto-${f.id}`,
        fecha: f.fecha,
        titulo: "Fotografía clínica",
        detalle: `${f.tipo}${f.pieza ? ` · pieza ${f.pieza}` : ""}`,
        icon: Camera,
        seccion: "estudios" as SeccionRegistros,
        tono: "primary" as Tono,
      })),
      ...datos.estudios.map((e) => ({
        id: `est-${e.id}`,
        fecha: e.fecha,
        titulo: e.tipo,
        detalle: `${e.pieza || e.zona || "Estudio"}${e.profesional ? ` · ${e.profesional}` : ""}`,
        icon: Images,
        seccion: "estudios" as SeccionRegistros,
        tono: TONO_INFORME[e.estadoInforme],
      })),
      ...datos.recetas.map((r) => ({
        id: `rec-${r.id}`,
        fecha: r.fecha,
        titulo: "Receta digital",
        detalle: `${r.numero}${r.profesional ? ` · ${r.profesional}` : ""}`,
        icon: Pill,
        seccion: "recetas" as SeccionRegistros,
        tono: TONO_RECETA[r.estado],
      })),
      ...datos.presupuestos.map((p) => ({
        id: `pre-${p.id}`,
        fecha: p.fecha,
        titulo: "Presupuesto",
        detalle: p.numero,
        icon: ReceiptText,
        seccion: "presupuestos" as SeccionRegistros,
        tono: TONO_PRESUPUESTO[p.estado],
      })),
      ...datos.cuenta.map((m) => ({
        id: `mov-${m.id}`,
        fecha: m.fecha,
        titulo: m.tipo === "Cargo" ? "Facturación / cargo" : m.tipo,
        detalle: m.concepto,
        icon: Wallet,
        seccion: "cuenta" as SeccionRegistros,
        tono: TONO_MOVIMIENTO[m.tipo],
      })),
    ] as Evento[]
  )
    .sort((a, b) =>
      `${b.fecha}${b.hora ?? ""}${b.id}`.localeCompare(`${a.fecha}${a.hora ?? ""}${a.id}`),
    )
    .slice(0, 16);

  return (
    <div className="card-grad p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Timeline clínico</p>
          <p className="text-xs text-muted-foreground">
            Historial central del paciente, ordenado cronológicamente.
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap">
          <Badge tono="primary">{eventos.length} eventos</Badge>
        </span>
      </div>
      {eventos.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">Todavía no hay actividad registrada.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {(verTodos ? eventos : eventos.slice(0, TIMELINE_VISIBLES)).map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onSeccion(e.seccion)}
              className="group flex w-full items-start gap-3 rounded-xl border border-border bg-background p-2.5 text-left transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/[0.025]"
            >
              <span className={`${CIRCULO_ICONO} mt-0.5 size-8`}>
                <e.icon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold">{e.titulo}</span>
                  <Badge tono={e.tono}>
                    {formatearFecha(e.fecha)}
                    {e.hora ? ` · ${e.hora}` : ""}
                  </Badge>
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                  {e.detalle}
                </span>
              </span>
              <ChevronDown className="mt-1 size-3 rotate-[-90deg] text-muted-foreground transition group-hover:text-primary" />
            </button>
          ))}
          {eventos.length > TIMELINE_VISIBLES && (
            <button
              type="button"
              onClick={() => setVerTodos((v) => !v)}
              aria-expanded={verTodos}
              className="inline-flex items-center gap-1 px-1 pt-1 text-xs font-semibold text-primary hover:underline"
            >
              {verTodos ? "Ver menos" : `Ver todos (${eventos.length})`}
              <ChevronDown
                className={`size-3 transition-transform ${verTodos ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* Lleva a una sección de la ficha y baja hasta ella (antes cambiaba abajo y no se notaba). */
export function irASeccion(onSeccion: (s: SeccionRegistros) => void, seccion: SeccionRegistros) {
  onSeccion(seccion);
  window.setTimeout(
    () =>
      document
        .getElementById("seccion-ficha")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    60,
  );
}

export type ItemDetalle = { titulo: string; detalle: string; tono?: Tono; etiqueta?: string };

export function DetalleModal({
  titulo,
  items,
  seccion,
  etiquetaSeccion,
  onSeccion,
  onClose,
}: {
  titulo: string;
  items: ItemDetalle[];
  seccion: SeccionRegistros;
  etiquetaSeccion: string;
  onSeccion: (s: SeccionRegistros) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={titulo} onClose={onClose}>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay registros para mostrar.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li
              key={i}
              className="rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.05] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{it.titulo}</p>
                {it.etiqueta && <Badge tono={it.tono ?? "primary"}>{it.etiqueta}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{it.detalle}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={BTN_SECUNDARIO} onClick={onClose}>
          Cerrar
        </button>
        <button
          type="button"
          className={BTN_PRIMARIO}
          onClick={() => {
            onClose();
            irASeccion(onSeccion, seccion);
          }}
        >
          Ir a {etiquetaSeccion}
        </button>
      </div>
    </Modal>
  );
}

export const ETIQUETA_SECCION: Partial<Record<SeccionRegistros, string>> = {
  tratamientos: "Tratamientos",
  presupuestos: "Presupuestos",
  turnos: "Turnos",
  estudios: "Estudios",
  cuenta: "Cuenta corriente",
  historia: "Historia clínica",
};

export function AlertasPaciente({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const hoy = hoyISO();
  const cargos = datos.cuenta.filter((m) => m.tipo === "Cargo").reduce((a, m) => a + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((a, m) => a + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((a, m) => a + m.monto, 0);
  const saldo = cargos - pagos - creditos;
  type Alerta = {
    id: string;
    texto: string;
    detalle: string;
    seccion: SeccionRegistros;
    tono: Tono;
    icon: LucideIcon;
    items: ItemDetalle[];
  };
  const alertas: Alerta[] = [];

  const tratPend = datos.tratamientos.filter(
    (t) => t.estado === "Pendiente" || t.estado === "Planificado",
  );
  if (tratPend.length)
    alertas.push({
      id: "trat",
      texto: "Tratamiento pendiente",
      detalle: `${tratPend.length} ${tratPend.length === 1 ? "tratamiento requiere" : "tratamientos requieren"} atención`,
      seccion: "tratamientos",
      tono: "ambar",
      icon: Stethoscope,
      items: tratPend.map((t) => ({
        titulo: `${t.nombre}${t.pieza ? ` · pieza ${t.pieza}` : ""}`,
        detalle: `${t.profesional || "Sin profesional"}${t.inicio ? ` · inicio ${formatearFecha(t.inicio)}` : ""}${t.diagnostico ? ` · ${t.diagnostico}` : ""}`,
        etiqueta: t.estado,
        tono: "ambar",
      })),
    });
  const presPend = datos.presupuestos.filter(
    (p) => p.estado === "Borrador" || p.estado === "Enviado",
  );
  if (presPend.length)
    alertas.push({
      id: "pres",
      texto: "Presupuesto pendiente",
      detalle: `${presPend.length} sin aprobación final`,
      seccion: "presupuestos",
      tono: "ambar",
      icon: ReceiptText,
      items: presPend.map((p) => ({
        titulo: `${p.numero} · ${formatearMonto(p.lineas.reduce((a, l) => a + l.cantidad * l.precio, 0))}`,
        detalle: `${formatearFecha(p.fecha)} · ${p.lineas.map((l) => l.descripcion).join(", ")}`,
        etiqueta: p.estado,
        tono: "ambar",
      })),
    });
  const turnosAtrasados = datos.turnos.filter((t) => t.fecha < hoy && t.estado === "Pendiente");
  const controlesVencidos = datos.notasClinicas.filter(
    (n) => n.proximoControl && n.proximoControl < hoy,
  );
  if (turnosAtrasados.length + controlesVencidos.length)
    alertas.push({
      id: "control",
      texto: "Control atrasado",
      detalle: `${turnosAtrasados.length + controlesVencidos.length} seguimiento(s) para revisar`,
      seccion: "turnos",
      tono: "rojo",
      icon: Clock3,
      items: [
        ...turnosAtrasados.map((t) => ({
          titulo: `Turno del ${formatearFecha(t.fecha)} ${t.hora}`,
          detalle: `${t.motivo} · quedó sin confirmar ni atender`,
          etiqueta: "Atrasado",
          tono: "rojo" as Tono,
        })),
        ...controlesVencidos.map((n) => ({
          titulo: `Control indicado para el ${formatearFecha(n.proximoControl)}`,
          detalle: `${n.motivoConsulta}${n.piezas ? ` · piezas ${n.piezas}` : ""} · ${n.profesional}`,
          etiqueta: "Vencido",
          tono: "rojo" as Tono,
        })),
      ],
    });
  const estPend = datos.estudios.filter((e) => e.estadoInforme === "Sin informar");
  if (estPend.length)
    alertas.push({
      id: "est",
      texto: "Estudio sin informe",
      detalle: `${estPend.length} ${estPend.length === 1 ? "estudio espera" : "estudios esperan"} informe`,
      seccion: "estudios",
      tono: "ambar",
      icon: Images,
      items: estPend.map((e) => ({
        titulo: `${e.tipo}${e.pieza ? ` · pieza ${e.pieza}` : ""}`,
        detalle: `${formatearFecha(e.fecha)} · solicitó ${e.solicitante || e.profesional || "—"}${e.diagnostico ? ` · ${e.diagnostico}` : ""}`,
        etiqueta: "Sin informar",
        tono: "ambar",
      })),
    });
  if (saldo > 0)
    alertas.push({
      id: "pago",
      texto: "Pago pendiente",
      detalle: `Saldo ${formatearMonto(saldo)}`,
      seccion: "cuenta",
      tono: "rojo",
      icon: Wallet,
      items: [...datos.cuenta]
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map((m) => ({
          titulo: `${m.concepto} · ${formatearMonto(m.monto)}`,
          detalle: `${formatearFecha(m.fecha)}${m.medio ? ` · ${m.medio}` : ""}`,
          etiqueta: m.tipo,
          tono: (m.tipo === "Cargo" ? "gris" : "verde") as Tono,
        })),
    });
  const haySeguimientoReciente = [
    ...datos.notasClinicas.map((n) => n.fecha),
    ...datos.historia.map((h) => h.fecha),
    ...datos.turnos.map((t) => t.fecha),
  ].some((f) => f >= new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10));
  if (!haySeguimientoReciente)
    alertas.push({
      id: "seg",
      texto: "Sin seguimiento reciente",
      detalle: "Sin actividad clínica en 60 días",
      seccion: "historia",
      tono: "rojo",
      icon: Activity,
      items: [
        {
          titulo: "No hay consultas, notas ni turnos en los últimos 60 días",
          detalle: "Conviene contactar al paciente para un control.",
        },
      ],
    });

  const ICONO_TONO: Record<Tono, string> = {
    primary: "bg-primary/10 text-primary",
    verde: "bg-emerald-100 text-emerald-600",
    ambar: "bg-amber-100 text-amber-600",
    rojo: "bg-destructive/10 text-destructive",
    gris: "bg-muted text-muted-foreground",
  };
  const actual = alertas.find((x) => x.id === abierta);

  return (
    <div className="card-grad h-full p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`${CIRCULO_ICONO} size-9`}>
            <Bell className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Seguimiento y alertas</p>
            <p className="text-xs text-muted-foreground">Lo que requiere atención en esta ficha.</p>
          </div>
        </div>
        {alertas.length > 0 && (
          <Badge tono={alertas.some((x) => x.tono === "rojo") ? "rojo" : "ambar"}>
            {alertas.length}
          </Badge>
        )}
      </div>
      {alertas.length === 0 ? (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white px-3 py-2.5 text-xs text-emerald-700">
          <span className="font-semibold">Sin alertas activas.</span> El seguimiento está al día.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-1 @6xl:grid-cols-2">
          {alertas.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setAbierta(x.id)}
              className="group flex items-center gap-2.5 rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.06] p-2.5 text-left shadow-[0_6px_16px_-14px_rgba(124,58,237,0.5)] transition-all hover:-translate-y-0.5 hover:border-primary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${ICONO_TONO[x.tono]}`}
              >
                <x.icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold leading-snug">{x.texto}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">
                  {x.detalle}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                Ver
              </span>
            </button>
          ))}
        </div>
      )}
      {actual && (
        <DetalleModal
          titulo={actual.texto}
          items={actual.items}
          seccion={actual.seccion}
          etiquetaSeccion={ETIQUETA_SECCION[actual.seccion] ?? "la sección"}
          onSeccion={onSeccion}
          onClose={() => setAbierta(null)}
        />
      )}
    </div>
  );
}

export function PiezaContexto({
  datos,
  onSeccion,
}: {
  datos: Registros;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  const piezas = Array.from(
    new Set(
      [
        ...datos.diagnosticos.map((d) => d.pieza),
        ...datos.tratamientos.map((t) => t.pieza),
        ...datos.historia.map((h) => h.pieza),
        ...(datos.estudios.map((e) => e.pieza || e.zona).filter(Boolean) as string[]),
        ...datos.fotografias.map((f) => f.pieza),
        ...datos.notasClinicas.map((n) => n.piezas),
      ].flatMap((p) => p.split(/[,;\s]+/).filter((x) => /^\d{1,2}$/.test(x))),
    ),
  ).sort();
  const [pieza, setPieza] = useState(piezas[0] ?? "");
  const [abierto, setAbierto] = useState<string | null>(null);
  const incluye = (texto: string) => texto.split(/[,;\s]+/).includes(pieza);
  const diagnosticos = datos.diagnosticos.filter((d) => incluye(d.pieza));
  const tratamientos = datos.tratamientos.filter((t) => incluye(t.pieza));
  const notas = datos.notasClinicas.filter((n) => incluye(n.piezas));
  const estudios = datos.estudios.filter((e) => incluye(e.pieza || e.zona));
  const fotos = datos.fotografias.filter((f) => f.pieza === pieza);
  if (piezas.length === 0) return null;

  const grupos: {
    id: string;
    label: string;
    valor: number;
    icon: LucideIcon;
    seccion: SeccionRegistros;
    items: ItemDetalle[];
  }[] = [
    {
      id: "diag",
      label: "Diagnósticos",
      valor: diagnosticos.length,
      icon: Activity,
      seccion: "estudios",
      items: diagnosticos.map((d) => ({
        titulo: d.titulo,
        detalle: `${formatearFecha(d.fecha)}${d.descripcion ? ` · ${d.descripcion}` : ""}`,
        etiqueta: d.estado,
        tono: TONO_DIAGNOSTICO[d.estado],
      })),
    },
    {
      id: "trat",
      label: "Tratamientos",
      valor: tratamientos.length,
      icon: Stethoscope,
      seccion: "tratamientos",
      items: tratamientos.map((t) => ({
        titulo: t.nombre,
        detalle: `${t.profesional}${t.inicio ? ` · inicio ${formatearFecha(t.inicio)}` : ""}`,
        etiqueta: t.estado,
        tono: TONO_TRATAMIENTO[t.estado],
      })),
    },
    {
      id: "notas",
      label: "Notas clínicas",
      valor: notas.length,
      icon: ClipboardList,
      seccion: "historia",
      items: notas.map((n) => ({
        titulo: n.motivoConsulta,
        detalle: `${formatearFecha(n.fecha)} · ${n.profesional}${n.diagnostico ? ` · ${n.diagnostico}` : ""}`,
      })),
    },
    {
      id: "img",
      label: "Imágenes y estudios",
      valor: estudios.length + fotos.length,
      icon: Images,
      seccion: "estudios",
      items: [
        ...estudios.map((e) => ({
          titulo: e.tipo,
          detalle: `${formatearFecha(e.fecha)}${e.diagnostico ? ` · ${e.diagnostico}` : ""}`,
          etiqueta: e.estadoInforme,
          tono: TONO_INFORME[e.estadoInforme],
        })),
        ...fotos.map((f) => ({
          titulo: `Fotografía · ${f.tipo}`,
          detalle: formatearFecha(f.fecha),
        })),
      ],
    },
  ];
  const actual = grupos.find((g) => g.id === abierto);
  const actividad = [
    ...datos.historia
      .filter((h) => incluye(h.pieza))
      .map((h) => ({ fecha: h.fecha, texto: `${h.motivo}: ${h.detalle}`, quien: h.profesional })),
    ...tratamientos.flatMap((t) =>
      (t.sesiones ?? []).map((ss) => ({
        fecha: ss.fecha,
        texto: `${t.nombre}: ${ss.detalle}`,
        quien: ss.profesional,
      })),
    ),
    ...estudios.map((e) => ({
      fecha: e.fecha,
      texto: `${e.tipo}${e.diagnostico ? `: ${e.diagnostico}` : ""}`,
      quien: e.profesional || e.solicitante,
    })),
  ]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .slice(0, 4);

  return (
    <div className="card-grad flex h-full flex-col p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={`${CIRCULO_ICONO} size-9`}>
            <ScanLine className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold">Contexto clínico por pieza</p>
            <p className="text-xs text-muted-foreground">Todo lo registrado sobre cada pieza.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {piezas.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPieza(p)}
              aria-pressed={pieza === p}
              className={`grid size-8 place-items-center rounded-full text-xs font-semibold transition ${pieza === p ? "bg-primary text-primary-foreground shadow" : "border border-primary/15 bg-white hover:border-primary/40 hover:text-primary"}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {grupos.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setAbierto(g.id)}
            className="group flex min-w-0 flex-col gap-1 rounded-xl border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.06] p-2.5 text-left shadow-[0_6px_16px_-14px_rgba(124,58,237,0.5)] transition-all hover:-translate-y-0.5 hover:border-primary/35"
          >
            {/* Misma estructura en todas: cifra e ícono arriba, etiqueta y «Ver» abajo. */}
            <span className="flex items-center justify-between gap-2">
              <span className="text-lg font-bold leading-tight tabular-nums">{g.valor}</span>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <g.icon className="size-3.5" />
              </span>
            </span>
            <span className="flex items-end justify-between gap-2">
              <span className="min-w-0 text-[11px] leading-tight text-muted-foreground">
                {g.label}
              </span>
              <span className="hidden shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground @md:inline">
                Ver
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex-1 rounded-xl border border-primary/10 bg-white/70 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Última actividad en la pieza {pieza}
        </p>
        {actividad.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">Sin actividad registrada todavía.</p>
        ) : (
          <ol className="mt-2 space-y-2 border-l-2 border-primary/20 pl-3">
            {actividad.map((x, i) => (
              <li key={i} className="text-xs">
                <p className="line-clamp-2">{x.texto}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  {formatearFecha(x.fecha)}
                  {x.quien ? ` · ${x.quien}` : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
      {actual && (
        <DetalleModal
          titulo={`Pieza ${pieza} · ${actual.label}`}
          items={actual.items}
          seccion={actual.seccion}
          etiquetaSeccion={ETIQUETA_SECCION[actual.seccion] ?? "la sección"}
          onSeccion={onSeccion}
          onClose={() => setAbierto(null)}
        />
      )}
    </div>
  );
}

export function AuditoriaSec({ datos }: { datos: Registros }) {
  const lista = [...datos.auditoria]
    .sort((a, b) => `${b.fecha}${b.hora}${b.id}`.localeCompare(`${a.fecha}${a.hora}${a.id}`))
    .slice(0, 8);
  return (
    <div className="card-grad p-3">
      <div className="flex items-center gap-2">
        <span className={`${CIRCULO_ICONO} size-8`}>
          <UserRound className="size-3.5" />
        </span>
        <div>
          <p className="text-sm font-semibold">Historial de cambios</p>
          <p className="text-xs text-muted-foreground">
            Quién hizo cada cambio en la ficha y cuándo.
          </p>
        </div>
      </div>
      {lista.length === 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">Sin acciones registradas.</p>
      ) : (
        <div className="mt-2 divide-y divide-border">
          {lista.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
            >
              <span>
                <strong>{a.usuario}</strong> · {a.accion}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {formatearFecha(a.fecha)} · {a.hora}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResumenPaciente({
  datos,
  contexto,
  onSeccion,
}: {
  datos: Registros;
  contexto?: ContextoPaciente | undefined;
  onSeccion: (s: SeccionRegistros) => void;
}) {
  if (!contexto?.paciente) return null;
  const hoy = hoyISO();
  const tratamientosActivos = datos.tratamientos.filter(
    (t) => t.estado === "Pendiente" || t.estado === "Planificado" || t.estado === "En tratamiento",
  ).length;
  const proximoTurno = [...datos.turnos]
    .filter((t) => t.estado !== "Cancelado" && `${t.fecha} ${t.hora}` >= `${hoy} 00:00`)
    .sort((a, b) => `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`))[0];
  const cargos = datos.cuenta
    .filter((m) => m.tipo === "Cargo")
    .reduce((acc, m) => acc + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((acc, m) => acc + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((acc, m) => acc + m.monto, 0);
  const saldo = cargos - pagos - creditos;
  const inicialesPaciente = iniciales(contexto.paciente) || "PA";
  return (
    <>
      <section className="relative mb-4 overflow-hidden rounded-[26px] border border-primary/12 bg-gradient-to-br from-white via-card to-primary/[0.045] p-3 shadow-[0_16px_38px_-28px_rgba(124,58,237,0.34)] sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-primary/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-primary/[0.045] blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[oklch(0.56_0.18_292)] text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20">
              {inicialesPaciente}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary/70">
                Ficha del paciente
              </p>
              <h3 className="truncate text-lg font-semibold tracking-tight">{contexto.paciente}</h3>
              {(datos.antecedentes?.alergias.length ?? 0) > 0 && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                  <ShieldAlert className="size-3" />
                  Alergia: {datos.antecedentes.alergias.join(", ")}
                </p>
              )}
              {contexto.email && (
                <p className="truncate text-xs text-muted-foreground">{contexto.email}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.notasClinicas.length} notas clínicas
            </span>
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.estudios.length + datos.fotografias.length} imágenes
            </span>
            <span className="rounded-full border border-primary/10 bg-white/70 px-2.5 py-1 font-medium shadow-sm">
              {datos.diagnosticos.filter((d) => d.estado === "Activo").length} diagnósticos activos
            </span>
          </div>
        </div>
        <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 @2xl:grid-cols-3 @4xl:grid-cols-5">
          <ResumenCuenta
            etiqueta="Tratamientos activos"
            valor={String(tratamientosActivos)}
            icon={Stethoscope}
            tono="text-primary"
          />
          <ResumenCuenta
            etiqueta="Próximo turno"
            valor={
              proximoTurno
                ? `${proximoTurno.fecha.slice(8, 10)}/${proximoTurno.fecha.slice(5, 7)} · ${proximoTurno.hora}`
                : "Sin turno"
            }
            icon={CalendarDays}
          />
          <ResumenCuenta
            etiqueta={saldo > 0 ? "Saldo adeudado" : "Saldo"}
            valor={formatearMonto(Math.abs(saldo))}
            icon={Wallet}
            tono={saldo > 0 ? "text-destructive" : saldo < 0 ? "text-emerald-600" : ""}
          />
          <ResumenCuenta etiqueta="Estudios" valor={String(datos.estudios.length)} icon={Images} />
          <ResumenCuenta
            etiqueta="Fotografías"
            valor={String(datos.fotografias.length)}
            icon={Camera}
          />
        </div>
      </section>
      <div className="mb-4 grid grid-cols-1 items-stretch gap-3 @4xl:grid-cols-2">
        <AlertasPaciente datos={datos} onSeccion={onSeccion} />
        <PiezaContexto datos={datos} onSeccion={onSeccion} />
      </div>
      <div className="mb-4 grid grid-cols-1 items-start gap-3 @4xl:grid-cols-[1.25fr_.75fr]">
        <TimelinePaciente datos={datos} onSeccion={onSeccion} />
        <AuditoriaSec datos={datos} />
      </div>
    </>
  );
}
