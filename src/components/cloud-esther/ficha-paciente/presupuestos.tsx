/* Ubicación: src/components/cloud-esther/ficha-paciente/presupuestos.tsx

   Presupuestos del paciente.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useState, type FormEvent } from "react";
import { Plus, X, Stethoscope, ReceiptText, Check, CircleDollarSign } from "lucide-react";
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
  SelectId,
  TEXTAREA,
  TONO_PRESUPUESTO,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  type DiagnosticoPaciente,
  ESTADOS_PRESUPUESTO,
  type EstadoPresupuesto,
  type LineaPresupuesto,
  type PresupuestoPaciente,
  type TratamientoPaciente,
  formatearFecha,
  formatearMonto,
  hoyISO,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Presupuestos ───────────── */

export type LineaForm = { descripcion: string; pieza: string; cantidad: string; precio: string };

export function PresupuestoForm({
  diagnosticos,
  tratamientos,
  onSubmit,
  onCancel,
}: {
  diagnosticos: DiagnosticoPaciente[];
  tratamientos: TratamientoPaciente[];
  onSubmit: (p: {
    fecha: string;
    lineas: LineaPresupuesto[];
    notas: string;
    diagnosticoId: number | null;
    tratamientoId: number | null;
    profesional: string;
  }) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const [lineas, setLineas] = useState<LineaForm[]>([
    { descripcion: "", pieza: "", cantidad: "1", precio: "" },
  ]);
  const [notas, setNotas] = useState("");
  const [diagnosticoId, setDiagnosticoId] = useState<number | null>(null);
  const [tratamientoId, setTratamientoId] = useState<number | null>(null);
  const [profesional, setProfesional] = useState("");
  const [error, setError] = useState("");

  const total = lineas.reduce(
    (acc, l) => acc + (Number(l.cantidad) || 0) * (Number(l.precio) || 0),
    0,
  );

  const cambiarLinea = (i: number, campo: keyof LineaForm, valor: string) => {
    setLineas((prev) => prev.map((l, idx) => (idx === i ? { ...l, [campo]: valor } : l)));
    setError("");
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validas = lineas.filter(
      (l) => l.descripcion.trim() && Number(l.cantidad) > 0 && Number(l.precio) > 0,
    );
    if (validas.length === 0) {
      setError("Agregá al menos una práctica con cantidad y precio.");
      return;
    }
    onSubmit({
      fecha,
      notas: notas.trim(),
      diagnosticoId,
      tratamientoId,
      profesional: profesional.trim(),
      lineas: validas.map((l) => ({
        descripcion: l.descripcion.trim(),
        pieza: l.pieza.trim(),
        cantidad: Number(l.cantidad),
        precio: Number(l.precio),
      })),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Diagnóstico relacionado">
          <SelectId
            value={diagnosticoId}
            onChange={setDiagnosticoId}
            opciones={diagnosticos.map((d) => ({
              id: d.id,
              label: d.pieza ? `${d.titulo} · pieza ${d.pieza}` : d.titulo,
            }))}
            placeholder="Sin vincular"
          />
        </Field>
        <Field label="Tratamiento relacionado">
          <SelectId
            value={tratamientoId}
            onChange={setTratamientoId}
            opciones={tratamientos.map((t) => ({ id: t.id, label: t.nombre }))}
            placeholder="Sin vincular"
          />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Profesional responsable"
          />
        </Field>
      </div>

      <div>
        <div className="grid grid-cols-[minmax(0,1fr)_56px_60px_96px_28px] gap-2 px-0.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>Práctica</span>
          <span>Pieza</span>
          <span>Cant.</span>
          <span>Precio</span>
          <span />
        </div>
        <div className="space-y-2">
          {lineas.map((l, i) => (
            <div
              key={i}
              className="grid grid-cols-[minmax(0,1fr)_56px_60px_96px_28px] items-center gap-2"
            >
              <input
                autoFocus={i === 0}
                list="dl-practicas"
                value={l.descripcion}
                onChange={(e) => cambiarLinea(i, "descripcion", e.target.value)}
                className={INPUT}
                placeholder="Ej: Limpieza"
              />
              <input
                value={l.pieza}
                onChange={(e) => cambiarLinea(i, "pieza", e.target.value)}
                className={INPUT}
                placeholder="26"
              />
              <input
                type="number"
                min={1}
                value={l.cantidad}
                onChange={(e) => cambiarLinea(i, "cantidad", e.target.value)}
                className={INPUT}
              />
              <input
                type="number"
                min={0}
                value={l.precio}
                onChange={(e) => cambiarLinea(i, "precio", e.target.value)}
                className={INPUT}
                placeholder="0"
              />
              <button
                type="button"
                onClick={() =>
                  setLineas((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev))
                }
                aria-label="Quitar práctica"
                disabled={lineas.length === 1}
                className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setLineas((prev) => [
              ...prev,
              { descripcion: "", pieza: "", cantidad: "1", precio: "" },
            ])
          }
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"
        >
          <Plus className="size-3.5" />
          Agregar práctica
        </button>
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
      </div>

      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Condiciones, validez, observaciones…"
        />
      </Field>

      <div className="flex items-center justify-between border-t border-border pt-2">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-lg font-bold">{formatearMonto(total)}</span>
      </div>

      <Acciones etiqueta="Crear presupuesto" onCancel={onCancel} />
    </form>
  );
}

export function PresupuestosSec({ datos, cambiar, onToast, onSeccion }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);

  const cambiarEstado = (p: PresupuestoPaciente, estado: EstadoPresupuesto) => {
    // TODO backend: PATCH /pacientes/:id/presupuestos/:presupuestoId { estado }
    cambiar("presupuestos", (prev) => prev.map((x) => (x.id === p.id ? { ...x, estado } : x)));
    onToast(`${p.numero}: ${estado.toLowerCase()}`);
  };

  const totalDe = (p: PresupuestoPaciente) =>
    p.lineas.reduce((acc, l) => acc + l.cantidad * l.precio, 0);

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Presupuestos"
        descripcion="Presupuestos con sus prácticas y estado de aprobación."
        etiquetaBoton="Nuevo presupuesto"
        onAgregar={() => setAbierto(true)}
      />
      {datos.presupuestos.length === 0 ? (
        <EstadoVacio
          icon={ReceiptText}
          titulo="Sin presupuestos"
          texto="Cada presupuesto pasa por estos estados:"
          chips={ESTADOS_PRESUPUESTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {datos.presupuestos.map((p) => (
            <li key={p.id} className={ITEM}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{p.numero}</p>
                  <span className="text-[11px] text-muted-foreground">
                    {formatearFecha(p.fecha)}
                  </span>
                  <Badge tono={TONO_PRESUPUESTO[p.estado]}>{p.estado}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold">{formatearMonto(totalDe(p))}</span>
                  <BotonBorrar
                    etiqueta="Eliminar presupuesto"
                    onClick={() => {
                      // TODO backend: DELETE /pacientes/:id/presupuestos/:presupuestoId
                      cambiar("presupuestos", (prev) => prev.filter((x) => x.id !== p.id));
                      onToast("Presupuesto eliminado");
                    }}
                  />
                </div>
              </div>
              <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-background/70 text-xs">
                {p.lineas.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-2.5 py-1.5">
                    <span className="min-w-0 truncate">
                      {l.descripcion}
                      {l.pieza && <span className="text-muted-foreground"> · pieza {l.pieza}</span>}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {l.cantidad} × {formatearMonto(l.precio)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.diagnosticoId && <Badge tono="primary">Diagnóstico vinculado</Badge>}
                {p.tratamientoId && <Badge tono="verde">Tratamiento vinculado</Badge>}
                {p.profesional && <Badge tono="gris">{p.profesional}</Badge>}
              </div>
              {p.notas && <p className="mt-1.5 text-xs italic text-muted-foreground">{p.notas}</p>}
              {(p.estado === "Borrador" || p.estado === "Enviado") && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.estado === "Borrador" && (
                    <BotonMini
                      label="Marcar como enviado"
                      onClick={() => cambiarEstado(p, "Enviado")}
                    />
                  )}
                  {p.estado === "Enviado" && (
                    <>
                      <BotonMini
                        icon={Check}
                        label="Aprobado"
                        onClick={() => cambiarEstado(p, "Aprobado")}
                      />
                      <BotonMini
                        icon={X}
                        label="Rechazado"
                        onClick={() => cambiarEstado(p, "Rechazado")}
                      />
                    </>
                  )}
                </div>
              )}
              {p.estado === "Aprobado" && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <BotonMini
                    icon={CircleDollarSign}
                    label="Preparar facturación"
                    onClick={() =>
                      onToast(`${p.numero}: facturación pendiente de integración fiscal`)
                    }
                  />
                  {p.tratamientoId && onSeccion && (
                    <BotonMini
                      icon={Stethoscope}
                      label="Ver tratamiento"
                      onClick={() => onSeccion("tratamientos")}
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo presupuesto" onClose={() => setAbierto(false)}>
          <PresupuestoForm
            diagnosticos={datos.diagnosticos}
            tratamientos={datos.tratamientos}
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/presupuestos (el número lo asigna el servidor)
              const siguiente =
                datos.presupuestos.reduce(
                  (max, r) => Math.max(max, Number(r.numero.replace(/\D/g, "")) || 0),
                  0,
                ) + 1;
              const numero = `PR-${String(siguiente).padStart(4, "0")}`;
              cambiar("presupuestos", (prev) => [
                ...prev,
                { ...nuevo, id: Date.now(), numero, estado: "Borrador" as const },
              ]);
              setAbierto(false);
              onToast(`Presupuesto ${numero} creado`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
