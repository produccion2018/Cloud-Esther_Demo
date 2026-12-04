/* Ubicación: src/components/cloud-esther/ficha-paciente/laboratorio.tsx

   Trabajos de laboratorio: pruebas, repeticiones, archivos y seguimiento.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNivel } from "@/lib/cloud-esther/niveles";
import {
  CalendarDays,
  Check,
  Paperclip,
  Upload,
  Loader2,
  Printer,
  FlaskConical,
  Truck,
  PackageCheck,
  Clock3,
  Camera,
  CircleDollarSign,
  PencilLine,
  MessageCircle,
  RotateCcw,
  ClipboardCheck,
} from "lucide-react";
import { documentoPDF } from "@/lib/descargas";
import { precioDeLista, storeLaboratorios } from "@/lib/cloud-esther/laboratorios-store";
import { achicarFoto, archivosEnLaNube, guardarArchivo } from "@/lib/clinica/subir-imagen";
import {
  Acciones,
  BTN_PRIMARIO,
  Badge,
  BotonBorrar,
  BotonMini,
  CIRCULO_ICONO,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  Modal,
  type PropsSeccion,
  SelectField,
  TEXTAREA,
  TONO_LABORATORIO,
  type Tono,
  useProfesionales,
} from "@/components/cloud-esther/ficha-paciente/comun";
import { ResumenCuenta } from "@/components/cloud-esther/ficha-paciente/cuenta";
import {
  type ArchivoLaboratorio,
  CATEGORIAS_ARCHIVO_LAB,
  COLORES_VITA,
  ESTADOS_LABORATORIO,
  ETAPAS_PRUEBA_LAB,
  type EstadoLaboratorio,
  MATERIALES_LAB,
  MOTIVOS_REPETICION_LAB,
  type PruebaLaboratorio,
  type RepeticionLaboratorio,
  TIPOS_TRABAJO_LAB,
  type TrabajoLaboratorio,
  esImagenLab,
  escapar,
  formatearFecha,
  formatearMonto,
  hoyISO,
  laboratorioLlego,
  textoAvisoLaboratorio,
  textoReclamoLaboratorio,
  useTodosLosRegistros,
} from "@/components/cloud-esther/ficha-paciente/registros";
import { useCodigoMoneda } from "@/components/cloud-esther/ficha-paciente/tratamientos";
import { TurnoForm, agendarTurnoPaciente } from "@/components/cloud-esther/ficha-paciente/turnos";

/* ───────────── Laboratorio ───────────── */

/* Laboratorio: se elige uno de la lista (los habituales y los que la clínica ya usó) o se escribe
   el nombre de uno nuevo. Lo escrito queda como sugerencia para la próxima vez. */
