/* Ubicación: src/components/cloud-esther/ficha-paciente/turnos.tsx

   Turnos del paciente (salen de la Agenda).
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useState, type FormEvent } from "react";
import {
  setTurnosStore,
  storeAgenda,
  type EstadoTurno as EstadoTurnoAgenda,
  type Turno as TurnoAgenda,
} from "@/lib/cloud-esther/agenda-store";
import { X, CalendarDays, Check } from "lucide-react";
import {
  Acciones,
  Badge,
  BotonBorrar,
  BotonMini,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  SelectField,
  TONO_TURNO,
  useProfesionales,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  ESTADOS_TURNO,
  type EstadoTurnoPaciente,
  SUCURSALES,
  type TurnoPaciente,
  formatearFecha,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Turnos ───────────── */

/* Los turnos del paciente son los de la Agenda de la empresa (un solo lugar de turnos). */
export const ESTADO_DESDE_AGENDA: Record<EstadoTurnoAgenda, EstadoTurnoPaciente> = {
  Pendiente: "Pendiente",
  Confirmada: "Confirmado",
  Atendida: "Atendido",
  Cancelada: "Cancelado",
  Ausente: "Cancelado",
};
export const ESTADO_HACIA_AGENDA: Record<EstadoTurnoPaciente, EstadoTurnoAgenda> = {
  Pendiente: "Pendiente",
  Confirmado: "Confirmada",
  Atendido: "Atendida",
  Cancelado: "Cancelada",
};

export function turnoDeAgenda(t: TurnoAgenda): TurnoPaciente {
  return {
    id: t.id,
    fecha: t.fecha,
    hora: t.hora,
    motivo: t.tratamiento,
    profesional: t.odontologo,
    sucursal: t.sucursal,
    estado: ESTADO_DESDE_AGENDA[t.estado],
  };
}

export function TurnoForm({
  onSubmit,
  onCancel,
  inicialMotivo = "",
  inicialProfesional = "",
  etiqueta = "Agendar turno",
}: {
  onSubmit: (t: Omit<TurnoPaciente, "id" | "estado">) => void;
  onCancel: () => void;
  inicialMotivo?: string;
  inicialProfesional?: string;
  etiqueta?: string;
}) {
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [motivo, setMotivo] = useState(inicialMotivo);
  const profesionales = useProfesionales();
  const [profesional, setProfesional] = useState(
    inicialProfesional && profesionales.includes(inicialProfesional)
      ? inicialProfesional
      : (profesionales[0] ?? ""),
  );
  const [sucursal, setSucursal] = useState(SUCURSALES[0] ?? "");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ fecha, hora, motivo: motivo.trim(), profesional: profesional.trim(), sucursal });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha *">
          <input
            autoFocus
            required
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Hora *">
          <input
            required
            type="time"
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Motivo *">
        <input
          required
          list="dl-practicas"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className={INPUT}
          placeholder="Ej: Control, limpieza, urgencia"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Profesional *">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label="Sucursal">
          <SelectField
            value={sucursal}
            onChange={setSucursal}
            options={SUCURSALES}
            placeholder="Seleccionar"
          />
        </Field>
      </div>
      <Acciones etiqueta={etiqueta} onCancel={onCancel} />
    </form>
  );
}

/** Agenda el turno en la Agenda de la empresa (un solo lugar de turnos). Devuelve el error, si hay. */
export function agendarTurnoPaciente(
  nuevo: Omit<TurnoPaciente, "id" | "estado">,
  paciente: string,
  extra: { tratamientoId?: number } = {},
): string | null {
  const choque = storeAgenda
    .leer()
    .turnos.some(
      (t) =>
        t.estado !== "Cancelada" &&
        t.fecha === nuevo.fecha &&
        t.hora === nuevo.hora &&
        t.odontologo === nuevo.profesional,
    );
  if (choque) return `${nuevo.profesional} ya tiene un turno a las ${nuevo.hora}`;
  setTurnosStore((prev) => [
    ...prev,
    {
      id: Date.now(),
      fecha: nuevo.fecha,
      hora: nuevo.hora,
      paciente,
      tratamiento: nuevo.motivo,
      odontologo: nuevo.profesional,
      sucursal: nuevo.sucursal || SUCURSALES[0] || "",
      gabinete: "Consultorio 1",
      estado: "Pendiente",
      notas: "",
      ...extra,
    },
  ]);
  return null;
}

export function TurnosSec({ datos, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const lista = [...datos.turnos].sort((a, b) =>
    `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`),
  );

  // datos.turnos ya viene de la Agenda (ver SeccionPaciente); los cambios se guardan en la Agenda.
  const cambiarEstado = (t: TurnoPaciente, estado: EstadoTurnoPaciente) => {
    setTurnosStore((prev) =>
      prev.map((x) => (x.id === t.id ? { ...x, estado: ESTADO_HACIA_AGENDA[estado] } : x)),
    );
    onToast(`Turno del ${formatearFecha(t.fecha)}: ${estado.toLowerCase()}`);
  };

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Turnos"
        descripcion="Turnos pasados y próximos del paciente, sincronizados con la Agenda."
        etiquetaBoton="Nuevo turno"
        onAgregar={() => setAbierto(true)}
      />
      {lista.length === 0 ? (
        <EstadoVacio
          icon={CalendarDays}
          titulo="Sin turnos"
          texto="Cada turno pasa por estos estados:"
          chips={ESTADOS_TURNO}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((t) => (
            <li key={t.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <div className="w-24 shrink-0">
                <p className="text-sm font-bold">{formatearFecha(t.fecha)}</p>
                <p className="text-xs text-muted-foreground">{t.hora} hs</p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{t.motivo}</p>
                  <Badge tono={TONO_TURNO[t.estado]}>{t.estado}</Badge>
                </div>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                  {t.profesional && <span>{t.profesional}</span>}
                  {t.sucursal && <span>{t.sucursal}</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {t.estado === "Pendiente" && (
                  <BotonMini
                    icon={Check}
                    label="Confirmar"
                    onClick={() => cambiarEstado(t, "Confirmado")}
                  />
                )}
                {t.estado === "Confirmado" && (
                  <BotonMini
                    icon={Check}
                    label="Atendido"
                    onClick={() => cambiarEstado(t, "Atendido")}
                  />
                )}
                {(t.estado === "Pendiente" || t.estado === "Confirmado") && (
                  <BotonMini
                    icon={X}
                    label="Cancelar"
                    onClick={() => cambiarEstado(t, "Cancelado")}
                  />
                )}
                <BotonBorrar
                  etiqueta="Eliminar turno"
                  onClick={() => {
                    setTurnosStore((prev) => prev.filter((x) => x.id !== t.id));
                    onToast("Turno eliminado");
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo turno" onClose={() => setAbierto(false)}>
          <TurnoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // Se agenda en la Agenda de la empresa: aparece también en Agenda y Dashboard.
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente");
              if (error) {
                onToast(error);
                return;
              }
              setAbierto(false);
              onToast("Turno agendado (también figura en la Agenda)");
            }}
          />
        </Modal>
      )}
    </div>
  );
}
