/* Ubicación: src/components/cloud-esther/ficha-paciente/historia.tsx

   Historia clínica: evoluciones, notas clínicas (con dictado), antecedentes y línea de tiempo.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import {
  ElegirPlantilla,
  fechaDesdeTexto,
} from "@/components/cloud-esther/pacientes/PlantillasEvolucion";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useConIA } from "@/lib/cloud-esther/niveles";
import { storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { normalizarBusqueda } from "@/lib/utils";
import {
  Plus,
  History,
  Stethoscope,
  FileSignature,
  FileText,
  ReceiptText,
  CalendarDays,
  Wallet,
  Check,
  Pill,
  Printer,
  FlaskConical,
  Mic,
  Square,
  Clock3,
  Camera,
  ScanLine,
  ClipboardList,
  CircleDollarSign,
  ShieldAlert,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { audioATexto } from "@/lib/cloud-esther/esther-llm";
import { documentoPDF } from "@/lib/descargas";
import { guardarArchivo } from "@/lib/clinica/subir-imagen";
import {
  Acciones,
  AccionesLegales,
  BTN_PRIMARIO,
  BTN_SECUNDARIO,
  Badge,
  BotonBorrar,
  BotonMini,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  RegistroLegal,
  SelectField,
  SelectId,
  TEXTAREA,
  auditarLegal,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  ALERGIAS_SUGERIDAS,
  ANTECEDENTES_VACIOS,
  type Antecedentes,
  ENFERMEDADES_COMUNES,
  type EstudioPaciente,
  type Evolucion,
  type FotografiaClinica,
  GRUPOS_SANGUINEOS,
  HABITOS_COMUNES,
  type NotaClinica,
  type NotaRapida,
  type NotaVoz,
  type ProteccionLegal,
  type RecetaPaciente,
  type Registros,
  type TratamientoPaciente,
  escapar,
  formatearFecha,
  formatearMonto,
  hoyISO,
  protegido,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Historia clínica ───────────── */

export function EvolucionForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (e: Omit<Evolucion, "id">) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const [profesional, setProfesional] = useState("");
  const [motivo, setMotivo] = useState("");
  const [pieza, setPieza] = useState("");
  const [detalle, setDetalle] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha,
      profesional: profesional.trim(),
      motivo: motivo.trim(),
      pieza: pieza.trim(),
      detalle: detalle.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <ElegirPlantilla
        actual={{ motivo, detalle }}
        onUsar={(p) => {
          setMotivo(p.motivo);
          const texto = [
            p.detalle,
            p.indicaciones ? `Indicaciones: ${p.indicaciones}` : "",
            p.proximoControl ? `Próximo control: ${p.proximoControl}` : "",
          ]
            .filter(Boolean)
            .join("\n\n");
          setDetalle((d) => (d.trim() ? `${d.trim()}\n\n${texto}` : texto));
        }}
      />
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Fecha *">
          <input
            required
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Profesional">
          <input
            list="dl-profesionales"
            value={profesional}
            onChange={(e) => setProfesional(e.target.value)}
            className={INPUT}
            placeholder="Nombre del profesional"
          />
        </Field>
        <Field label="Motivo de consulta *">
          <input
            autoFocus
            required
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className={INPUT}
            placeholder="Ej: Control, dolor, urgencia"
          />
        </Field>
        <Field label="Pieza dental">
          <input
            value={pieza}
            onChange={(e) => setPieza(e.target.value)}
            className={INPUT}
            placeholder="Ej: 26"
          />
        </Field>
      </div>
      <Field label="Evolución / detalle *">
        <textarea
          required
          rows={4}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          className={TEXTAREA}
          placeholder="Qué se hizo, indicaciones, observaciones…"
        />
      </Field>
      <Acciones etiqueta="Guardar evolución" onCancel={onCancel} />
    </form>
  );
}