export function CampoLaboratorio({
  valor,
  onChange,
}: {
  valor: string;
  onChange: (v: string) => void;
}) {
  const todos = useTodosLosRegistros();
  const usados = Object.values(todos).flatMap((r) =>
    (r?.laboratorio ?? []).map((t) => t.proveedor?.trim() ?? ""),
  );
  // Primero los laboratorios del directorio de la clínica (Laboratorio → Todos los laboratorios)
  const directorio = storeLaboratorios.usar().laboratorios.map((l) => l.nombre);
  // Solo laboratorios REALES de la clínica: su directorio + los que ya usó. Sin nombres inventados.
  // Si no hay ninguno, igual se puede escribir el nombre manualmente (el "Otro").
  const opciones = [...new Set([...directorio, ...usados.filter(Boolean)])].slice(0, 8);
  return (
    <div className="space-y-2">
      <datalist id="dl-laboratorios">
        {opciones.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <input
        list="dl-laboratorios"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT}
        placeholder="Elegí uno o escribí el nombre de tu laboratorio"
        maxLength={80}
      />
      <div className="flex flex-wrap gap-1.5">
        {opciones.map((n) => {
          const on = valor.trim().toLowerCase() === n.toLowerCase();
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(on ? "" : n)}
              aria-pressed={on}
              className={`max-w-full truncate rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                on
                  ? "border-primary bg-gradient-to-r from-primary to-fuchsia-500 text-white shadow-[0_6px_16px_-8px_rgba(124,58,237,0.9)]"
                  : "border-primary/15 bg-white text-muted-foreground hover:-translate-y-px hover:border-primary/40 hover:text-primary"
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LaboratorioForm({
  inicial,
  onSubmit,
  onCancel,
}: {
  inicial?: TrabajoLaboratorio | undefined;
  onSubmit: (t: Omit<TrabajoLaboratorio, "id" | "estado">) => void;
  onCancel: () => void;
}) {
  const profesionales = useProfesionales();
  const moneda = useCodigoMoneda();
  const [tipo, setTipo] = useState(inicial?.tipo ?? TIPOS_TRABAJO_LAB[0] ?? "");
  const [pieza, setPieza] = useState(inicial?.pieza ?? "");
  const [material, setMaterial] = useState(inicial?.material ?? MATERIALES_LAB[0] ?? "");
  const [color, setColor] = useState(inicial?.color ?? "");
  const [proveedor, setProveedor] = useState(inicial?.proveedor ?? "");
  const [profesional, setProfesional] = useState(inicial?.profesional ?? profesionales[0] ?? "");
  const [fechaEnvio, setFechaEnvio] = useState(inicial?.fechaEnvio ?? hoyISO());
  const [fechaEntregaEstimada, setFechaEntregaEstimada] = useState(
    inicial?.fechaEntregaEstimada ?? "",
  );
  const [costo, setCosto] = useState(inicial?.costo ? String(inicial.costo) : "");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [error, setError] = useState("");
  // Lista de precios del laboratorio: completa costo y entrega (si no los tocaste a mano)
  const directorio = storeLaboratorios.usar().laboratorios;
  const lista = precioDeLista(directorio, proveedor, tipo);
  const [costoAMano, setCostoAMano] = useState(!!inicial);
  const [entregaAMano, setEntregaAMano] = useState(!!inicial?.fechaEntregaEstimada);
  useEffect(() => {
    if (!lista) return;
    if (!costoAMano) setCosto(String(lista.precio || ""));
    if (!entregaAMano && lista.dias > 0 && fechaEnvio)
      setFechaEntregaEstimada(sumarDiasLab(fechaEnvio, lista.dias));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista?.id, lista?.precio, lista?.dias, fechaEnvio]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (fechaEntregaEstimada && fechaEntregaEstimada < fechaEnvio) {
      setError("La entrega estimada no puede ser anterior a la fecha de envío.");
      return;
    }
    onSubmit({
      tipo,
      pieza: pieza.trim(),
      material,
      color,
      proveedor: proveedor.trim(),
      profesional,
      fechaEnvio,
      fechaEntregaEstimada,
      costo: Number(costo) || 0,
      notas: notas.trim(),
      historial: inicial?.historial ?? [],
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de trabajo *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_TRABAJO_LAB} />
        </Field>
        <Field label="Pieza / zona">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 21, arcada superior"
          />
        </Field>
        <Field label="Material">
          <SelectField value={material} onChange={setMaterial} options={MATERIALES_LAB} />
        </Field>
        <Field label="Color (escala VITA)">
          <SelectField
            value={color}
            onChange={setColor}
            options={COLORES_VITA}
            placeholder="Sin especificar"
          />
        </Field>
        <Field label="Laboratorio proveedor">
          <CampoLaboratorio valor={proveedor} onChange={setProveedor} />
        </Field>
        <Field label="Profesional">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label="Fecha de envío">
          <input
            type="date"
            value={fechaEnvio}
            onChange={(e) => setFechaEnvio(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Entrega estimada">
          <input
            type="date"
            value={fechaEntregaEstimada}
            onChange={(e) => {
              setFechaEntregaEstimada(e.target.value);
              setEntregaAMano(true);
            }}
            className={INPUT}
          />
        </Field>
        <Field label={`Costo del laboratorio (${moneda})`}>
          <input
            type="number"
            min={0}
            value={costo}
            onChange={(e) => {
              setCosto(e.target.value);
              setCostoAMano(true);
            }}
            className={INPUT}
            placeholder="0"
          />
        </Field>
      </div>
      {lista && (
        <p className="rounded-xl bg-primary/[0.05] px-3 py-2 text-xs text-muted-foreground">
          Lista de {proveedor.trim()}:{" "}
          <b className="text-foreground">{formatearMonto(lista.precio)}</b>
          {lista.dias > 0 ? ` · tarda ${lista.dias} días` : ""}
          {(costoAMano && Number(costo) !== lista.precio) || (entregaAMano && lista.dias > 0) ? (
            <button
              type="button"
              onClick={() => {
                setCostoAMano(false);
                setEntregaAMano(false);
                setCosto(String(lista.precio || ""));
                if (lista.dias > 0 && fechaEnvio)
                  setFechaEntregaEstimada(sumarDiasLab(fechaEnvio, lista.dias));
              }}
              className="ml-2 font-semibold text-primary underline-offset-2 hover:underline"
            >
              Usar la lista
            </button>
          ) : null}
        </p>
      )}
      <Field label="Notas / especificaciones">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Forma, textura, oclusión, observaciones para el técnico…"
        />
      </Field>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones
        etiqueta={inicial ? "Guardar cambios" : "Enviar a laboratorio"}
        onCancel={onCancel}
      />
    </form>
  );
}

/** Fecha ISO `n` días después de `f`. */
export function sumarDiasLab(f: string, n: number) {
  const d = new Date(`${f}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Fecha ISO dentro de n días (para proponer la nueva entrega). */
export function enDiasISO(n: number) {
  const d = new Date(`${hoyISO()}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* Prueba en boca: si hay que ajustar, el trabajo vuelve al laboratorio con nueva entrega. */
export function PruebaLaboratorioForm({
  trabajo,
  onSubmit,
  onCancel,
}: {
  trabajo: TrabajoLaboratorio;
  onSubmit: (p: Omit<PruebaLaboratorio, "id">, nuevaEntrega: string) => void;
  onCancel: () => void;
}) {
  const hechas = new Set(
    (trabajo.pruebas ?? []).filter((p) => p.resultado === "Aprobada").map((p) => p.etapa),
  );
  const [etapa, setEtapa] = useState(
    ETAPAS_PRUEBA_LAB.find((e) => !hechas.has(e)) ?? ETAPAS_PRUEBA_LAB[0]!,
  );
  const [resultado, setResultado] = useState<PruebaLaboratorio["resultado"]>("Aprobada");
  const [nota, setNota] = useState("");
  const [nuevaEntrega, setNuevaEntrega] = useState(enDiasISO(7));
  const [error, setError] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (resultado === "Ajustar" && !nota.trim()) {
      setError("Contale al laboratorio qué hay que ajustar.");
      return;
    }
    if (resultado === "Ajustar" && (!nuevaEntrega || nuevaEntrega < hoyISO())) {
      setError("Indicá la nueva entrega (desde hoy en adelante).");
      return;
    }
    onSubmit(
      { etapa, fecha: hoyISO(), resultado, nota: nota.trim() },
      resultado === "Ajustar" ? nuevaEntrega : "",
    );
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
      </p>
      <Field label="Etapa">
        <SelectField value={etapa} onChange={setEtapa} options={ETAPAS_PRUEBA_LAB} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["Aprobada", "Salió bien"],
            ["Ajustar", "Hay que ajustar"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={resultado === v}
            onClick={() => {
              setResultado(v);
              setError("");
            }}
            className={`min-h-11 rounded-xl border px-3 text-sm font-semibold transition ${
              resultado === v
                ? v === "Aprobada"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-amber-300 bg-amber-50 text-amber-700"
                : "border-primary/15 bg-card text-muted-foreground hover:border-primary/30"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <Field label={resultado === "Ajustar" ? "Qué hay que ajustar *" : "Notas"}>
        <textarea
          rows={2}
          value={nota}
          onChange={(e) => {
            setNota(e.target.value);
            setError("");
          }}
          className={TEXTAREA}
          placeholder={
            resultado === "Ajustar"
              ? "Ej: abrir contacto distal, bajar oclusión, aclarar el color…"
              : "Opcional"
          }
        />
      </Field>
      {resultado === "Ajustar" && (
        <Field label="Nueva entrega estimada *">
          <input
            type="date"
            value={nuevaEntrega}
            min={hoyISO()}
            onChange={(e) => setNuevaEntrega(e.target.value)}
            className={INPUT}
          />
        </Field>
      )}
      {resultado === "Ajustar" && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          El trabajo vuelve al laboratorio y queda «Enviado» de nuevo.
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones
        etiqueta={resultado === "Ajustar" ? "Volver a enviar" : "Guardar prueba"}
        onCancel={onCancel}
      />
    </form>
  );
}

/* Repetición: el trabajo vuelve al laboratorio por un problema (garantía o con costo). */
export function RepeticionLaboratorioForm({
  trabajo,
  onSubmit,
  onCancel,
}: {
  trabajo: TrabajoLaboratorio;
  onSubmit: (r: Omit<RepeticionLaboratorio, "id">) => void;
  onCancel: () => void;
}) {
  const moneda = useCodigoMoneda();
  const [motivo, setMotivo] = useState(MOTIVOS_REPETICION_LAB[0]!);
  const [detalle, setDetalle] = useState("");
  const [garantia, setGarantia] = useState(true);
  const [costoExtra, setCostoExtra] = useState("");
  const [nuevaEntrega, setNuevaEntrega] = useState(enDiasISO(7));
  const [error, setError] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (motivo === "Otro" && !detalle.trim()) {
      setError("Escribí el motivo.");
      return;
    }
    if (!nuevaEntrega || nuevaEntrega < hoyISO()) {
      setError("Indicá la nueva entrega (desde hoy en adelante).");
      return;
    }
    onSubmit({
      fecha: hoyISO(),
      motivo,
      detalle: detalle.trim(),
      garantia,
      costoExtra: garantia ? 0 : Number(costoExtra) || 0,
      nuevaEntrega,
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
        {(trabajo.repeticiones?.length ?? 0) > 0
          ? ` · ya volvió ${trabajo.repeticiones!.length} ${trabajo.repeticiones!.length === 1 ? "vez" : "veces"}`
          : ""}
      </p>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Motivo">
          <SelectField
            value={motivo}
            onChange={(v) => {
              setMotivo(v);
              setError("");
            }}
            options={MOTIVOS_REPETICION_LAB}
          />
        </Field>
        <Field label="Nueva entrega estimada *">
          <input
            type="date"
            value={nuevaEntrega}
            min={hoyISO()}
            onChange={(e) => setNuevaEntrega(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <Field label={motivo === "Otro" ? "Detalle *" : "Detalle para el laboratorio"}>
        <textarea
          rows={2}
          value={detalle}
          onChange={(e) => {
            setDetalle(e.target.value);
            setError("");
          }}
          className={TEXTAREA}
          placeholder="Ej: no asienta en mesial, el color quedó más oscuro que el 21…"
        />
      </Field>
      <label className="flex items-center gap-2 rounded-xl border border-primary/10 bg-primary/[0.03] px-3 py-2.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={garantia}
          onChange={(e) => setGarantia(e.target.checked)}
          className="size-4 accent-[var(--color-primary)]"
        />
        Va por garantía (sin costo)
      </label>
      {!garantia && (
        <Field label={`Costo extra del laboratorio (${moneda})`}>
          <input
            type="number"
            min={0}
            value={costoExtra}
            onChange={(e) => setCostoExtra(e.target.value)}
            className={INPUT}
            placeholder="0"
          />
        </Field>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <Acciones etiqueta="Volver a enviar" onCancel={onCancel} />
    </form>
  );
}

/** El trabajo vuelve al laboratorio: queda «Enviado» de nuevo (con nueva entrega si se indicó). */
export function volverAlLaboratorio(
  t: TrabajoLaboratorio,
  nuevaEntrega: string,
  extra: Partial<TrabajoLaboratorio>,
): TrabajoLaboratorio {
  const { avisadoPaciente: _a, reclamadoEl: _r, ...resto } = t;
  return {
    ...resto,
    ...extra,
    estado: "Enviado",
    fechaEntregaEstimada: nuevaEntrega || "",
    historial: [
      ...(t.historial ?? []).filter(
        (h) =>
          h.estado !== "Enviado" &&
          h.estado !== "En proceso" &&
          h.estado !== "Listo para retirar" &&
          h.estado !== "Entregado",
      ),
      { estado: "Enviado", fecha: hoyISO() },
    ],
  };
}

/* Pruebas y repeticiones del trabajo, en una línea compacta. */
export function SeguimientoPruebas({ t }: { t: TrabajoLaboratorio }) {
  const pruebas = t.pruebas ?? [];
  const reps = t.repeticiones ?? [];
  if (!pruebas.length && !reps.length) return null;
  return (
    <div className="mt-2.5 space-y-1.5">
      {pruebas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-muted-foreground">Pruebas:</span>
          {pruebas.map((p) => (
            <span
              key={p.id}
              title={p.nota || undefined}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                p.resultado === "Aprobada"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {p.resultado === "Aprobada" ? (
                <Check className="size-3" />
              ) : (
                <RotateCcw className="size-3" />
              )}
              {p.etapa} {formatearFecha(p.fecha).slice(0, 5)}
            </span>
          ))}
        </div>
      )}
      {reps.map((r, i) => (
        <p
          key={r.id}
          className="rounded-lg bg-rose-50/70 px-2.5 py-1.5 text-[11.5px] text-rose-800"
        >
          <span className="font-semibold">
            Repetición {reps.length > 1 ? `${i + 1} ` : ""}· {r.motivo}
          </span>
          {r.detalle ? ` — ${r.detalle}` : ""}
          <span className="text-rose-700/80">
            {" "}
            · {formatearFecha(r.fecha).slice(0, 5)} ·{" "}
            {r.garantia
              ? "garantía"
              : r.costoExtra
                ? `costo extra ${formatearMonto(r.costoExtra)}`
                : "con costo"}
          </span>
        </p>
      ))}
      {pruebas.some((p) => p.resultado === "Ajustar" && p.nota) && (
        <p className="text-[11px] text-muted-foreground">
          Último ajuste pedido:{" "}
          {[...pruebas].reverse().find((p) => p.resultado === "Ajustar")?.nota}
        </p>
      )}
    </div>
  );
}

export const MAX_ARCHIVOS_LAB = 10;
export const MAX_PESO_LAB = 10 * 1024 * 1024;
export const pesoLegible = (b: number) =>
  b >= 1024 * 1024
    ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`
    : `${Math.max(1, Math.round(b / 1024))} KB`;
/** Etiqueta corta del tipo de archivo (STL, PDF, ZIP…). */
export const extensionLab = (nombre: string) =>
  (nombre.split(".").pop() ?? "").slice(0, 4).toUpperCase() || "ARCH";

/* Fotos y archivos del trabajo: van SIEMPRE a Cloudinary (en los datos queda solo la dirección). */
export function ArchivosLaboratorio({
  trabajo,
  onGuardar,
  onCerrar,
  onToast,
}: {
  trabajo: TrabajoLaboratorio;
  onGuardar: (archivos: ArchivoLaboratorio[]) => void;
  onCerrar: () => void;
  onToast: (m: string) => void;
}) {
  const [archivos, setArchivos] = useState<ArchivoLaboratorio[]>(trabajo.archivos ?? []);
  const [categoria, setCategoria] = useState(CATEGORIAS_ARCHIVO_LAB[0]!);
  const [subiendo, setSubiendo] = useState<{ hecho: number; total: number } | null>(null);
  const camara = useRef<HTMLInputElement>(null);
  const selector = useRef<HTMLInputElement>(null);

  const agregar = async (lista: FileList | null) => {
    if (!lista?.length) return;
    const libres = MAX_ARCHIVOS_LAB - archivos.length;
    if (libres <= 0) {
      onToast(`Hasta ${MAX_ARCHIVOS_LAB} archivos por trabajo`);
      return;
    }
    const todos = Array.from(lista);
    const grandes = todos.filter((f) => f.size > MAX_PESO_LAB);
    const validos = todos.filter((f) => f.size <= MAX_PESO_LAB).slice(0, libres);
    if (grandes.length) onToast(`${grandes.map((f) => f.name).join(", ")}: supera los 10 MB`);
    setSubiendo({ hecho: 0, total: validos.length });
    const nuevos: ArchivoLaboratorio[] = [];
    let fallaron = 0;
    for (const [i, f] of validos.entries()) {
      try {
        const esFoto = f.type.startsWith("image/") && !/heic/i.test(f.type);
        const enNube = archivosEnLaNube();
        // Sin nube (demo en este navegador) las fotos quedan más chicas y no entran archivos pesados
        const archivo = esFoto ? await achicarFoto(f, enNube ? 2400 : 1200) : f;
        if (!enNube && archivo.size > 1_500_000)
          throw new Error("En este demo, los archivos de más de 1,5 MB no se pueden guardar.");
        const url = await guardarArchivo(archivo, { nombre: f.name });
        if (!url) throw new Error("vacío");
        nuevos.push({
          id: Date.now() + i,
          nombre: f.name,
          url,
          categoria,
          fecha: hoyISO(),
          peso: archivo.size,
        });
      } catch (e) {
        fallaron++;
        if (fallaron === 1 && e instanceof Error && e.message) onToast(e.message);
      }
      setSubiendo({ hecho: i + 1, total: validos.length });
    }
    setSubiendo(null);
    if (nuevos.length) {
      const total = [...archivos, ...nuevos];
      setArchivos(total);
      onGuardar(total);
      onToast(
        `${nuevos.length} archivo${nuevos.length === 1 ? "" : "s"} adjuntado${nuevos.length === 1 ? "" : "s"}`,
      );
    }
  };

  const quitar = (a: ArchivoLaboratorio) => {
    const total = archivos.filter((x) => x.id !== a.id);
    setArchivos(total);
    onGuardar(total);
    onToast("Archivo quitado del trabajo");
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {trabajo.tipo}
        {trabajo.pieza ? ` · pieza ${trabajo.pieza}` : ""}
        {trabajo.proveedor ? ` · ${trabajo.proveedor}` : ""}
      </p>
      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-foreground/80">
          ¿Qué vas a adjuntar?
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIAS_ARCHIVO_LAB.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={categoria === c}
              onClick={() => setCategoria(c)}
              className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                categoria === c
                  ? "bg-primary text-primary-foreground"
                  : "bg-primary/[0.06] text-muted-foreground hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!!subiendo}
          onClick={() => camara.current?.click()}
          className="btn-ce-outline !min-h-11"
        >
          <Camera className="size-4" /> Sacar foto
        </button>
        <button
          type="button"
          disabled={!!subiendo}
          onClick={() => selector.current?.click()}
          className="btn-ce !min-h-11"
        >
          <Upload className="size-4" /> Subir archivos
        </button>
        <input
          ref={camara}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void agregar(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={selector}
          type="file"
          multiple
          accept="image/*,.pdf,.stl,.ply,.obj,.zip,.dcm"
          className="hidden"
          onChange={(e) => {
            void agregar(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">
        Fotos, PDF, escaneos STL / PLY / OBJ o ZIP · hasta {MAX_ARCHIVOS_LAB} archivos de 10 MB cada
        uno.
      </p>
      {subiendo && (
        <p className="flex items-center gap-2 rounded-xl bg-primary/[0.06] px-3 py-2 text-xs font-medium text-primary">
          <Loader2 className="size-4 animate-spin" /> Subiendo{" "}
          {subiendo.hecho + 1 > subiendo.total ? subiendo.total : subiendo.hecho + 1} de{" "}
          {subiendo.total}…
        </p>
      )}
      {archivos.length > 0 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {archivos.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-2.5 rounded-xl border border-primary/10 bg-card p-2"
            >
              <a
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 flex-1 items-center gap-2.5"
              >
                {esImagenLab(a) ? (
                  <img
                    src={a.url}
                    alt={a.nombre}
                    className="size-11 shrink-0 rounded-lg object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-[10px] font-bold text-primary">
                    {extensionLab(a.nombre)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{a.nombre}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {a.categoria} · {pesoLegible(a.peso)}
                  </span>
                </span>
              </a>
              <BotonBorrar etiqueta={`Quitar ${a.nombre}`} compacto onClick={() => quitar(a)} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onCerrar} disabled={!!subiendo} className={BTN_PRIMARIO}>
          Listo
        </button>
      </div>
    </div>
  );
}

/* Miniaturas de los archivos del trabajo (abren el original). */
export function MiniaturasLaboratorio({
  t,
  onAbrir,
}: {
  t: TrabajoLaboratorio;
  onAbrir: () => void;
}) {
  const archivos = t.archivos ?? [];
  if (!archivos.length) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {archivos.slice(0, 6).map((a) => (
        <a
          key={a.id}
          href={a.url}
          target="_blank"
          rel="noreferrer"
          title={`${a.categoria}: ${a.nombre}`}
          className="shrink-0"
        >
          {esImagenLab(a) ? (
            <img
              src={a.url}
              alt={a.nombre}
              className="size-10 rounded-lg border border-primary/10 object-cover"
              loading="lazy"
            />
          ) : (
            <span className="grid size-10 place-items-center rounded-lg border border-primary/10 bg-primary/[0.06] text-[9.5px] font-bold text-primary">
              {extensionLab(a.nombre)}
            </span>
          )}
        </a>
      ))}
      {archivos.length > 6 && (
        <button
          type="button"
          onClick={onAbrir}
          className="grid size-10 place-items-center rounded-lg bg-muted text-[11px] font-bold text-muted-foreground"
        >
          +{archivos.length - 6}
        </button>
      )}
    </div>
  );
}

/** Días entre hoy y la entrega estimada (negativo = demorado). */
export function diasParaEntrega(t: TrabajoLaboratorio) {
  if (!t.fechaEntregaEstimada) return null;
  const hoy = new Date(`${hoyISO()}T12:00:00`).getTime();
  const entrega = new Date(`${t.fechaEntregaEstimada}T12:00:00`).getTime();
  return Math.round((entrega - hoy) / 86_400_000);
}

export function avisoEntrega(t: TrabajoLaboratorio): { texto: string; tono: Tono } | null {
  if (t.estado === "Entregado" || t.estado === "Listo para retirar") return null;
  const dias = diasParaEntrega(t);
  if (dias === null) return null;
  if (dias < 0)
    return {
      texto: `Demorado ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}`,
      tono: "rojo",
    };
  if (dias === 0) return { texto: "Llega hoy", tono: "ambar" };
  if (dias === 1) return { texto: "Llega mañana", tono: "ambar" };
  return { texto: `Llega en ${dias} días`, tono: "gris" };
}

/* Línea de pasos del trabajo (Enviado → En proceso → Listo → Entregado). */
export function PasosLaboratorio({ trabajo }: { trabajo: TrabajoLaboratorio }) {
  const actual = ESTADOS_LABORATORIO.indexOf(trabajo.estado);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1">
      {ESTADOS_LABORATORIO.map((estado, i) => {
        const hecho = i <= actual;
        const fecha =
          trabajo.historial?.find((h) => h.estado === estado)?.fecha ??
          (i === 0 ? trabajo.fechaEnvio : "");
        return (
          <li key={estado} className="min-w-0">
            <div className="flex items-center">
              <span
                className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                  hecho
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-muted-foreground"
                } ${i === actual ? "ring-4 ring-primary/15" : ""}`}
              >
                {hecho ? <Check className="size-3" /> : i + 1}
              </span>
              {i < ESTADOS_LABORATORIO.length - 1 && (
                <span
                  className={`mx-1 h-0.5 flex-1 rounded-full ${i < actual ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>
            <p
              className={`mt-1 truncate text-[10px] font-semibold ${hecho ? "text-foreground" : "text-muted-foreground"}`}
            >
              {estado}
            </p>
            <p className="truncate whitespace-nowrap text-[10px] text-muted-foreground tabular-nums">
              {hecho && fecha ? (
                <>
                  <span className="hidden @lg:inline">{formatearFecha(fecha)}</span>
                  <span className="@lg:hidden">{formatearFecha(fecha).slice(0, 5)}</span>
                </>
              ) : (
                " "
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/* Orden de trabajo lista para imprimir y enviar al laboratorio. */
export function imprimirOrdenLaboratorio(t: TrabajoLaboratorio, paciente: string) {
  const fila = (k: string, v: string) => (v ? `<tr><th>${k}</th><td>${escapar(v)}</td></tr>` : "");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Orden de laboratorio · ${escapar(paciente)}</title>
  <style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;color:#1f1535;font-size:13px}h1{font-size:20px;margin:0 0 4px}
  .meta{color:#6b6480;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #eee8fb}
  th{width:34%;color:#6d28d9;font-weight:600}.firma{margin-top:48px;border-top:1px solid #999;width:240px;padding-top:6px;font-size:11px;color:#6b6480}</style></head><body>
  <h1>Orden de trabajo de laboratorio</h1><p class="meta">Emitida el ${escapar(formatearFecha(hoyISO()))}</p>
  <table>${fila("Paciente", paciente)}${fila("Trabajo", t.tipo)}${fila("Pieza / zona", t.pieza)}${fila("Material", t.material)}${fila("Color (VITA)", t.color ?? "")}
  ${fila("Laboratorio", t.proveedor)}${fila("Profesional", t.profesional ?? "")}${fila("Fecha de envío", formatearFecha(t.fechaEnvio))}
  ${fila("Entrega estimada", t.fechaEntregaEstimada ? formatearFecha(t.fechaEntregaEstimada) : "")}${fila("Especificaciones", t.notas)}${(() => {
    const r = t.repeticiones?.at(-1);
    const a = [...(t.pruebas ?? [])].reverse().find((p) => p.resultado === "Ajustar");
    const ultR = r
      ? `${r.motivo}${r.detalle ? `: ${r.detalle}` : ""} (${r.garantia ? "garantía" : "con costo"}, ${formatearFecha(r.fecha)})`
      : "";
    const ultA = a ? `${a.etapa}: ${a.nota} (${formatearFecha(a.fecha)})` : "";
    return (
      (r && (!a || r.fecha >= a.fecha) ? fila("Repetición", ultR) : "") +
      (a && (!r || a.fecha > r.fecha) ? fila("Ajuste pedido", ultA) : "")
    );
  })()}${
    t.archivos?.length
      ? `<tr><th>Archivos adjuntos</th><td>${
          t.archivos
            .filter((x) => /^https:/.test(x.url))
            .map(
              (x) =>
                `<a href="${escapar(x.url)}">${escapar(x.categoria)}: ${escapar(x.nombre)}</a>`,
            )
            .join("<br>") || `${t.archivos.length} archivo(s) en Cloud Esther`
        }</td></tr>`
      : ""
  }</table>
  <p class="firma">Firma y sello del profesional</p><script>window.onload=()=>{window.print()}</script></body></html>`;
  const w = documentoPDF(`orden-de-laboratorio-${paciente}`);
  w.document.write(html);
  w.document.close();
  return true;
}

export function LaboratorioSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  // Start: registrar trabajos y su estado. Pro en adelante: seguimiento por pasos, avisos de
  // demora, costos, filtros y orden imprimible para el laboratorio.
  const conSeguimiento = useNivel("laboratorio").desde("avanzado");
  const [abierto, setAbierto] = useState(false);
  const [editar, setEditar] = useState<TrabajoLaboratorio | null>(null);
  const [probar, setProbar] = useState<TrabajoLaboratorio | null>(null);
  const [repetir, setRepetir] = useState<TrabajoLaboratorio | null>(null);
  const [adjuntar, setAdjuntar] = useState<TrabajoLaboratorio | null>(null);
  const [colocar, setColocar] = useState<TrabajoLaboratorio | null>(null);
  const [filtro, setFiltro] = useState<"" | "activos" | EstadoLaboratorio>("");
  const todos = [...datos.laboratorio].sort((a, b) =>
    `${b.fechaEnvio}${b.id}`.localeCompare(`${a.fechaEnvio}${a.id}`),
  );
  const lista = todos.filter((t) =>
    !filtro
      ? true
      : filtro === "activos"
        ? t.estado === "Enviado" || t.estado === "En proceso"
        : t.estado === filtro,
  );

  const enProceso = datos.laboratorio.filter(
    (t) => t.estado === "Enviado" || t.estado === "En proceso",
  ).length;
  const listos = datos.laboratorio.filter((t) => t.estado === "Listo para retirar").length;
  const demorados = datos.laboratorio.filter((t) => avisoEntrega(t)?.tono === "rojo").length;
  const costoTotal = datos.laboratorio.reduce((acc, t) => acc + (t.costo || 0), 0);

  const cambiarEstado = (t: TrabajoLaboratorio, estado: EstadoLaboratorio) => {
    // TODO backend: PATCH /pacientes/:id/laboratorio/:trabajoId { estado }
    cambiar("laboratorio", (prev) =>
      prev.map((x) =>
        x.id === t.id
          ? {
              ...x,
              estado,
              historial: [
                ...(x.historial ?? []).filter((h) => h.estado !== estado),
                { estado, fecha: hoyISO() },
              ],
            }
          : x,
      ),
    );
    onToast(
      (estado === "Listo para retirar" || estado === "Entregado") && !t.avisadoPaciente
        ? `${t.tipo}: ${estado.toLowerCase()}. Avisale al paciente para coordinar la colocación`
        : `${t.tipo}: ${estado.toLowerCase()}`,
    );
  };
  const directorioLabs = storeLaboratorios.usar().laboratorios;
  const marcar = (t: TrabajoLaboratorio, campo: "avisadoPaciente" | "reclamadoEl") =>
    cambiar("laboratorio", (prev) =>
      prev.map((x) => (x.id === t.id ? { ...x, [campo]: hoyISO() } : x)),
    );
  const avisarPaciente = (t: TrabajoLaboratorio) => {
    const numero = numeroWhatsApp(contexto?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(textoAvisoLaboratorio(t, contexto?.paciente ?? "", contexto?.clinica))}`,
      "_blank",
      "noopener,noreferrer",
    );
    marcar(t, "avisadoPaciente");
    if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
  };
  const reclamar = (t: TrabajoLaboratorio) => {
    const lab = directorioLabs.find(
      (l) => l.nombre.trim().toLowerCase() === t.proveedor.trim().toLowerCase(),
    );
    const numero = numeroWhatsApp(lab?.telefono);
    window.open(
      `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(textoReclamoLaboratorio(t, contexto?.paciente ?? "el paciente", lab?.contacto || lab?.nombre))}`,
      "_blank",
      "noopener,noreferrer",
    );
    marcar(t, "reclamadoEl");
    if (!numero) onToast("El laboratorio no tiene WhatsApp cargado: elegí el contacto en WhatsApp");
  };

  const FILTROS: { id: typeof filtro; label: string }[] = [
    { id: "", label: `Todos (${todos.length})` },
    { id: "activos", label: `En curso (${enProceso})` },
    { id: "Listo para retirar", label: `Listos (${listos})` },
    { id: "Entregado", label: "Entregados" },
  ];

  return (
    <div className="space-y-3">
      <Encabezado
        icon={FlaskConical}
        titulo="Laboratorio"
        descripcion="Trabajos enviados al laboratorio dental: coronas, prótesis, placas y otros elementos."
        etiquetaBoton="Enviar a laboratorio"
        onAgregar={() => setAbierto(true)}
      />

      <div className={`grid grid-cols-2 gap-2.5 ${conSeguimiento ? "@2xl:grid-cols-4" : ""}`}>
        <ResumenCuenta
          etiqueta="En curso"
          valor={String(enProceso)}
          icon={Truck}
          tono="text-primary"
        />
        <ResumenCuenta
          etiqueta="Listos para retirar"
          valor={String(listos)}
          icon={PackageCheck}
          tono="text-emerald-600"
        />
        {conSeguimiento && (
          <>
            <ResumenCuenta
              etiqueta="Demorados"
              valor={String(demorados)}
              icon={Clock3}
              tono={demorados ? "text-destructive" : ""}
            />
            <ResumenCuenta
              etiqueta="Costo total"
              valor={formatearMonto(costoTotal)}
              icon={CircleDollarSign}
            />
          </>
        )}
      </div>

      {conSeguimiento && todos.length > 0 && (
        <div className="card-grad flex flex-wrap gap-1.5 p-2">
          {FILTROS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                filtro === f.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-primary/10 hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {todos.length === 0 ? (
        <EstadoVacio
          icon={FlaskConical}
          titulo="Sin trabajos de laboratorio"
          texto="Cada trabajo pasa por estos estados:"
          chips={ESTADOS_LABORATORIO}
        />
      ) : lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-primary/20 px-3 py-4 text-center text-xs text-muted-foreground">
          No hay trabajos con ese estado.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @4xl:grid-cols-2">
          {lista.map((t) => {
            const aviso = avisoEntrega(t);
            return (
              <li key={t.id} className="card-grad p-4">
                <div className="flex items-start gap-3">
                  <span className={`${CIRCULO_ICONO} size-10 max-sm:hidden`}>
                    <FlaskConical className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Trabajo e importe en la misma fila; debajo, pieza y estados. */}
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-sm font-semibold">{t.tipo}</p>
                      {conSeguimiento && t.costo > 0 && (
                        <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums">
                          {formatearMonto(t.costo)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {t.pieza && (
                        <Badge tono="primary">
                          {/^\d/.test(t.pieza) ? `Pieza ${t.pieza}` : t.pieza}
                        </Badge>
                      )}
                      <Badge tono={TONO_LABORATORIO[t.estado]}>{t.estado}</Badge>
                      {conSeguimiento && aviso && <Badge tono={aviso.tono}>{aviso.texto}</Badge>}
                      {t.colocacion && (
                        <Badge tono="verde">
                          Colocación {formatearFecha(t.colocacion.fecha).slice(0, 5)}{" "}
                          {t.colocacion.hora}
                        </Badge>
                      )}
                      {t.avisadoPaciente && laboratorioLlego(t) && (
                        <Badge tono="verde">
                          Paciente avisado {formatearFecha(t.avisadoPaciente).slice(0, 5)}
                        </Badge>
                      )}
                      {t.novedadLab &&
                        Date.now() - new Date(t.novedadLab.fecha).getTime() < 7 * 86_400_000 && (
                          <Badge tono="primary">
                            Actualizado por el laboratorio{" "}
                            {formatearFecha(t.novedadLab.fecha.slice(0, 10)).slice(0, 5)}
                          </Badge>
                        )}
                      {t.reclamadoEl && !laboratorioLlego(t) && aviso?.tono === "rojo" && (
                        <Badge tono="gris">
                          Reclamado {formatearFecha(t.reclamadoEl).slice(0, 5)}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {t.material && <span>{t.material}</span>}
                      {t.color && <span>Color {t.color}</span>}
                      {t.proveedor && <span>{t.proveedor}</span>}
                      {t.profesional && <span>{t.profesional}</span>}
                      {t.fechaEntregaEstimada && (
                        <span>Entrega: {formatearFecha(t.fechaEntregaEstimada)}</span>
                      )}
                    </p>
                  </div>
                </div>

                {conSeguimiento && <PasosLaboratorio trabajo={t} />}
                {conSeguimiento && <SeguimientoPruebas t={t} />}
                <MiniaturasLaboratorio t={t} onAbrir={() => setAdjuntar(t)} />

                {t.notas && (
                  <p className="mt-2 rounded-lg bg-primary/[0.04] px-2.5 py-1.5 text-xs text-muted-foreground">
                    {t.notas}
                  </p>
                )}
                {t.notaLaboratorio && (
                  <p className="mt-2 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">
                    <span className="font-semibold">Nota del laboratorio:</span> {t.notaLaboratorio}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-border/60 pt-2.5">
                  {t.estado === "Enviado" && (
                    <BotonMini
                      icon={Truck}
                      label="Pasar a en proceso"
                      onClick={() => cambiarEstado(t, "En proceso")}
                    />
                  )}
                  {t.estado === "En proceso" && (
                    <BotonMini
                      icon={PackageCheck}
                      label="Listo para retirar"
                      onClick={() => cambiarEstado(t, "Listo para retirar")}
                    />
                  )}
                  {t.estado === "Listo para retirar" && (
                    <BotonMini
                      icon={Check}
                      label="Marcar entregado"
                      onClick={() => cambiarEstado(t, "Entregado")}
                    />
                  )}
                  {laboratorioLlego(t) && !t.avisadoPaciente && (
                    <BotonMini
                      icon={MessageCircle}
                      label="Avisar al paciente"
                      onClick={() => avisarPaciente(t)}
                    />
                  )}
                  {laboratorioLlego(t) && !t.colocacion && (
                    <BotonMini
                      icon={CalendarDays}
                      label="Agendar colocación"
                      onClick={() => setColocar(t)}
                    />
                  )}
                  {aviso?.tono === "rojo" && (
                    <BotonMini
                      icon={MessageCircle}
                      label="Reclamar al laboratorio"
                      onClick={() => reclamar(t)}
                    />
                  )}
                  {conSeguimiento && laboratorioLlego(t) && (
                    <BotonMini
                      icon={ClipboardCheck}
                      label="Registrar prueba"
                      onClick={() => setProbar(t)}
                    />
                  )}
                  {conSeguimiento && laboratorioLlego(t) && (
                    <BotonMini
                      icon={RotateCcw}
                      label="Volvió al laboratorio"
                      onClick={() => setRepetir(t)}
                    />
                  )}
                  <BotonMini
                    icon={Paperclip}
                    label={t.archivos?.length ? `Archivos (${t.archivos.length})` : "Adjuntar"}
                    onClick={() => setAdjuntar(t)}
                  />
                  {conSeguimiento && (
                    <BotonMini
                      icon={Printer}
                      label="Orden"
                      onClick={() => {
                        if (!imprimirOrdenLaboratorio(t, contexto?.paciente ?? "Paciente"))
                          onToast("Permití las ventanas emergentes para imprimir");
                      }}
                    />
                  )}
                  <BotonMini icon={PencilLine} label="Editar" onClick={() => setEditar(t)} />
                  <BotonBorrar
                    etiqueta="Eliminar trabajo de laboratorio"
                    onClick={() => {
                      // TODO backend: DELETE /pacientes/:id/laboratorio/:trabajoId
                      cambiar("laboratorio", (prev) => prev.filter((x) => x.id !== t.id));
                      onToast("Trabajo de laboratorio eliminado");
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {colocar && (
        <Modal title="Agendar colocación" onClose={() => setColocar(null)}>
          <TurnoForm
            etiqueta="Agendar colocación"
            inicialMotivo={`Colocación de ${colocar.tipo.toLowerCase()}${colocar.pieza ? ` (pieza ${colocar.pieza})` : ""}`}
            inicialProfesional={colocar.profesional ?? ""}
            onCancel={() => setColocar(null)}
            onSubmit={(nuevo) => {
              const error = agendarTurnoPaciente(nuevo, contexto?.paciente ?? "Paciente");
              if (error) {
                onToast(error);
                return;
              }
              cambiar("laboratorio", (prev) =>
                prev.map((x) =>
                  x.id === colocar.id
                    ? {
                        ...x,
                        colocacion: {
                          fecha: nuevo.fecha,
                          hora: nuevo.hora,
                          profesional: nuevo.profesional,
                        },
                      }
                    : x,
                ),
              );
              setColocar(null);
              onToast(
                `Colocación agendada el ${formatearFecha(nuevo.fecha)} a las ${nuevo.hora} (también figura en la Agenda)`,
              );
            }}
          />
        </Modal>
      )}

      {adjuntar && (
        <Modal title="Fotos y archivos del trabajo" onClose={() => setAdjuntar(null)}>
          <ArchivosLaboratorio
            trabajo={adjuntar}
            onToast={onToast}
            onCerrar={() => setAdjuntar(null)}
            onGuardar={(archivos) =>
              cambiar("laboratorio", (prev) =>
                prev.map((x) => (x.id === adjuntar.id ? { ...x, archivos } : x)),
              )
            }
          />
        </Modal>
      )}

      {probar && (
        <Modal title="Registrar prueba en boca" onClose={() => setProbar(null)}>
          <PruebaLaboratorioForm
            trabajo={probar}
            onCancel={() => setProbar(null)}
            onSubmit={(prueba, nuevaEntrega) => {
              const nueva = { ...prueba, id: Date.now() };
              cambiar("laboratorio", (prev) =>
                prev.map((x) => {
                  if (x.id !== probar.id) return x;
                  const conPrueba = { ...x, pruebas: [...(x.pruebas ?? []), nueva] };
                  return prueba.resultado === "Ajustar"
                    ? volverAlLaboratorio(conPrueba, nuevaEntrega, {})
                    : conPrueba;
                }),
              );
              onToast(
                prueba.resultado === "Ajustar"
                  ? `${probar.tipo}: vuelve al laboratorio para ajustar`
                  : `${prueba.etapa}: prueba registrada`,
              );
              setProbar(null);
            }}
          />
        </Modal>
      )}

      {repetir && (
        <Modal title="Volvió al laboratorio" onClose={() => setRepetir(null)}>
          <RepeticionLaboratorioForm
            trabajo={repetir}
            onCancel={() => setRepetir(null)}
            onSubmit={(r) => {
              cambiar("laboratorio", (prev) =>
                prev.map((x) =>
                  x.id === repetir.id
                    ? volverAlLaboratorio(x, r.nuevaEntrega, {
                        repeticiones: [...(x.repeticiones ?? []), { ...r, id: Date.now() }],
                        costo: (x.costo || 0) + r.costoExtra,
                      })
                    : x,
                ),
              );
              onToast(
                `${repetir.tipo}: vuelve al laboratorio (${r.garantia ? "garantía" : "con costo"})`,
              );
              setRepetir(null);
            }}
          />
        </Modal>
      )}

      {(abierto || editar) && (
        <Modal
          title={editar ? "Editar trabajo de laboratorio" : "Enviar a laboratorio"}
          onClose={() => {
            setAbierto(false);
            setEditar(null);
          }}
        >
          <LaboratorioForm
            inicial={editar ?? undefined}
            onCancel={() => {
              setAbierto(false);
              setEditar(null);
            }}
            onSubmit={(datosTrabajo) => {
              if (editar) {
                // TODO backend: PUT /pacientes/:id/laboratorio/:trabajoId
                cambiar("laboratorio", (prev) =>
                  prev.map((x) => (x.id === editar.id ? { ...x, ...datosTrabajo } : x)),
                );
                onToast("Trabajo actualizado");
              } else {
                // TODO backend: POST /pacientes/:id/laboratorio
                cambiar("laboratorio", (prev) => [
                  ...prev,
                  {
                    ...datosTrabajo,
                    id: Date.now(),
                    estado: "Enviado" as const,
                    historial: [
                      { estado: "Enviado" as const, fecha: datosTrabajo.fechaEnvio || hoyISO() },
                    ],
                  },
                ]);
                onToast("Trabajo enviado a laboratorio");
              }
              setAbierto(false);
              setEditar(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
