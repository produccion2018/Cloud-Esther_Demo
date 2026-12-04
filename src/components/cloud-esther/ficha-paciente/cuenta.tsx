/* Ubicación: src/components/cloud-esther/ficha-paciente/cuenta.tsx

   Cuenta corriente del paciente.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useState, type FormEvent } from "react";
import { ReceiptText, Wallet, Check, type LucideIcon } from "lucide-react";
import {
  Acciones,
  Badge,
  BotonBorrar,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  SelectField,
  TEXTAREA,
  TONO_MOVIMIENTO,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  MEDIOS_PAGO,
  type Movimiento,
  TIPOS_MOVIMIENTO,
  type TipoMovimiento,
  formatearFecha,
  formatearMonto,
  hoyISO,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Cuenta corriente ───────────── */

export function MovimientoForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (m: Omit<Movimiento, "id">) => void;
  onCancel: () => void;
}) {
  const [tipo, setTipo] = useState<TipoMovimiento>("Cargo");
  const [fecha, setFecha] = useState(hoyISO());
  const [concepto, setConcepto] = useState("");
  const [medio, setMedio] = useState(MEDIOS_PAGO[0]!);
  const [monto, setMonto] = useState("");
  const [notas, setNotas] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      tipo,
      fecha,
      concepto: concepto.trim(),
      medio: tipo === "Pago" ? medio : "",
      monto: Number(monto),
      notas: notas.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de movimiento *">
          <SelectField
            value={tipo}
            onChange={(v) => setTipo(v as TipoMovimiento)}
            options={TIPOS_MOVIMIENTO}
          />
        </Field>
        <Field label="Fecha">
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label="Concepto *">
        <input
          autoFocus
          required
          list="dl-practicas"
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          className={INPUT}
          placeholder={tipo === "Pago" ? "Ej: Pago de tratamiento" : "Ej: Endodoncia pieza 26"}
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        {tipo === "Pago" && (
          <Field label="Medio de pago">
            <SelectField value={medio} onChange={setMedio} options={MEDIOS_PAGO} />
          </Field>
        )}
        <Field label="Monto (ARS) *">
          <input
            required
            type="number"
            min={1}
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className={INPUT}
            placeholder="0"
          />
        </Field>
      </div>
      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Observaciones…"
        />
      </Field>
      <Acciones etiqueta="Guardar movimiento" onCancel={onCancel} />
    </form>
  );
}

export function ResumenCuenta({
  etiqueta,
  valor,
  icon: Icon,
  tono,
}: {
  etiqueta: string;
  valor: string;
  icon: LucideIcon;
  tono?: string;
}) {
  return (
    // Etiqueta e ícono arriba; el valor usa todo el ancho y nunca se parte (fecha · hora, $ 35.000).
    <div className="group @container relative flex min-h-[80px] min-w-0 flex-col gap-1.5 overflow-hidden rounded-[20px] border border-transparent p-2.5 shadow-[0_14px_32px_-24px_rgba(76,29,149,0.55)] transition duration-300 [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(140deg,rgba(124,58,237,0.30),rgba(217,70,239,0.12)_45%,rgba(124,58,237,0.05))_border-box] hover:-translate-y-0.5 sm:min-h-[88px] sm:p-3.5">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-gradient-to-br from-primary/15 to-fuchsia-400/15 blur-2xl transition group-hover:scale-125"
      />
      <div className="relative flex items-start justify-between gap-1.5">
        <p className="min-w-0 text-[9.5px] font-bold uppercase leading-tight tracking-[0.02em] text-muted-foreground sm:text-[10px] sm:tracking-[0.1em]">
          {etiqueta}
        </p>
        <span className="hidden size-6 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-[0_8px_16px_-8px_rgba(124,58,237,0.9)] @[8.5rem]:grid sm:size-9 sm:rounded-xl">
          <Icon className="size-3 sm:size-4" />
        </span>
      </div>
      <p
        className={`relative mt-auto whitespace-nowrap font-bold leading-tight tracking-tight tabular-nums ${tono ?? "text-foreground"}`}
        style={{
          fontSize: `clamp(11px, calc(100cqi / ${Math.max(1, valor.length * 0.62).toFixed(2)}), 18px)`,
        }}
      >
        {valor}
      </p>
    </div>
  );
}

export function CuentaSec({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const lista = [...datos.cuenta].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const cargos = datos.cuenta
    .filter((m) => m.tipo === "Cargo")
    .reduce((acc, m) => acc + m.monto, 0);
  const pagos = datos.cuenta.filter((m) => m.tipo === "Pago").reduce((acc, m) => acc + m.monto, 0);
  const creditos = datos.cuenta
    .filter((m) => m.tipo === "Nota de crédito")
    .reduce((acc, m) => acc + m.monto, 0);
  const saldo = cargos - pagos - creditos;

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Cuenta corriente"
        descripcion="Cargos, pagos y saldo del paciente."
        etiquetaBoton="Nuevo movimiento"
        onAgregar={() => setAbierto(true)}
      />

      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
        <ResumenCuenta etiqueta="Cargos" valor={formatearMonto(cargos)} icon={ReceiptText} />
        <ResumenCuenta
          etiqueta="Pagos y créditos"
          valor={formatearMonto(pagos + creditos)}
          icon={Check}
          tono="text-emerald-600"
        />
        <ResumenCuenta
          etiqueta={saldo > 0 ? "Saldo adeudado" : "Saldo"}
          valor={formatearMonto(Math.abs(saldo))}
          icon={Wallet}
          tono={saldo > 0 ? "text-destructive" : saldo < 0 ? "text-emerald-600" : ""}
        />
      </div>

      {lista.length === 0 ? (
        <EstadoVacio
          icon={Wallet}
          titulo="Sin movimientos"
          texto="Tipos de movimiento disponibles:"
          chips={TIPOS_MOVIMIENTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((m) => (
            <li key={m.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <div className="w-24 shrink-0">
                <p className="text-sm font-bold">{formatearFecha(m.fecha)}</p>
                <Badge tono={TONO_MOVIMIENTO[m.tipo]}>{m.tipo}</Badge>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{m.concepto}</p>
                <p className="text-[11px] text-muted-foreground">{m.medio || "—"}</p>
                {m.notas && <p className="text-xs italic text-muted-foreground">{m.notas}</p>}
              </div>
              <p
                className={`text-base font-bold ${m.tipo === "Cargo" ? "text-foreground" : "text-emerald-600"}`}
              >
                {m.tipo === "Cargo" ? "" : "− "}
                {formatearMonto(m.monto)}
              </p>
              <BotonBorrar
                etiqueta="Eliminar movimiento"
                onClick={() => {
                  // TODO backend: DELETE /pacientes/:id/cuenta/:movimientoId
                  cambiar("cuenta", (prev) => prev.filter((x) => x.id !== m.id));
                  onToast("Movimiento eliminado");
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Nuevo movimiento" onClose={() => setAbierto(false)}>
          <MovimientoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/cuenta
              cambiar("cuenta", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Movimiento guardado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}
