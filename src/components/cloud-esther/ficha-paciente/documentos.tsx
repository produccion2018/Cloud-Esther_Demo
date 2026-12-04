/* Ubicación: src/components/cloud-esther/ficha-paciente/documentos.tsx

   Documentos y consentimientos del paciente.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useRef, useState, type FormEvent } from "react";
import { FolderOpen, FileSignature, FileText, Paperclip, ExternalLink, Upload } from "lucide-react";
import {
  FirmarConsentimiento,
  VerConsentimiento,
} from "@/components/cloud-esther/pacientes/ConsentimientoDigital";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { urlPersistenteImagen } from "@/lib/clinica/subir-imagen";
import {
  Acciones,
  Badge,
  BotonBorrar,
  BotonMini,
  CIRCULO_ICONO,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  SelectField,
  TEXTAREA,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  type DocumentoPaciente,
  TIPOS_DOCUMENTO,
  formatearFecha,
  formatearTamano,
  hoyISO,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Documentos ───────────── */

export function DocumentoForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (d: Omit<DocumentoPaciente, "id">) => void;
  onCancel: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [tipo, setTipo] = useState(TIPOS_DOCUMENTO[0]!);
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");
  const slug = useClinicaReal()?.slug ?? null;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!archivo) {
      setError("Adjuntá un archivo.");
      return;
    }
    onSubmit({
      tipo,
      // TODO backend: la categoría y el estado (Verificado, Firmado, Vigente…) los define el sistema
      categoria: tipo,
      estado: "Disponible",
      titulo: titulo.trim() || archivo.name.replace(/\.[^.]+$/, ""),
      fecha,
      archivoNombre: archivo.name,
      archivoTamano: archivo.size,
      // Clínica real → Cloudinary; demo → data URL. Nunca blob: (se rompe al recargar).
      url: await urlPersistenteImagen(archivo, slug),
      notas: notas.trim(),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Tipo de documento *">
          <SelectField value={tipo} onChange={setTipo} options={TIPOS_DOCUMENTO} />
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
      <Field label="Título">
        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          className={INPUT}
          placeholder="Si lo dejás vacío se usa el nombre del archivo"
        />
      </Field>
      <div>
        <span className="mb-1 block text-xs font-medium">Archivo *</span>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            setArchivo(e.target.files?.[0] ?? null);
            setError("");
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full items-center gap-2 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 py-3 text-left text-sm transition-colors hover:bg-primary/10"
        >
          <Paperclip className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate">
            {archivo
              ? `${archivo.name} · ${formatearTamano(archivo.size)}`
              : "Seleccionar archivo (PDF, imagen u otro)"}
          </span>
        </button>
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
      </div>
      <Field label="Notas">
        <textarea
          rows={2}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          className={TEXTAREA}
          placeholder="Observaciones del documento…"
        />
      </Field>
      <Acciones etiqueta="Cargar documento" onCancel={onCancel} />
    </form>
  );
}

export function DocumentosSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);
  const [firmar, setFirmar] = useState(false);
  const [viendo, setViendo] = useState<DocumentoPaciente | null>(null);
  const paciente = contexto?.paciente ?? "Paciente";

  return (
    <div className="space-y-3">
      <Encabezado
        icon={FolderOpen}
        titulo="Documentos"
        descripcion="Documentación administrativa, consentimientos, estudios y archivos relacionados con el paciente."
        etiquetaBoton="Subir documento"
        onAgregar={() => setAbierto(true)}
      />
      {/* Consentimiento digital: el paciente firma en la tablet o la PC */}
      <div className="relative flex flex-wrap items-center gap-3 overflow-hidden rounded-2xl bg-[linear-gradient(118deg,#4c1d95,#7c3aed_45%,#c026d3)] p-4 text-white shadow-[0_18px_40px_-26px_rgba(91,33,182,0.9)]">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-12 size-36 rounded-full bg-fuchsia-300/30 blur-2xl"
        />
        <span className="relative grid size-11 place-items-center rounded-2xl border border-white/30 bg-white/15">
          <FileSignature className="size-5" />
        </span>
        <div className="relative min-w-0 flex-1">
          <p className="font-display text-sm font-bold">Consentimiento con firma en pantalla</p>
          <p className="text-xs text-white/85">
            El paciente lo lee y firma con el dedo. Queda guardada la copia legal con huella de
            verificación.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFirmar(true)}
          className="relative inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-bold text-primary shadow-lg transition hover:-translate-y-0.5"
        >
          <FileSignature className="size-4" /> Firmar consentimiento
        </button>
      </div>
      {firmar && (
        <FirmarConsentimiento
          paciente={paciente}
          clinica={contexto?.clinica}
          onCerrar={() => setFirmar(false)}
          onFirmado={(titulo, firma) => {
            cambiar("documentos", (prev) => [
              ...prev,
              {
                id: Date.now(),
                tipo: "Consentimiento informado",
                categoria: "Consentimiento",
                estado: "Firmado",
                titulo,
                fecha: firma.fechaHora.slice(0, 10),
                archivoNombre: "",
                archivoTamano: 0,
                url: "",
                notas: `Firmado en pantalla por ${firma.firmante}`,
                firma,
              },
            ]);
            setFirmar(false);
            onToast("Consentimiento firmado y guardado");
          }}
        />
      )}
      {viendo?.firma && (
        <VerConsentimiento
          titulo={viendo.titulo}
          firma={viendo.firma}
          paciente={paciente}
          clinica={contexto?.clinica}
          onCerrar={() => setViendo(null)}
          onToast={onToast}
        />
      )}
      {datos.documentos.length === 0 ? (
        <EstadoVacio
          icon={FolderOpen}
          titulo="Sin documentos cargados"
          texto="Tipos de documento disponibles:"
          chips={TIPOS_DOCUMENTO}
        />
      ) : (
        <ul className="space-y-2.5">
          {datos.documentos.map((d) => (
            <li key={d.id} className={`${ITEM} flex flex-wrap items-center gap-3`}>
              <span className={`${CIRCULO_ICONO} size-10`}>
                <FileText className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{d.titulo}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {[
                    d.categoria,
                    formatearFecha(d.fecha),
                    d.archivoNombre,
                    d.archivoNombre ? formatearTamano(d.archivoTamano) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {d.notas && (
                  <p className="mt-0.5 text-xs italic text-muted-foreground">{d.notas}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Badge tono="primary">{d.estado}</Badge>
                {d.firma && (
                  <BotonMini
                    icon={FileSignature}
                    label="Ver firmado"
                    onClick={() => setViendo(d)}
                  />
                )}
                {d.url && (
                  <BotonMini
                    icon={ExternalLink}
                    label="Ver"
                    onClick={() => window.open(d.url, "_blank")}
                  />
                )}
                <BotonBorrar
                  etiqueta="Eliminar documento"
                  onClick={() => {
                    // TODO backend: DELETE /pacientes/:id/documentos/:documentoId
                    if (d.url) URL.revokeObjectURL(d.url);
                    cambiar("documentos", (prev) => prev.filter((x) => x.id !== d.id));
                    onToast("Documento eliminado");
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/5 p-3">
        <Upload className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Documentación del paciente</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Podés cargar DNI, comprobantes, consentimientos, presupuestos, estudios y otros
            archivos. En esta versión el archivo se mantiene en memoria del frontend; posteriormente
            se conectará con el almacenamiento permanente del sistema.
          </p>
        </div>
      </div>
      {abierto && (
        <Modal title="Cargar documento" onClose={() => setAbierto(false)}>
          <DocumentoForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/documentos
              cambiar("documentos", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Documento cargado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}