export function NotaClinicaForm({
  initial,
  tratamientos,
  estudios,
  fotografias,
  recetas,
  onSubmit,
  onCancel,
}: {
  initial?: NotaClinica | undefined;
  tratamientos: TratamientoPaciente[];
  estudios: EstudioPaciente[];
  fotografias: FotografiaClinica[];
  recetas: RecetaPaciente[];
  onSubmit: (nota: Omit<NotaClinica, "id">) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(initial?.fecha ?? hoyISO());
  const [hora, setHora] = useState(initial?.hora ?? new Date().toTimeString().slice(0, 5));
  const [profesional, setProfesional] = useState(initial?.profesional ?? "");
  const [motivoConsulta, setMotivoConsulta] = useState(initial?.motivoConsulta ?? "");
  const [anamnesis, setAnamnesis] = useState(initial?.anamnesis ?? "");
  const [diagnostico, setDiagnostico] = useState(initial?.diagnostico ?? "");
  const [procedimiento, setProcedimiento] = useState(initial?.procedimiento ?? "");
  const [evolucion, setEvolucion] = useState(initial?.evolucion ?? "");
  const [indicaciones, setIndicaciones] = useState(initial?.indicaciones ?? "");
  const [proximoControl, setProximoControl] = useState(initial?.proximoControl ?? "");
  const [observaciones, setObservaciones] = useState(initial?.observaciones ?? "");
  const [piezas, setPiezas] = useState(initial?.piezas ?? "");
  const [tratamientoId, setTratamientoId] = useState<number | null>(initial?.tratamientoId ?? null);
  const [recetaId, setRecetaId] = useState<number | null>(initial?.recetaId ?? null);
  const [odontogramaRef, setOdontogramaRef] = useState(initial?.odontogramaRef ?? "");
  const [odontograma3DRef, setOdontograma3DRef] = useState(initial?.odontograma3DRef ?? "");
  const [fotografiaIds, setFotografiaIds] = useState<number[]>(initial?.fotografiaIds ?? []);
  const [estudioIds, setEstudioIds] = useState<number[]>(initial?.estudioIds ?? []);

  const toggleId = (ids: number[], id: number, setIds: (v: number[]) => void) =>
    setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha,
      hora,
      profesional: profesional.trim(),
      motivoConsulta: motivoConsulta.trim(),
      anamnesis: anamnesis.trim(),
      diagnostico: diagnostico.trim(),
      procedimiento: procedimiento.trim(),
      evolucion: evolucion.trim(),
      indicaciones: indicaciones.trim(),
      proximoControl,
      observaciones: observaciones.trim(),
      piezas: piezas.trim(),
      tratamientoId,
      fotografiaIds,
      estudioIds,
      recetaId,
      odontogramaRef: odontogramaRef.trim(),
      odontograma3DRef: odontograma3DRef.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-3">
      <ElegirPlantilla
        actual={{ motivo: motivoConsulta, detalle: procedimiento, indicaciones }}
        onUsar={(p) => {
          setMotivoConsulta(p.motivo);
          setProcedimiento((d) => (d.trim() ? `${d.trim()}\n\n${p.detalle}` : p.detalle));
          if (p.indicaciones) setIndicaciones(p.indicaciones);
          // «En 6 meses» → la fecha del próximo control
          const f = fechaDesdeTexto(p.proximoControl);
          if (f) setProximoControl(f);
        }}
      />
      <div className="rounded-xl border border-primary/10 bg-primary/[0.035] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary">
          <ClipboardList className="size-4" /> Registro clínico
        </div>
        <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-3">
          <Field label="Fecha *">
            <input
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
          <Field label="Profesional *">
            <input
              required
              list="dl-profesionales"
              value={profesional}
              onChange={(e) => setProfesional(e.target.value)}
              className={INPUT}
              placeholder="Profesional"
            />
          </Field>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Motivo de consulta *">
          <input
            required
            value={motivoConsulta}
            onChange={(e) => setMotivoConsulta(e.target.value)}
            className={INPUT}
            placeholder="Control, dolor, urgencia…"
          />
        </Field>
        <Field label="Dientes / piezas">
          <input
            value={piezas}
            onChange={(e) => setPiezas(e.target.value)}
            className={INPUT}
            placeholder="Ej: 16, 21, 36"
          />
        </Field>
      </div>

      <Field label="Anamnesis">
        <textarea
          rows={2}
          value={anamnesis}
          onChange={(e) => setAnamnesis(e.target.value)}
          className={TEXTAREA}
          placeholder="Antecedentes y relato del paciente…"
        />
      </Field>
      <Field label="Diagnóstico">
        <textarea
          rows={2}
          value={diagnostico}
          onChange={(e) => setDiagnostico(e.target.value)}
          className={TEXTAREA}
          placeholder="Diagnóstico clínico…"
        />
      </Field>
      <Field label="Procedimiento realizado">
        <textarea
          rows={2}
          value={procedimiento}
          onChange={(e) => setProcedimiento(e.target.value)}
          className={TEXTAREA}
          placeholder="Procedimientos realizados durante la consulta…"
        />
      </Field>
      <Field label="Evolución">
        <textarea
          rows={2}
          value={evolucion}
          onChange={(e) => setEvolucion(e.target.value)}
          className={TEXTAREA}
          placeholder="Respuesta y evolución…"
        />
      </Field>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Indicaciones">
          <textarea
            rows={2}
            value={indicaciones}
            onChange={(e) => setIndicaciones(e.target.value)}
            className={TEXTAREA}
            placeholder="Indicaciones al paciente…"
          />
        </Field>
        <Field label="Observaciones">
          <textarea
            rows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className={TEXTAREA}
            placeholder="Observaciones internas…"
          />
        </Field>
      </div>
      <Field label="Próximo control">
        <input
          type="date"
          value={proximoControl}
          onChange={(e) => setProximoControl(e.target.value)}
          className={INPUT}
        />
      </Field>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Tratamiento relacionado">
          <SelectId
            value={tratamientoId}
            onChange={setTratamientoId}
            opciones={tratamientos.map((t) => ({
              id: t.id,
              label: t.pieza ? `${t.nombre} · pieza ${t.pieza}` : t.nombre,
            }))}
            placeholder="Sin vincular"
          />
        </Field>
        <Field label="Receta relacionada">
          <SelectId
            value={recetaId}
            onChange={setRecetaId}
            opciones={recetas.map((r) => ({ id: r.id, label: `${r.numero} · ${r.fecha}` }))}
            placeholder="Sin vincular"
          />
        </Field>
        <Field label="Referencia odontograma">
          <input
            value={odontogramaRef}
            onChange={(e) => setOdontogramaRef(e.target.value)}
            className={INPUT}
            placeholder="Ej: pieza 16 / restauración"
          />
        </Field>
        <Field label="Referencia odontograma 3D">
          <input
            value={odontograma3DRef}
            onChange={(e) => setOdontograma3DRef(e.target.value)}
            className={INPUT}
            placeholder="Ej: FDI 16"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Field label="Fotografías relacionadas">
          <div className="max-h-28 overflow-y-auto rounded-lg border border-border bg-background p-2 text-xs">
            {fotografias.length === 0 ? (
              <span className="text-muted-foreground">Sin fotografías clínicas.</span>
            ) : (
              fotografias.map((f) => (
                <label key={f.id} className="flex cursor-pointer items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={fotografiaIds.includes(f.id)}
                    onChange={() => toggleId(fotografiaIds, f.id, setFotografiaIds)}
                  />
                  <span>
                    {f.tipo} · {formatearFecha(f.fecha)}
                  </span>
                </label>
              ))
            )}
          </div>
        </Field>
        <Field label="Estudios relacionados">
          <div className="max-h-28 overflow-y-auto rounded-lg border border-border bg-background p-2 text-xs">
            {estudios.length === 0 ? (
              <span className="text-muted-foreground">Sin estudios.</span>
            ) : (
              estudios.map((e) => (
                <label key={e.id} className="flex cursor-pointer items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    checked={estudioIds.includes(e.id)}
                    onChange={() => toggleId(estudioIds, e.id, setEstudioIds)}
                  />
                  <span>
                    {e.tipo} · {formatearFecha(e.fecha)}
                  </span>
                </label>
              ))
            )}
          </div>
        </Field>
      </div>
      <Acciones
        etiqueta={initial ? "Guardar cambios" : "Guardar nota clínica"}
        onCancel={onCancel}
      />
    </form>
  );
}

export function NotaVozRecorder({
  profesional,
  onSave,
  onToast,
}: {
  profesional: string;
  onSave: (nota: Omit<NotaVoz, "id">) => void;
  onToast: (msg: string) => void;
}) {
  /* Graba, pasa el audio a texto al instante (servidor de IA) y guarda el audio dentro de la
     ficha (queda aunque se recargue la página). Funciona igual en el demo y en la clínica. */
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const blobRef = useRef<Blob | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const corteRef = useRef<number | null>(null);
  const [grabando, setGrabando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [duracion, setDuracion] = useState(0);
  const [transcribiendo, setTranscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [sinTexto, setSinTexto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const intervaloRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (intervaloRef.current) window.clearInterval(intervaloRef.current);
      if (corteRef.current) window.clearTimeout(corteRef.current);
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const transcribir = async (blob: Blob) => {
    setTranscribiendo(true);
    setSinTexto(false);
    const t = await audioATexto(blob);
    setTranscribiendo(false);
    if (t) setTexto(t);
    else setSinTexto(true);
  };

  const iniciar = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onToast("La grabación de voz no está disponible en este navegador");
      return;
    }
    try {
      setPreparando(true);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        blobRef.current = blob;
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        const seconds = startedAtRef.current
          ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
          : 1;
        setDuracion(seconds);
        stream.getTracks().forEach((track) => track.stop());
        void transcribir(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setDuracion(0);
      setTexto("");
      setSinTexto(false);
      setGrabando(true);
      setPreparando(false);
      intervaloRef.current = window.setInterval(() => {
        if (startedAtRef.current)
          setDuracion(Math.round((Date.now() - startedAtRef.current) / 1000));
      }, 500);
      // Tope de 3 minutos por nota (para que el audio entre en la ficha)
      corteRef.current = window.setTimeout(() => detener(), 180_000);
    } catch {
      setPreparando(false);
      onToast("No se pudo acceder al micrófono. Habilitalo en el navegador y probá de nuevo.");
    }
  };

  const detener = () => {
    if (!recorderRef.current) return;
    recorderRef.current.stop();
    recorderRef.current = null;
    setGrabando(false);
    if (intervaloRef.current) window.clearInterval(intervaloRef.current);
    if (corteRef.current) window.clearTimeout(corteRef.current);
    intervaloRef.current = null;
  };

  const guardar = async () => {
    const blob = blobRef.current;
    if (!blob || !audioUrl) return;
    setGuardando(true);
    // El audio va a Cloudinary (nunca a la base de datos). Si no se puede subir, queda la transcripción.
    let url = "";
    try {
      url = await guardarArchivo(blob, { nombre: "nota-de-voz.webm" });
    } catch {
      url = "";
    }
    setGuardando(false);
    onSave({
      fecha: hoyISO(),
      hora: new Date().toTimeString().slice(0, 5),
      profesional: profesional || "Profesional actual",
      duracionSegundos: duracion,
      audioUrl: url,
      transcripcion: texto.trim(),
      estadoTranscripcion: texto.trim() ? "Transcrita" : "Sin transcripción",
    });
    setAudioUrl("");
    setTexto("");
    setDuracion(0);
    blobRef.current = null;
  };

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.055] via-card to-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Nota de voz clínica</p>
            <p className="text-xs text-muted-foreground">
              Hablá como si se lo contaras a un colega. Esther lo pasa a texto y arma la nota
              clínica.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${grabando ? "animate-pulse bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}
          >
            {grabando ? "● Grabando" : transcribiendo ? "Pasando a texto…" : "Listo"}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!grabando ? (
            <button
              type="button"
              disabled={preparando || transcribiendo}
              onClick={iniciar}
              className={BTN_PRIMARIO}
            >
              <Mic className="size-4" />{" "}
              {preparando
                ? "Preparando micrófono…"
                : audioUrl
                  ? "Grabar de nuevo"
                  : "Iniciar grabación"}
            </button>
          ) : (
            <button
              type="button"
              onClick={detener}
              className={`${BTN_SECUNDARIO} text-destructive hover:border-destructive/40`}
            >
              <Square className="size-3.5" /> Terminar
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-2 text-xs tabular-nums">
            <Clock3 className="size-3.5 text-primary" /> {Math.floor(duracion / 60)}:
            {String(duracion % 60).padStart(2, "0")}
          </span>
        </div>
      </div>
      {audioUrl && (
        <div className="space-y-2 rounded-xl border border-border bg-background p-3">
          <audio controls src={audioUrl} className="w-full" />
          {transcribiendo ? (
            <p className="animate-pulse text-xs text-muted-foreground">
              Esther está pasando tu audio a texto…
            </p>
          ) : (
            <label className="block">
              <span className="text-[11px] font-semibold text-muted-foreground">
                Lo que dictaste (podés corregirlo)
              </span>
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={3}
                placeholder={
                  sinTexto
                    ? "No se pudo pasar a texto: podés escribirlo acá o guardar solo el audio."
                    : ""
                }
                className="mt-1 w-full resize-none rounded-xl border border-primary/15 bg-card px-3 py-2 text-sm outline-none"
              />
            </label>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <BotonMini
              icon={Check}
              label={
                guardando
                  ? "Guardando…"
                  : texto.trim()
                    ? "Guardar y armar nota"
                    : "Guardar nota de voz"
              }
              onClick={() => void guardar()}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function NotaRapidaForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (n: Omit<NotaRapida, "id">) => void;
  onCancel: () => void;
}) {
  const [tipo, setTipo] = useState<NotaRapida["tipo"]>("Observación");
  const [texto, setTexto] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      fecha: hoyISO(),
      hora: new Date().toTimeString().slice(0, 5),
      profesional: "",
      tipo,
      texto: texto.trim(),
    });
  };
  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Tipo">
        <SelectField
          value={tipo}
          onChange={(v) => setTipo(v as NotaRapida["tipo"])}
          options={["Observación", "Indicación", "Seguimiento", "Recordatorio interno"]}
        />
      </Field>
      <Field label="Nota *">
        <textarea
          autoFocus
          required
          rows={5}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={TEXTAREA}
          placeholder="Escribí una nota breve para el equipo…"
        />
      </Field>
      <Acciones etiqueta="Guardar nota rápida" onCancel={onCancel} />
    </form>
  );
}

export function NotasClinicasPanel({ datos, cambiar, onToast }: PropsSeccion) {
  const { usuario: usuarioNotas } = useSesion();
  // Notas de voz (grabación y transcripción): solo en planes con IA (Plus y Enterprise).
  const conIA = useConIA();
  const [abierto, setAbierto] = useState(false);
  const [vozAbierta, setVozAbierta] = useState(false);
  const [rapidaAbierta, setRapidaAbierta] = useState(false);
  const [editarId, setEditarId] = useState<number | null>(null);
  const [filtroFecha, setFiltroFecha] = useState("");
  const [filtroProfesional, setFiltroProfesional] = useState("");

  const notas = [...datos.notasClinicas]
    .filter((n) => !filtroFecha || n.fecha === filtroFecha)
    .filter(
      (n) =>
        !filtroProfesional || n.profesional.toLowerCase().includes(filtroProfesional.toLowerCase()),
    )
    .sort((a, b) => `${b.fecha}${b.hora}${b.id}`.localeCompare(`${a.fecha}${a.hora}${a.id}`));
  const editar = datos.notasClinicas.find((n) => n.id === editarId) ?? null;

  const guardar = (nota: Omit<NotaClinica, "id">) => {
    if (editar) {
      cambiar("notasClinicas", (prev) =>
        prev.map((n) => (n.id === editar.id ? { ...editar, ...nota, id: editar.id } : n)),
      );
      onToast("Nota clínica actualizada");
    } else {
      cambiar("notasClinicas", (prev) => [
        ...prev,
        {
          ...nota,
          id: Date.now(),
          creada: new Date().toISOString(),
          autor: usuarioNotas?.nombre ?? "",
        },
      ]);
      onToast("Nota clínica guardada");
    }
    setAbierto(false);
    setEditarId(null);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
        <div
          className={`rounded-2xl border border-primary/10 bg-card p-3 shadow-sm ${conIA ? "lg:col-span-2" : "lg:col-span-3"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">Notas clínicas</p>
              <p className="text-xs text-muted-foreground">
                Registro clínico completo, editable y vinculado al resto de la ficha.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {conIA && (
                <BotonMini icon={Mic} label="Nota de voz" onClick={() => setVozAbierta(true)} />
              )}
              <BotonMini
                icon={Plus}
                label="Nota clínica"
                onClick={() => {
                  setEditarId(null);
                  setAbierto(true);
                }}
              />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Field label="Filtrar por fecha">
              <input
                type="date"
                value={filtroFecha}
                onChange={(e) => setFiltroFecha(e.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Filtrar por profesional">
              <input
                value={filtroProfesional}
                onChange={(e) => setFiltroProfesional(e.target.value)}
                className={INPUT}
                placeholder="Buscar profesional"
              />
            </Field>
          </div>
        </div>
        {conIA && (
          <div className="rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.06] to-card p-3 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
              Notas de voz
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <Badge tono="primary">Grabar</Badge>
              <span>→</span>
              <Badge tono="primary">Escuchar</Badge>
              <span>→</span>
              <Badge tono="verde">Guardar en la ficha</Badge>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Grabá una nota de voz y queda guardada en la ficha para escucharla cuando quieras.
            </p>
          </div>
        )}
      </div>

      {notas.length === 0 ? (
        <EstadoVacio
          icon={ClipboardList}
          titulo="Sin notas clínicas"
          texto="Registrá la primera consulta clínica o ajustá los filtros."
        />
      ) : (
        <ul className="space-y-2.5">
          {notas.map((n) => (
            <li key={n.id} className={ITEM}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${n.anulada ? "text-muted-foreground line-through" : ""}`}
                    >
                      {n.motivoConsulta}
                    </p>
                    {n.piezas && <Badge tono="primary">Pieza {n.piezas}</Badge>}
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {formatearFecha(n.fecha)} · {n.hora}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {n.profesional || "Profesional"}
                  </p>
                </div>
                <div className="flex items-start gap-1">
                  {/* Pasadas 24 h ya no se edita: se corrige o se anula (protección legal) */}
                  {!protegido(n) && (
                    <BotonMini
                      icon={PencilLine}
                      label="Editar"
                      onClick={() => {
                        setEditarId(n.id);
                        setAbierto(true);
                      }}
                    />
                  )}
                  <AccionesLegales
                    r={n}
                    etiqueta="Eliminar nota clínica"
                    onBorrar={() => {
                      cambiar("notasClinicas", (prev) => prev.filter((x) => x.id !== n.id));
                      onToast("Nota clínica eliminada");
                    }}
                    onCorregir={(c) => {
                      cambiar("notasClinicas", (prev) =>
                        prev.map((x) =>
                          x.id === n.id
                            ? { ...x, correcciones: [...(x.correcciones ?? []), c] }
                            : x,
                        ),
                      );
                      auditarLegal(
                        cambiar,
                        c.autor,
                        `Corrigió la nota clínica del ${formatearFecha(n.fecha)} (${n.motivoConsulta})`,
                      );
                      onToast("Corrección agregada");
                    }}
                    onAnular={(a) => {
                      cambiar("notasClinicas", (prev) =>
                        prev.map((x) => (x.id === n.id ? { ...x, anulada: a } : x)),
                      );
                      auditarLegal(
                        cambiar,
                        a.autor,
                        `Anuló la nota clínica del ${formatearFecha(n.fecha)} (${n.motivoConsulta}): ${a.motivo}`,
                      );
                      onToast("Nota anulada (queda registrada)");
                    }}
                  />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ["Anamnesis", n.anamnesis],
                  ["Diagnóstico", n.diagnostico],
                  ["Procedimiento", n.procedimiento],
                  ["Evolución", n.evolucion],
                  ["Indicaciones", n.indicaciones],
                  ["Observaciones", n.observaciones],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-lg border border-border bg-background/70 p-2"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {label}
                      </p>
                      <p
                        className={`mt-0.5 whitespace-pre-line text-xs ${n.anulada ? "line-through opacity-70" : ""}`}
                      >
                        {value}
                      </p>
                    </div>
                  ))}
              </div>
              <RegistroLegal r={n} />
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                {n.tratamientoId && <Badge tono="primary">Tratamiento vinculado</Badge>}
                {n.estudioIds.length > 0 && (
                  <Badge tono="gris">{n.estudioIds.length} estudio(s)</Badge>
                )}
                {n.fotografiaIds.length > 0 && (
                  <Badge tono="gris">{n.fotografiaIds.length} foto(s)</Badge>
                )}
                {n.recetaId && <Badge tono="gris">Receta vinculada</Badge>}
                {n.proximoControl && (
                  <Badge tono="ambar">Control {formatearFecha(n.proximoControl)}</Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {conIA && datos.notasVoz.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Notas de voz guardadas</p>
          {datos.notasVoz.map((v) => (
            <div key={v.id} className={ITEM}>
              <div className="flex flex-wrap items-center gap-2">
                <Mic className="size-4 text-primary" />
                <span className="text-sm font-semibold">
                  {formatearFecha(v.fecha)} · {v.hora}
                </span>
                <Badge tono="gris">{v.estadoTranscripcion}</Badge>
                {v.piezas && <Badge tono="primary">Pieza {v.piezas}</Badge>}
                <span className="text-[11px] text-muted-foreground">
                  {v.profesional} · {v.duracionSegundos}s
                </span>
              </div>
              <audio className="mt-2 w-full" controls src={v.audioUrl} />
            </div>
          ))}
        </div>
      )}

      <div className="card-grad p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Notas rápidas</p>
            <p className="text-xs text-muted-foreground">
              Observaciones, indicaciones y recordatorios internos.
            </p>
          </div>
          <BotonMini icon={Plus} label="Nueva" onClick={() => setRapidaAbierta(true)} />
        </div>
        {datos.notasRapidas.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">Sin notas rápidas.</p>
        ) : (
          <div className="mt-2 grid grid-cols-1 gap-2 @2xl:grid-cols-2">
            {datos.notasRapidas.map((n) => (
              <div key={n.id} className="rounded-xl border border-border bg-background p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tono="primary">{n.tipo}</Badge>
                  <span className="shrink-0 whitespace-nowrap text-[10px] text-muted-foreground">
                    {formatearFecha(n.fecha)} · {n.hora}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-xs">{n.texto}</p>
                <div className="mt-1 flex justify-end">
                  <BotonBorrar
                    compacto
                    etiqueta="Eliminar nota rápida"
                    onClick={() => {
                      if (!window.confirm("¿Eliminar esta nota rápida?")) return;
                      cambiar("notasRapidas", (prev) => prev.filter((x) => x.id !== n.id));
                      onToast("Nota rápida eliminada");
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {abierto && (
        <Modal
          title={editar ? "Consultar / editar nota clínica" : "Nueva nota clínica"}
          onClose={() => {
            setAbierto(false);
            setEditarId(null);
          }}
          ancho="max-w-3xl"
        >
          <NotaClinicaForm
            initial={editar ?? undefined}
            tratamientos={datos.tratamientos}
            estudios={datos.estudios}
            fotografias={datos.fotografias}
            recetas={datos.recetas}
            onCancel={() => {
              setAbierto(false);
              setEditarId(null);
            }}
            onSubmit={guardar}
          />
        </Modal>
      )}
      {vozAbierta && (
        <Modal title="Nota de voz" onClose={() => setVozAbierta(false)}>
          {/* Solo se abre desde el botón, que existe únicamente en planes con IA. */}
          <NotaVozRecorder
            profesional={datos.profesionales[0]?.nombre ?? ""}
            onToast={onToast}
            onSave={(nota) => {
              cambiar("notasVoz", (prev) => [...prev, { ...nota, id: Date.now() }]);
              setVozAbierta(false);
              onToast("Nota de voz guardada");
            }}
          />
        </Modal>
      )}
      {rapidaAbierta && (
        <Modal title="Nueva nota rápida" onClose={() => setRapidaAbierta(false)}>
          <NotaRapidaForm
            onCancel={() => setRapidaAbierta(false)}
            onSubmit={(nota) => {
              cambiar("notasRapidas", (prev) => [
                ...prev,
                { ...nota, id: Date.now(), profesional: datos.profesionales[0]?.nombre ?? "" },
              ]);
              setRapidaAbierta(false);
              onToast("Nota rápida guardada");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

/* ───────────── Antecedentes y alertas médicas ───────────── */

export function ChipsSeleccion({
  opciones,
  seleccion,
  onCambiar,
  tono,
}: {
  opciones: string[];
  seleccion: string[];
  onCambiar: (v: string[]) => void;
  tono: "rojo" | "ambar" | "primary";
}) {
  const activo =
    tono === "rojo"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : tono === "ambar"
        ? "border-amber-400/50 bg-amber-50 text-amber-800"
        : "border-primary/40 bg-primary/10 text-primary";
  return (
    <div className="flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const on = seleccion.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onCambiar(on ? seleccion.filter((x) => x !== o) : [...seleccion, o])}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              on
                ? activo
                : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {on && <Check className="size-3" />}
            {o}
          </button>
        );
      })}
    </div>
  );
}

export function AntecedentesForm({
  inicial,
  onSubmit,
  onCancel,
}: {
  inicial: Antecedentes;
  onSubmit: (a: Antecedentes) => void;
  onCancel: () => void;
}) {
  const [alergias, setAlergias] = useState<string[]>(inicial.alergias);
  const [otraAlergia, setOtraAlergia] = useState("");
  const [enfermedades, setEnfermedades] = useState<string[]>(inicial.enfermedades);
  const [habitos, setHabitos] = useState<string[]>(inicial.habitos);
  const [medicacion, setMedicacion] = useState(inicial.medicacion);
  const [grupoSanguineo, setGrupoSanguineo] = useState(inicial.grupoSanguineo);
  const [observaciones, setObservaciones] = useState(inicial.observaciones);
  const opcionesAlergia = Array.from(new Set([...ALERGIAS_SUGERIDAS, ...alergias]));

  const agregarAlergia = () => {
    const a = otraAlergia.trim();
    if (a && !alergias.includes(a)) setAlergias([...alergias, a]);
    setOtraAlergia("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          alergias,
          enfermedades,
          habitos,
          medicacion: medicacion.trim(),
          grupoSanguineo,
          observaciones: observaciones.trim(),
          actualizado: hoyISO(),
        });
      }}
      className="space-y-3"
    >
      <Field label="Alergias">
        <ChipsSeleccion
          opciones={opcionesAlergia}
          seleccion={alergias}
          onCambiar={setAlergias}
          tono="rojo"
        />
        <div className="mt-2 flex gap-2">
          <input
            value={otraAlergia}
            onChange={(e) => setOtraAlergia(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarAlergia();
              }
            }}
            className={INPUT}
            placeholder="Otra alergia (ej: Ibuprofeno)"
          />
          <button
            type="button"
            onClick={agregarAlergia}
            className="btn-ce-outline shrink-0"
            disabled={!otraAlergia.trim()}
          >
            <Plus />
            Agregar
          </button>
        </div>
      </Field>
      <Field label="Enfermedades y condiciones">
        <ChipsSeleccion
          opciones={ENFERMEDADES_COMUNES}
          seleccion={enfermedades}
          onCambiar={setEnfermedades}
          tono="ambar"
        />
      </Field>
      <Field label="Hábitos">
        <ChipsSeleccion
          opciones={HABITOS_COMUNES}
          seleccion={habitos}
          onCambiar={setHabitos}
          tono="primary"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-[1fr_160px]">
        <Field label="Medicación habitual">
          <input
            value={medicacion}
            onChange={(e) => setMedicacion(e.target.value)}
            className={INPUT}
            placeholder="Ej: Losartán 50 mg por la mañana"
          />
        </Field>
        <Field label="Grupo sanguíneo">
          <SelectField
            value={grupoSanguineo}
            onChange={setGrupoSanguineo}
            options={GRUPOS_SANGUINEOS}
            placeholder="Sin dato"
          />
        </Field>
      </div>
      <Field label="Observaciones">
        <textarea
          rows={2}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          className={TEXTAREA}
          placeholder="Cirugías previas, reacciones a tratamientos anteriores, etc."
        />
      </Field>
      <Acciones etiqueta="Guardar antecedentes" onCancel={onCancel} />
    </form>
  );
}

export function AntecedentesCard({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const a = datos.antecedentes ?? ANTECEDENTES_VACIOS;
  const sinDatos =
    !a.alergias.length &&
    !a.enfermedades.length &&
    !a.habitos.length &&
    !a.medicacion &&
    !a.grupoSanguineo &&
    !a.observaciones;

  return (
    <div className="card-grad p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Antecedentes y alertas médicas</p>
            <p className="text-xs text-muted-foreground">
              {a.actualizado
                ? `Actualizado el ${formatearFecha(a.actualizado)}`
                : "Revisalos antes de indicar medicación o anestesia."}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setAbierto(true)} className="btn-ce-outline">
          <PencilLine />
          {sinDatos ? "Completar" : "Editar"}
        </button>
      </div>

      {sinDatos ? (
        <p className="mt-3 rounded-xl border border-dashed border-primary/20 px-3 py-2.5 text-xs text-muted-foreground">
          Todavía no se cargaron alergias, enfermedades ni medicación de este paciente.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="space-y-2.5">
            <DatoAntecedente titulo="Alergias">
              {a.alergias.length ? (
                a.alergias.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Sin alergias conocidas</span>
              )}
            </DatoAntecedente>
            <DatoAntecedente titulo="Enfermedades y condiciones">
              {a.enfermedades.length ? (
                a.enfermedades.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Ninguna registrada</span>
              )}
            </DatoAntecedente>
            <DatoAntecedente titulo="Hábitos">
              {a.habitos.length ? (
                a.habitos.map((x) => (
                  <span
                    key={x}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  >
                    {x}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">Sin datos</span>
              )}
            </DatoAntecedente>
          </div>
          <div className="space-y-2.5">
            <DatoAntecedente titulo="Medicación habitual">
              <span className="text-sm">{a.medicacion || "—"}</span>
            </DatoAntecedente>
            <DatoAntecedente titulo="Grupo sanguíneo">
              <span className="text-sm font-semibold">{a.grupoSanguineo || "—"}</span>
            </DatoAntecedente>
            <DatoAntecedente titulo="Observaciones">
              <span className="text-sm text-muted-foreground">{a.observaciones || "—"}</span>
            </DatoAntecedente>
          </div>
        </div>
      )}

      {abierto && (
        <Modal title="Antecedentes y alertas médicas" onClose={() => setAbierto(false)}>
          <AntecedentesForm
            inicial={a}
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: PUT /pacientes/:id/antecedentes
              cambiar("antecedentes", () => nuevo);
              setAbierto(false);
              onToast("Antecedentes actualizados");
            }}
          />
        </Modal>
      )}
    </div>
  );
}

export function DatoAntecedente({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {titulo}
      </p>
      <div className="mt-1 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export type FirmanteDoc = {
  nombre: string;
  matricula?: string | undefined;
  firmaUrl?: string | undefined;
  selloUrl?: string | undefined;
};

/* Historia clínica completa lista para imprimir o guardar como PDF. */
export function imprimirHistoria(datos: Registros, paciente: string, firmante?: FirmanteDoc) {
  const a = datos.antecedentes ?? ANTECEDENTES_VACIOS;
  const lista = (xs: string[]) => (xs.length ? xs.map(escapar).join(", ") : "—");
  // Correcciones y anulaciones también salen en la historia impresa
  const legalHtml = (r: ProteccionLegal) =>
    `${r.anulada ? `<p class="alerta">ANULADA el ${escapar(formatearFecha(r.anulada.fecha.slice(0, 10)))} por ${escapar(r.anulada.autor)}: ${escapar(r.anulada.motivo)}</p>` : ""}${(
      r.correcciones ?? []
    )
      .map(
        (c) =>
          `<p class="meta"><b>Corrección</b> del ${escapar(formatearFecha(c.fecha.slice(0, 10)))} · ${escapar(c.autor)}: ${escapar(c.texto)}</p>`,
      )
      .join("")}`;
  const notas = [...datos.notasClinicas]
    .sort((x, y) => `${y.fecha}${y.hora}`.localeCompare(`${x.fecha}${x.hora}`))
    .map(
      (
        n,
      ) => `<div class="item"><h3>${escapar(formatearFecha(n.fecha))} ${escapar(n.hora)} · ${escapar(n.motivoConsulta)}</h3>
      <p class="meta">${escapar(n.profesional)}${n.piezas ? ` · Pieza(s) ${escapar(n.piezas)}` : ""}</p>
      ${[
        ["Anamnesis", n.anamnesis],
        ["Diagnóstico", n.diagnostico],
        ["Procedimiento", n.procedimiento],
        ["Evolución", n.evolucion],
        ["Indicaciones", n.indicaciones],
        ["Observaciones", n.observaciones],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `<p><b>${k}:</b> ${escapar(v ?? "")}</p>`)
        .join("")}${legalHtml(n)}</div>`,
    )
    .join("");
  const evoluciones = [...datos.historia]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .map(
      (
        e,
      ) => `<div class="item"><h3>${escapar(formatearFecha(e.fecha))} · ${escapar(e.motivo)}${e.pieza ? ` · Pieza ${escapar(e.pieza)}` : ""}</h3>
      <p>${escapar(e.detalle)}</p><p class="meta">${escapar(e.profesional)}</p>${legalHtml(e)}</div>`,
    )
    .join("");
  const firma =
    firmante && (firmante.firmaUrl || firmante.selloUrl || firmante.matricula)
      ? `<h2>Firma del profesional</h2>
      <div class="firma">
        ${firmante.firmaUrl ? `<div class="fbox"><img src="${firmante.firmaUrl}" alt="Firma"/><div class="flabel">Firma</div></div>` : ""}
        ${firmante.selloUrl ? `<div class="fbox"><img src="${firmante.selloUrl}" alt="Sello" class="sello"/></div>` : ""}
        <div class="fdatos"><p><b>${escapar(firmante.nombre)}</b></p>
          ${firmante.matricula ? `<p class="meta">Matrícula: ${escapar(firmante.matricula)}</p>` : ""}
          <p class="meta">Emitido el ${escapar(formatearFecha(hoyISO()))}</p></div>
      </div>
      <p class="meta" style="font-size:9.5px;margin-top:6px">Documento firmado con imagen de firma y sello. No constituye una firma digital certificada.</p>`
      : "";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Historia clínica · ${escapar(paciente)}</title>
  <style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;color:#1f1535;font-size:12px}h1{font-size:20px;margin:0}
  h2{font-size:14px;color:#6d28d9;border-bottom:1px solid #e9e3fb;padding-bottom:4px;margin-top:22px}h3{font-size:12.5px;margin:0 0 2px}
  .item{border:1px solid #eee8fb;border-radius:10px;padding:8px 10px;margin:8px 0}.meta{color:#6b6480;font-size:11px;margin:2px 0}
  .alerta{color:#b91c1c;font-weight:700}p{margin:3px 0}
  .firma{display:flex;gap:28px;align-items:flex-end;flex-wrap:wrap;margin-top:6px}.fbox{text-align:center}
  .firma img{max-height:60px;max-width:180px;object-fit:contain}.firma img.sello{max-height:72px;max-width:140px}
  .flabel{border-top:1px solid #1f1535;margin-top:3px;padding-top:2px;font-size:10px;color:#6b6480}.fdatos p{margin:1px 0}</style></head><body>
  <h1>Historia clínica</h1><p class="meta">${escapar(paciente)} · Impresa el ${escapar(formatearFecha(hoyISO()))}</p>
  <h2>Antecedentes y alertas médicas</h2>
  <p><b>Alergias:</b> <span class="${a.alergias.length ? "alerta" : ""}">${lista(a.alergias)}</span></p>
  <p><b>Enfermedades:</b> ${lista(a.enfermedades)}</p><p><b>Hábitos:</b> ${lista(a.habitos)}</p>
  <p><b>Medicación habitual:</b> ${escapar(a.medicacion || "—")}</p><p><b>Grupo sanguíneo:</b> ${escapar(a.grupoSanguineo || "—")}</p>
  <p><b>Observaciones:</b> ${escapar(a.observaciones || "—")}</p>
  <h2>Notas clínicas</h2>${notas || "<p class='meta'>Sin notas clínicas.</p>"}
  <h2>Evoluciones</h2>${evoluciones || "<p class='meta'>Sin evoluciones.</p>"}
  ${firma}
  <script>window.onload=()=>{window.print()}</script></body></html>`;
  const w = documentoPDF(`historia-clinica-${paciente}`);
  w.document.write(html);
  w.document.close();
  return true;
}

/* ───────────── Línea de tiempo del paciente ─────────────
   Todo lo que pasó con el paciente en una sola cronología: turnos, evoluciones, notas clínicas,
   tratamientos, recetas, estudios, presupuestos, pagos, documentos, laboratorio y fotos. */
export type EventoLinea = {
  id: string;
  fecha: string;
  tipo:
    | "Turnos"
    | "Clínico"
    | "Tratamientos"
    | "Recetas"
    | "Estudios"
    | "Presupuestos"
    | "Pagos"
    | "Documentos";
  icon: LucideIcon;
  tono: string;
  titulo: string;
  detalle?: string;
};
export const TIPOS_LINEA: EventoLinea["tipo"][] = [
  "Turnos",
  "Clínico",
  "Tratamientos",
  "Recetas",
  "Estudios",
  "Presupuestos",
  "Pagos",
  "Documentos",
];
export const MESES_LINEA = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export function LineaDeTiempo({ datos, paciente }: { datos: Registros; paciente: string }) {
  const { turnos } = storeAgenda.usar();
  const [filtro, setFiltro] = useState<EventoLinea["tipo"] | "">("");
  const [verMas, setVerMas] = useState(40);
  const hoy = hoyISO();
  const nombre = normalizarBusqueda(paciente);
  const eventos: EventoLinea[] = [];
  const corto = (t: string, n = 140) => (t && t.length > n ? `${t.slice(0, n).trim()}…` : t);

  for (const t of turnos.filter((x) => normalizarBusqueda(x.paciente) === nombre))
    eventos.push({
      id: `t${t.id}`,
      fecha: t.fecha,
      tipo: "Turnos",
      icon: CalendarDays,
      tono:
        t.estado === "Cancelada" || t.estado === "Ausente"
          ? "from-slate-400 to-slate-500"
          : t.fecha > hoy
            ? "from-sky-500 to-indigo-500"
            : "from-primary to-fuchsia-500",
      titulo: `${t.fecha > hoy ? "Turno agendado" : "Turno"} · ${t.tratamiento}`,
      detalle: `${t.hora} · ${t.odontologo} · ${t.estado}`,
    });
  for (const e of datos.historia)
    eventos.push({
      id: `e${e.id}`,
      fecha: e.fecha,
      tipo: "Clínico",
      icon: History,
      tono: "from-violet-500 to-purple-600",
      titulo: `Evolución · ${e.motivo}${e.pieza ? ` (pieza ${e.pieza})` : ""}`,
      detalle: corto(e.detalle),
    });
  for (const n of datos.notasClinicas)
    eventos.push({
      id: `n${n.id}`,
      fecha: n.fecha,
      tipo: "Clínico",
      icon: ClipboardList,
      tono: "from-violet-500 to-purple-600",
      titulo: `Nota clínica · ${n.motivoConsulta || "Consulta"}`,
      detalle: corto([n.diagnostico, n.procedimiento].filter(Boolean).join(" · ")),
    });
  for (const t of datos.tratamientos)
    eventos.push({
      id: `tr${t.id}`,
      fecha: t.inicio,
      tipo: "Tratamientos",
      icon: Stethoscope,
      tono: "from-emerald-500 to-teal-600",
      titulo: `Tratamiento · ${t.nombre}${t.pieza ? ` (pieza ${t.pieza})` : ""}`,
      detalle: `${t.estado}${t.profesional ? ` · ${t.profesional}` : ""}`,
    });
  for (const r of datos.recetas)
    eventos.push({
      id: `r${r.id}`,
      fecha: r.fecha,
      tipo: "Recetas",
      icon: Pill,
      tono: "from-pink-500 to-rose-500",
      titulo: `Receta ${r.numero}`,
      detalle: corto(r.medicamentos.map((m) => m.nombre).join(", ")),
    });
  for (const e of datos.estudios)
    eventos.push({
      id: `s${e.id}`,
      fecha: e.fecha,
      tipo: "Estudios",
      icon: ScanLine,
      tono: "from-cyan-500 to-sky-600",
      titulo: `Estudio · ${e.tipo}${e.zona ? ` (${e.zona})` : ""}`,
      detalle: corto(e.diagnostico),
    });
  for (const p of datos.presupuestos) {
    const total = p.lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
    eventos.push({
      id: `p${p.id}`,
      fecha: p.fecha,
      tipo: "Presupuestos",
      icon: ReceiptText,
      tono: "from-amber-500 to-orange-500",
      titulo: `Presupuesto ${p.numero} · ${formatearMonto(total)}`,
      detalle: p.estado,
    });
  }
  for (const m of datos.cuenta)
    eventos.push({
      id: `c${m.id}`,
      fecha: m.fecha,
      tipo: "Pagos",
      icon: m.tipo === "Pago" ? CircleDollarSign : Wallet,
      tono: m.tipo === "Pago" ? "from-emerald-500 to-green-600" : "from-slate-500 to-slate-600",
      titulo: `${m.tipo} · ${formatearMonto(m.monto)}`,
      detalle: [m.concepto, m.medio].filter(Boolean).join(" · "),
    });
  for (const d of datos.documentos)
    eventos.push({
      id: `d${d.id}`,
      fecha: d.fecha,
      tipo: "Documentos",
      icon: d.firma ? FileSignature : FileText,
      tono: "from-indigo-500 to-violet-500",
      titulo: `${d.firma ? "Consentimiento firmado" : "Documento"} · ${d.titulo}`,
      detalle: d.categoria,
    });
  for (const l of datos.laboratorio)
    eventos.push({
      id: `l${l.id}`,
      fecha: l.fechaEnvio,
      tipo: "Tratamientos",
      icon: FlaskConical,
      tono: "from-sky-500 to-indigo-500",
      titulo: `Laboratorio · ${l.tipo}${l.pieza ? ` (pieza ${l.pieza})` : ""}`,
      detalle: `${l.estado}${l.proveedor ? ` · ${l.proveedor}` : ""}`,
    });
  for (const f of datos.fotografias)
    eventos.push({
      id: `f${f.id}`,
      fecha: f.fecha,
      tipo: "Estudios",
      icon: Camera,
      tono: "from-cyan-500 to-sky-600",
      titulo: `Fotografía · ${f.tipo}`,
      detalle: corto(f.observacion),
    });

  const lista = eventos
    .filter((e) => e.fecha && (!filtro || e.tipo === filtro))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
  const visibles = lista.slice(0, verMas);
  const conteo = (t: EventoLinea["tipo"]) => eventos.filter((e) => e.tipo === t && e.fecha).length;
  let mesAnterior = "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setFiltro("")}
          className={`h-8 rounded-full border px-3 text-xs font-semibold transition ${!filtro ? "border-primary bg-primary text-primary-foreground" : "border-primary/15 bg-white text-muted-foreground hover:text-primary dark:bg-card"}`}
        >
          Todo ({eventos.filter((e) => e.fecha).length})
        </button>
        {TIPOS_LINEA.filter((t) => conteo(t) > 0).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFiltro(t)}
            className={`h-8 rounded-full border px-3 text-xs font-semibold transition ${filtro === t ? "border-primary bg-primary text-primary-foreground" : "border-primary/15 bg-white text-muted-foreground hover:text-primary dark:bg-card"}`}
          >
            {t} ({conteo(t)})
          </button>
        ))}
      </div>
      {visibles.length === 0 ? (
        <EstadoVacio
          icon={History}
          titulo="Todavía no hay movimientos"
          texto="Acá vas a ver todo lo que pase con el paciente, en orden de fecha."
        />
      ) : (
        <ol className="relative space-y-2 border-l-2 border-primary/15 pl-4 sm:pl-5">
          {visibles.map((e) => {
            const [y = "", m = "1"] = e.fecha.split("-");
            const mes = `${MESES_LINEA[Number(m) - 1] ?? ""} ${y}`;
            const cabecera = mes !== mesAnterior;
            mesAnterior = mes;
            const Icon = e.icon;
            return (
              <li key={e.id}>
                {cabecera && (
                  <p className="-ml-4 mb-2 mt-3 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold capitalize text-primary first:mt-0 sm:-ml-5">
                    {mes}
                  </p>
                )}
                <div className="relative flex items-start gap-3 rounded-2xl border border-primary/10 bg-white/90 p-3 shadow-sm dark:bg-card">
                  <span
                    className={`absolute -left-[27px] top-4 size-2.5 rounded-full bg-gradient-to-br ring-4 ring-white dark:ring-card sm:-left-[31px] ${e.tono}`}
                  />
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm ${e.tono}`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      {formatearFecha(e.fecha)}
                      {e.fecha > hoy && (
                        <span className="ml-1.5 rounded-full bg-sky-500/10 px-1.5 py-0.5 text-sky-700 dark:text-sky-300">
                          próximo
                        </span>
                      )}
                    </p>
                    <p className="text-sm font-semibold leading-snug">{e.titulo}</p>
                    {e.detalle && (
                      <p className="mt-0.5 text-xs text-muted-foreground">{e.detalle}</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {lista.length > visibles.length && (
        <button
          type="button"
          onClick={() => setVerMas((v) => v + 40)}
          className={`${BTN_SECUNDARIO} w-full justify-center`}
        >
          Ver más ({lista.length - visibles.length})
        </button>
      )}
    </div>
  );
}

export function HistoriaSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState<"historia" | "linea">("historia");
  // El profesional logueado firma el documento con su firma/sello/matrícula.
  const { usuario } = useSesion();
  const { miembros } = useEquipo();
  const yo = miembros.find(
    (m) => (m.email ?? "").toLowerCase() === (usuario?.email ?? "").toLowerCase(),
  );
  const firmante: FirmanteDoc | undefined = yo
    ? {
        nombre: `${yo.firstName} ${yo.lastName}`.trim(),
        matricula: yo.licenseNumber,
        firmaUrl: yo.firmaUrl,
        selloUrl: yo.selloUrl,
      }
    : undefined;
  const lista = [...datos.historia].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold">Historia clínica</h4>
          <p className="text-sm text-muted-foreground">
            Antecedentes, notas clínicas y evolución de cada consulta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!imprimirHistoria(datos, contexto?.paciente ?? "Paciente", firmante))
                onToast("Permití las ventanas emergentes para imprimir");
            }}
            className={BTN_SECUNDARIO}
          >
            <Printer />
            Imprimir historia
          </button>
          <button type="button" onClick={() => setAbierto(true)} className={BTN_PRIMARIO}>
            <Plus />
            Agregar evolución
          </button>
        </div>
      </div>
      {/* Historia (antecedentes, notas y evoluciones) o la línea de tiempo con todo */}
      <div className="inline-flex rounded-full border border-primary/15 bg-card p-1 shadow-sm">
        {(
          [
            ["historia", "Historia clínica"],
            ["linea", "Línea de tiempo"],
          ] as const
        ).map(([id, l]) => (
          <button
            key={id}
            type="button"
            onClick={() => setVista(id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${vista === id ? "bg-gradient-to-r from-primary to-fuchsia-500 text-white shadow-sm" : "text-muted-foreground hover:text-primary"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {vista === "linea" ? (
        <LineaDeTiempo datos={datos} paciente={contexto?.paciente ?? ""} />
      ) : (
        <>
          <AntecedentesCard datos={datos} cambiar={cambiar} onToast={onToast} />
          <NotasClinicasPanel
            datos={datos}
            cambiar={cambiar}
            onToast={onToast}
            contexto={undefined}
          />
          <div className="border-t border-border pt-3">
            <div className="mb-2">
              <p className="text-sm font-semibold">Evoluciones históricas</p>
              <p className="text-xs text-muted-foreground">
                Evoluciones rápidas registradas en consultas anteriores.
              </p>
            </div>
            {lista.length === 0 ? (
              <EstadoVacio
                icon={History}
                titulo="Sin evoluciones"
                texto="Agregá la primera evolución del paciente."
              />
            ) : (
              <ul className="space-y-2.5">
                {lista.map((e) => (
                  <li key={e.id} className={`${ITEM} flex flex-wrap items-start gap-3`}>
                    <div className="hidden w-20 shrink-0 sm:block">
                      <p className="text-sm font-bold">{formatearFecha(e.fecha)}</p>
                    </div>
                    <div className="min-w-0 flex-1 basis-[13rem]">
                      {/* En el celular la fecha va arriba, en la misma línea del registro. */}
                      <p className="whitespace-nowrap text-xs font-bold text-primary sm:hidden">
                        {formatearFecha(e.fecha)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold ${e.anulada ? "text-muted-foreground line-through" : ""}`}
                        >
                          {e.motivo}
                        </p>
                        {e.pieza && <Badge tono="primary">Pieza {e.pieza}</Badge>}
                      </div>
                      <p
                        className={`mt-0.5 whitespace-pre-line text-sm text-muted-foreground ${e.anulada ? "line-through opacity-70" : ""}`}
                      >
                        {e.detalle}
                      </p>
                      {e.profesional && (
                        <p className="mt-1 text-[11px] text-muted-foreground">{e.profesional}</p>
                      )}
                      <RegistroLegal r={e} />
                    </div>
                    <AccionesLegales
                      r={e}
                      etiqueta="Eliminar evolución"
                      onBorrar={() => {
                        cambiar("historia", (prev) => prev.filter((x) => x.id !== e.id));
                        onToast("Evolución eliminada");
                      }}
                      onCorregir={(c) => {
                        cambiar("historia", (prev) =>
                          prev.map((x) =>
                            x.id === e.id
                              ? { ...x, correcciones: [...(x.correcciones ?? []), c] }
                              : x,
                          ),
                        );
                        auditarLegal(
                          cambiar,
                          c.autor,
                          `Corrigió la evolución del ${formatearFecha(e.fecha)} (${e.motivo})`,
                        );
                        onToast("Corrección agregada");
                      }}
                      onAnular={(a) => {
                        cambiar("historia", (prev) =>
                          prev.map((x) => (x.id === e.id ? { ...x, anulada: a } : x)),
                        );
                        auditarLegal(
                          cambiar,
                          a.autor,
                          `Anuló la evolución del ${formatearFecha(e.fecha)} (${e.motivo}): ${a.motivo}`,
                        );
                        onToast("Evolución anulada (queda registrada)");
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            {abierto && (
              <Modal title="Agregar evolución" onClose={() => setAbierto(false)}>
                <EvolucionForm
                  onCancel={() => setAbierto(false)}
                  onSubmit={(nueva) => {
                    // TODO backend: POST /pacientes/:id/historia
                    cambiar("historia", (prev) => [
                      ...prev,
                      {
                        ...nueva,
                        id: Date.now(),
                        creada: new Date().toISOString(),
                        autor: usuario?.nombre ?? "",
                      },
                    ]);
                    setAbierto(false);
                    onToast("Evolución guardada");
                  }}
                />
              </Modal>
            )}
          </div>
        </>
      )}
    </div>
  );
}
