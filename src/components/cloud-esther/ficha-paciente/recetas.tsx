/* Ubicación: src/components/cloud-esther/ficha-paciente/recetas.tsx

   Recetas digitales: armado, documento, envío e interacciones.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { numeroWhatsApp } from "@/lib/clinica/whatsapp";
import { demoMandaCorreos, mandarPruebaDemo } from "@/lib/cloud-esther/demo-servidor";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useEquipo } from "@/lib/cloud-esther/equipo-store";
import { useSesion } from "@/lib/cloud-esther/auth-store";
import { useTerminologia } from "@/lib/cloud-esther/terminologia";
import {
  Plus,
  X,
  Check,
  Paperclip,
  ImagePlus,
  Pill,
  Copy,
  BookmarkPlus,
  BookmarkCheck,
  Printer,
  Download,
  Mail,
  Eye,
  ShieldAlert,
  TriangleAlert,
  RefreshCw,
  MessageCircle,
} from "lucide-react";
import { blobABase64, descargarPDF, pdfBlobDeHtml } from "@/lib/descargas";
import { ErrorClinica, pedirAClinica } from "@/lib/clinica/api";
import { membreteHTML, useMarca } from "@/lib/cloud-esther/marca";
import { useClinicaReal } from "@/lib/clinica/modo-clinica";
import { usePaisClinica } from "@/lib/cloud-esther/coberturas";
import { Autocompletar } from "@/components/ui/autocompletar";
import {
  actualizarEstadoVerificacion,
  codigoLegible,
  qrSvg,
  registrarVerificacion,
  urlVerificacion,
} from "@/lib/cloud-esther/verificacion-receta";
import {
  antecedentesRelevantes,
  avisosDiagnostico,
  avisosMedicamento,
  edadDesde,
  type AvisoInteraccion,
} from "@/lib/cloud-esther/interacciones";
import {
  buscarEnVademecum,
  filtrarSugerencias,
  sugerirDiagnostico,
  vademecumDe,
} from "@/lib/cloud-esther/vademecum";
import {
  ElegirMedicamentoFrecuente,
  masRecetados,
  useMedicamentosFrecuentes,
  type MedicamentoUso,
} from "@/components/cloud-esther/pacientes/MedicamentosFrecuentes";
import { urlPersistenteImagen } from "@/lib/clinica/subir-imagen";
import {
  Acciones,
  Badge,
  BotonBorrar,
  BotonMini,
  ControlesZoom,
  Encabezado,
  EstadoVacio,
  Field,
  INPUT,
  ITEM,
  Modal,
  type PropsSeccion,
  SelectField,
  TEXTAREA,
  TONO_RECETA,
  useProfesionales,
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  type Antecedentes,
  type Cambiar,
  type ContextoPaciente,
  ESTADOS_RECETA,
  type EstadoReceta,
  type MedicamentoReceta,
  type RecetaPaciente,
  VIAS_ADMINISTRACION,
  escapar,
  formatearFecha,
  hoyISO,
  storeRegistros,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Recetas digitales ───────────── */

export type MedicamentoForm = {
  nombre: string;
  presentacion: string;
  via: string;
  cantidad: string;
  posologia: string;
};

/* Choques entre alergias del paciente y medicamentos (por familia de droga). */
export const FAMILIAS_ALERGIA: { alergia: RegExp; droga: RegExp; familia: string }[] = [
  {
    alergia: /penicil|betalact/i,
    droga: /amoxic|ampicil|penicil|clavul|cefal|cefa/i,
    familia: "penicilinas / betalactámicos",
  },
  {
    alergia: /aine|ibuprof|diclof|ketorol|aspirin|antiinflam/i,
    droga: /ibuprof|diclof|ketorol|naprox|aspirin|meloxic|nimesul|etoricox|celecox|aine/i,
    familia: "antiinflamatorios (AINES)",
  },
  { alergia: /sulfa/i, droga: /sulfa|trimetoprim|cotrimox/i, familia: "sulfas" },
  {
    alergia: /anestesia|lidoca|articai|mepivac/i,
    droga: /lidoca|articai|mepivac|prilocai|anest/i,
    familia: "anestésicos locales",
  },
  { alergia: /metronid/i, droga: /metronid/i, familia: "metronidazol" },
  {
    alergia: /dipiron|metamiz|pirazol/i,
    droga: /dipiron|metamiz/i,
    familia: "pirazolonas (dipirona / metamizol)",
  },
  {
    alergia: /macrol|eritrom|azitro|claritro/i,
    droga: /azitro|claritro|eritrom|espiram/i,
    familia: "macrólidos",
  },
  { alergia: /clindam/i, droga: /clindam/i, familia: "clindamicina" },
];

/** Avisos por antecedentes del paciente (rojo = alto, ámbar = precaución). */
export function ListaAvisos({ avisos }: { avisos: AvisoInteraccion[] }) {
  if (avisos.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1.5">
      {avisos.map((a) => (
        <li
          key={a.motivo}
          className={`flex items-start gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] leading-snug ${
            a.nivel === "alto"
              ? "bg-destructive/10 text-destructive"
              : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
          }`}
        >
          {a.nivel === "alto" ? (
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          )}
          <span>
            <span className="font-semibold">{a.motivo}:</span> {a.detalle}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Devuelve la alergia con la que choca el medicamento (o null). */
export function choqueAlergia(
  medicamento: string,
  alergias: string[],
): { alergia: string; familia: string } | null {
  const med = medicamento.trim();
  if (!med) return null;
  for (const alergia of alergias) {
    const familia = FAMILIAS_ALERGIA.find((f) => f.alergia.test(alergia) && f.droga.test(med));
    if (familia) return { alergia, familia: familia.familia };
    const clave = alergia.split(/[\s(]/)[0]?.toLowerCase() ?? "";
    if (clave.length >= 4 && med.toLowerCase().includes(clave))
      return { alergia, familia: alergia };
  }
  return null;
}

export function RecetaForm({
  onSubmit,
  onCancel,
  alergias = [],
  recetasPrevias = [],
  repetirDe,
  antecedentes,
  edad = null,
}: {
  alergias?: string[];
  /** Antecedentes del paciente: enfermedades, medicación habitual y hábitos (para los avisos) */
  antecedentes?: Antecedentes;
  edad?: number | null;
  recetasPrevias?: RecetaPaciente[];
  /** Repetir una receta anterior: carga sus medicamentos, diagnóstico e indicaciones */
  repetirDe?: RecetaPaciente | null;
  onSubmit: (r: {
    fecha: string;
    profesional: string;
    matricula: string;
    diagnostico: string;
    medicamentos: MedicamentoReceta[];
    indicaciones: string;
    vencimiento: string;
    firmaUrl?: string;
    selloUrl?: string;
  }) => void;
  onCancel: () => void;
}) {
  const [fecha, setFecha] = useState(hoyISO());
  const profesionales = useProfesionales();
  const term = useTerminologia();
  const [profesional, setProfesional] = useState(
    repetirDe && profesionales.includes(repetirDe.profesional)
      ? repetirDe.profesional
      : (profesionales[0] ?? ""),
  );
  const [aceptaRiesgo, setAceptaRiesgo] = useState(false);
  const [matricula, setMatricula] = useState("");
  const slug = useClinicaReal()?.slug ?? null;
  const [firmaUrl, setFirmaUrl] = useState("");
  const [selloUrl, setSelloUrl] = useState("");
  const [subiendo, setSubiendo] = useState<"firma" | "sello" | null>(null);
  const { miembros } = useEquipo();
  // Autocompleta firma, sello y matrícula desde el PERFIL del profesional (Equipo).
  // Si todavía no los cargó en su perfil, reusa los de su última receta.
  useEffect(() => {
    const perfil = miembros.find(
      (m) => `${m.firstName} ${m.lastName}`.trim() === profesional.trim(),
    );
    const previa = recetasPrevias.find((r) => r.profesional === profesional);
    setFirmaUrl(perfil?.firmaUrl ?? previa?.firmaUrl ?? "");
    setSelloUrl(perfil?.selloUrl ?? previa?.selloUrl ?? "");
    const mat = perfil?.licenseNumber ?? previa?.matricula ?? "";
    if (mat) setMatricula((m) => m || mat);
  }, [profesional]); // eslint-disable-line react-hooks/exhaustive-deps
  const subirImg = async (tipo: "firma" | "sello", file: File) => {
    setSubiendo(tipo);
    const url = await urlPersistenteImagen(file, slug);
    if (tipo === "firma") setFirmaUrl(url);
    else setSelloUrl(url);
    setSubiendo(null);
  };
  const [diagnostico, setDiagnostico] = useState(repetirDe?.diagnostico ?? "");
  const [vencimiento, setVencimiento] = useState("");
  const [indicaciones, setIndicaciones] = useState(repetirDe?.indicaciones ?? "");
  const [medicamentos, setMedicamentos] = useState<MedicamentoForm[]>(
    repetirDe?.medicamentos.length
      ? repetirDe.medicamentos.map((m) => ({
          nombre: m.nombre,
          presentacion: m.presentacion,
          via: m.via || VIAS_ADMINISTRACION[0] || "",
          cantidad: String(m.cantidad || 1),
          posologia: m.posologia,
        }))
      : [
          {
            nombre: "",
            presentacion: "",
            via: VIAS_ADMINISTRACION[0]!,
            cantidad: "1",
            posologia: "",
          },
        ],
  );
  const [error, setError] = useState("");

  // Medicamentos frecuentes de la clínica (propios + los más recetados): un toque y se agregan
  const frecuentes = useMedicamentosFrecuentes();
  const paisRx = usePaisClinica();
  // Antecedentes que se cruzan con lo que se receta (embarazo, anticoagulantes, edad…)
  const clinicos = {
    enfermedades: antecedentes?.enfermedades ?? [],
    medicacion: antecedentes?.medicacion ?? "",
    habitos: antecedentes?.habitos ?? [],
    observaciones: antecedentes?.observaciones ?? "",
    edad,
  };
  const relevantes = antecedentesRelevantes(clinicos);
  const hayAvisoAlto = medicamentos.some((m) =>
    avisosMedicamento(m.nombre, clinicos).some((a) => a.nivel === "alto"),
  );
  const nombresMeds = useMemo(
    () => [...frecuentes.propios.map((m) => m.nombre), ...vademecumDe(paisRx).map((m) => m.nombre)],
    [frecuentes.propios, paisRx],
  );
  const diagnosticosPrevios = useMemo(
    () => [
      ...new Set(
        recetasPrevias
          .map((r) => r.diagnostico.replace(/\s*\b(pieza|diente)\s*\d+.*$/i, "").trim())
          .filter(Boolean),
      ),
    ],
    [recetasPrevias],
  );
  const todosLosRegistros = storeRegistros.usar();
  const usados = useMemo(
    () => masRecetados(Object.values(todosLosRegistros).flatMap((r) => r?.recetas ?? [])),
    [todosLosRegistros],
  );
  const [guardadoFrec, setGuardadoFrec] = useState<string | null>(null);
  const usarFrecuente = (f: MedicamentoUso) => {
    const nuevo: MedicamentoForm = {
      nombre: f.nombre,
      presentacion: f.presentacion,
      via: f.via || VIAS_ADMINISTRACION[0] || "",
      cantidad: "1",
      posologia: f.posologia,
    };
    setMedicamentos((prev) => {
      const vacio = prev.findIndex((m) => !m.nombre.trim());
      return vacio >= 0 ? prev.map((m, idx) => (idx === vacio ? nuevo : m)) : [...prev, nuevo];
    });
    setError("");
  };

  const cambiarMedicamento = (i: number, campo: keyof MedicamentoForm, valor: string) => {
    setMedicamentos((prev) => prev.map((m, idx) => (idx === i ? { ...m, [campo]: valor } : m)));
    setError("");
  };

  // Al elegir un medicamento conocido, completa solo presentación, vía y posología (si están
  // vacías, para no pisar lo que el profesional ya escribió). Así escribe lo mínimo.
  const elegirMedicamento = (i: number, nombre: string) => {
    const k = nombre.trim().toLowerCase();
    const vace =
      frecuentes.propios.find((v) => v.nombre.toLowerCase() === k) ?? buscarEnVademecum(nombre);
    setMedicamentos((prev) =>
      prev.map((m, idx) => {
        if (idx !== i) return m;
        const base = { ...m, nombre };
        if (!vace) return base;
        return {
          ...base,
          presentacion: m.presentacion.trim() ? m.presentacion : vace.presentacion,
          via: m.via && m.via !== VIAS_ADMINISTRACION[0] ? m.via : vace.via,
          posologia: m.posologia.trim() ? m.posologia : vace.posologia,
        };
      }),
    );
    setError("");
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validos = medicamentos.filter((m) => m.nombre.trim() && m.posologia.trim());
    if (validos.length === 0) {
      setError("Agregá al menos un medicamento con su posología.");
      return;
    }
    const conChoque = validos.filter((m) => choqueAlergia(m.nombre, alergias));
    if (conChoque.length && !aceptaRiesgo) {
      setError(
        `Atención: ${conChoque.map((m) => m.nombre.trim()).join(", ")} puede causar una reacción alérgica. Revisalo o confirmá que querés emitir la receta igual.`,
      );
      return;
    }
    const conAlto = validos.filter((m) =>
      avisosMedicamento(m.nombre, clinicos).some((a) => a.nivel === "alto"),
    );
    if (conAlto.length && !aceptaRiesgo) {
      setError(
        `Atención: revisá los avisos de ${conAlto.map((m) => m.nombre.trim()).join(", ")} según los antecedentes del paciente, o confirmá que querés emitir la receta igual.`,
      );
      return;
    }
    onSubmit({
      fecha,
      profesional: profesional.trim(),
      matricula: matricula.trim(),
      diagnostico: diagnostico.trim(),
      indicaciones: indicaciones.trim(),
      vencimiento,
      ...(firmaUrl ? { firmaUrl } : {}),
      ...(selloUrl ? { selloUrl } : {}),
      medicamentos: validos.map((m) => ({
        nombre: m.nombre.trim(),
        presentacion: m.presentacion.trim(),
        via: m.via,
        cantidad: Number(m.cantidad) || 1,
        posologia: m.posologia.trim(),
      })),
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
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
        <Field label="Válida hasta">
          <input
            type="date"
            value={vencimiento}
            onChange={(e) => setVencimiento(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Profesional *">
          <SelectField
            value={profesional}
            onChange={setProfesional}
            options={profesionales}
            placeholder="Seleccionar"
          />
        </Field>
        <Field label={term.matricula}>
          <input
            value={matricula}
            onChange={(e) => setMatricula(e.target.value)}
            className={INPUT}
            placeholder="Ej: MN 00000"
          />
        </Field>
      </div>

      {/* Firma y sello del profesional: aparecen en la receta impresa y en la que se manda por correo. */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {(
          [
            ["firma", "Firma del profesional", firmaUrl],
            ["sello", "Sello / matrícula", selloUrl],
          ] as const
        ).map(([tipo, label, valor]) => (
          <div key={tipo}>
            <span className="mb-1 block text-xs font-medium">{label}</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2 text-sm transition hover:bg-primary/[0.06]">
              {valor ? (
                <img
                  src={valor}
                  alt={label}
                  className="h-10 w-auto max-w-[120px] rounded bg-white object-contain"
                />
              ) : (
                <span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <ImagePlus className="size-5" />
                </span>
              )}
              <span className="text-muted-foreground">
                {subiendo === tipo
                  ? "Subiendo…"
                  : valor
                    ? "Cambiar imagen"
                    : "Subir imagen (foto o escaneo)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void subirImg(tipo, f);
                  e.target.value = "";
                }}
              />
            </label>
            {valor && (
              <button
                type="button"
                onClick={() => (tipo === "firma" ? setFirmaUrl("") : setSelloUrl(""))}
                className="mt-1 text-[11px] font-medium text-muted-foreground hover:text-destructive"
              >
                Quitar
              </button>
            )}
          </div>
        ))}
      </div>

      {alergias.length > 0 ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-destructive/25 bg-destructive/[0.06] px-3 py-2 text-xs font-medium text-destructive">
          <ShieldAlert className="size-3.5 shrink-0" />
          Alergias del paciente: {alergias.join(", ")}
        </p>
      ) : (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Sin alergias registradas en los antecedentes del paciente.
        </p>
      )}
      {(relevantes.length > 0 || edad !== null) && (
        <p className="rounded-lg border border-primary/15 bg-primary/[0.04] px-3 py-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Se tienen en cuenta: </span>
          {[...(edad !== null ? [`${edad} años`] : []), ...relevantes].join(" · ")}
        </p>
      )}

      <Field label="Diagnóstico">
        <Autocompletar
          value={diagnostico}
          onChange={setDiagnostico}
          sugerir={(t) => sugerirDiagnostico(t, paisRx, diagnosticosPrevios)}
          className={INPUT}
          placeholder="Ej: Pericoronaritis pieza 38"
          ariaLabel="Diagnóstico"
        />
        <ListaAvisos avisos={avisosDiagnostico(diagnostico, clinicos)} />
      </Field>

      <div>
        <span className="mb-1 block text-xs font-medium">Medicamentos *</span>
        <ElegirMedicamentoFrecuente usados={usados} onUsar={usarFrecuente} />
        <div className="space-y-2">
          {medicamentos.map((m, i) => (
            <div key={i} className="rounded-lg border border-border bg-background/70 p-2.5">
              <div
                className={`grid items-center gap-2 ${
                  frecuentes.puedeEditar
                    ? "grid-cols-[minmax(0,1fr)_28px_28px]"
                    : "grid-cols-[minmax(0,1fr)_28px]"
                }`}
              >
                <Autocompletar
                  value={m.nombre}
                  onChange={(v) => elegirMedicamento(i, v)}
                  sugerir={(t) => filtrarSugerencias(nombresMeds, t)}
                  className={INPUT}
                  placeholder="Medicamento (droga o marca)"
                  ariaLabel="Medicamento"
                />
                {frecuentes.puedeEditar &&
                  (() => {
                    const yaEsta = !!m.nombre.trim() && frecuentes.esPropio(m.nombre);
                    return (
                      <button
                        type="button"
                        disabled={!m.nombre.trim() || yaEsta}
                        onClick={() => {
                          frecuentes.guardar({
                            nombre: m.nombre,
                            presentacion: m.presentacion.trim(),
                            via: m.via,
                            posologia: m.posologia.trim(),
                          });
                          setGuardadoFrec(m.nombre.trim());
                        }}
                        aria-label={
                          yaEsta
                            ? "Ya está en los frecuentes"
                            : "Guardar como frecuente de la clínica"
                        }
                        title={
                          yaEsta
                            ? "Ya está en los frecuentes"
                            : "Guardar como frecuente de la clínica"
                        }
                        className={`grid size-7 place-items-center rounded-md transition-colors disabled:cursor-default ${
                          yaEsta
                            ? "text-fuchsia-600"
                            : "text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-40"
                        }`}
                      >
                        {yaEsta ? (
                          <BookmarkCheck className="size-3.5" />
                        ) : (
                          <BookmarkPlus className="size-3.5" />
                        )}
                      </button>
                    );
                  })()}
                <button
                  type="button"
                  onClick={() =>
                    setMedicamentos((prev) =>
                      prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev,
                    )
                  }
                  aria-label="Quitar medicamento"
                  disabled={medicamentos.length === 1}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_60px] gap-2">
                <input
                  value={m.presentacion}
                  onChange={(e) => cambiarMedicamento(i, "presentacion", e.target.value)}
                  className={INPUT}
                  placeholder="Presentación (ej: 500 mg comp.)"
                />
                <SelectField
                  value={m.via}
                  onChange={(v) => cambiarMedicamento(i, "via", v)}
                  options={VIAS_ADMINISTRACION}
                />
                <input
                  type="number"
                  min={1}
                  value={m.cantidad}
                  onChange={(e) => cambiarMedicamento(i, "cantidad", e.target.value)}
                  className={INPUT}
                />
              </div>
              <input
                value={m.posologia}
                onChange={(e) => cambiarMedicamento(i, "posologia", e.target.value)}
                className={`${INPUT} mt-2`}
                placeholder="Posología (ej: 1 comprimido cada 8 hs por 5 días)"
              />
              {(() => {
                const choque = choqueAlergia(m.nombre, alergias);
                return choque ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded-md bg-destructive/10 px-2.5 py-1.5 text-[11px] font-semibold text-destructive">
                    <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                    Alergia a {choque.alergia}: este medicamento pertenece a {choque.familia}.
                  </p>
                ) : null;
              })()}
              <ListaAvisos avisos={avisosMedicamento(m.nombre, clinicos)} />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setMedicamentos((prev) => [
              ...prev,
              {
                nombre: "",
                presentacion: "",
                via: VIAS_ADMINISTRACION[0]!,
                cantidad: "1",
                posologia: "",
              },
            ])
          }
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"
        >
          <Plus className="size-3.5" />
          Agregar medicamento
        </button>
        {guardadoFrec && (
          <p className="mt-1 text-[11px] font-medium text-fuchsia-700 dark:text-fuchsia-300">
            {guardadoFrec} quedó en los frecuentes de la clínica.
          </p>
        )}
        {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
        {(medicamentos.some((m) => choqueAlergia(m.nombre, alergias)) || hayAvisoAlto) && (
          <label className="mt-2 flex items-center gap-2 text-xs font-medium text-destructive">
            <input
              type="checkbox"
              checked={aceptaRiesgo}
              onChange={(e) => {
                setAceptaRiesgo(e.target.checked);
                setError("");
              }}
              className="size-4 accent-[var(--color-destructive)]"
            />
            Revisé los avisos y quiero emitir la receta igual
          </label>
        )}
      </div>

      <Field label="Indicaciones generales">
        <textarea
          rows={2}
          value={indicaciones}
          onChange={(e) => setIndicaciones(e.target.value)}
          className={TEXTAREA}
          placeholder="Indicaciones al paciente, advertencias, control…"
        />
      </Field>

      <Acciones etiqueta="Crear receta" onCancel={onCancel} />
    </form>
  );
}

/* Documento de la receta (vista en pantalla) */
/* Tipografía de firma: si el profesional no cargó una imagen de firma, se muestra su nombre con
   una letra manuscrita como firma visible en la receta (preview e impresión). */
export const FIRMA_FONT =
  '"Segoe Script","Bradley Hand","Snell Roundhand","Lucida Handwriting","Brush Script MT",cursive';

export function RecetaDocumento({
  receta: r,
  contexto,
}: {
  receta: RecetaPaciente;
  contexto?: ContextoPaciente | undefined;
}) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-white p-6 text-[13px] text-neutral-900 shadow-sm">
      {r.estado === "Anulada" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="-rotate-25 text-6xl font-extrabold tracking-widest text-red-500/15">
            ANULADA
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-4 border-b-2 border-primary pb-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
            <Pill className="size-4.5" />
          </span>
          <div>
            <p className="text-base font-bold leading-tight">
              {contexto?.clinica || "Receta digital"}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-neutral-500">
              {contexto?.clinica ? "Receta digital" : "Prescripción médica"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">{r.numero}</p>
          <p className="text-[11px] text-neutral-500">Fecha: {formatearFecha(r.fecha)}</p>
          {r.vencimiento && (
            <p className="text-[11px] text-neutral-500">
              Válida hasta: {formatearFecha(r.vencimiento)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-neutral-50 p-3 text-xs">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Paciente
          </p>
          <p className="mt-0.5 font-semibold">{contexto?.paciente || "—"}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Profesional
          </p>
          <p className="mt-0.5 font-semibold">{r.profesional || "—"}</p>
          {r.matricula && <p className="text-neutral-500">Mat. {r.matricula}</p>}
        </div>
      </div>

      {r.diagnostico && (
        <div className="mt-3 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Diagnóstico
          </p>
          <p className="mt-0.5">{r.diagnostico}</p>
        </div>
      )}

      <div className="mt-4">
        <p className="text-2xl font-bold italic text-primary">Rp/</p>
        <ol className="mt-1 divide-y divide-neutral-200">
          {r.medicamentos.map((m, i) => (
            <li key={i} className="flex items-start gap-3 py-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {m.nombre}
                  {m.presentacion && (
                    <span className="font-normal text-neutral-500"> · {m.presentacion}</span>
                  )}
                </p>
                <p className="text-xs text-neutral-500">
                  {[m.via, `Cantidad: ${m.cantidad}`].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-0.5 text-xs">{m.posologia}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {r.indicaciones && (
        <div className="mt-3 rounded-lg border border-dashed border-neutral-300 p-2.5 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
            Indicaciones
          </p>
          <p className="mt-0.5 whitespace-pre-line">{r.indicaciones}</p>
        </div>
      )}

      <div className="mt-6 flex items-end justify-between gap-4 border-t border-neutral-200 pt-3">
        <div className="text-[11px] text-neutral-500">
          <p>Estado: {r.estado}</p>
          {r.selloUrl ? (
            <img src={r.selloUrl} alt="Sello" className="mt-1.5 h-14 w-auto" />
          ) : (
            r.profesional && (
              <div className="mt-1.5 inline-block -rotate-2 rounded-md border-2 border-indigo-500/70 px-2.5 py-1 text-center leading-tight text-indigo-700">
                <p className="text-[8px] font-bold uppercase tracking-[0.15em]">Odontología</p>
                <p className="text-[11px] font-bold text-indigo-800">{r.profesional}</p>
                {r.matricula && <p className="text-[9px] font-semibold">Mat. {r.matricula}</p>}
              </div>
            )
          )}
        </div>
        <div className="w-44 text-center">
          {r.firmaUrl ? (
            <img src={r.firmaUrl} alt="Firma" className="mx-auto mb-1 h-12 w-auto" />
          ) : (
            r.profesional && (
              <p
                className="mb-0.5 truncate text-[26px] leading-none text-neutral-700"
                style={{ fontFamily: FIRMA_FONT }}
              >
                {r.profesional}
              </p>
            )
          )}
          <div className="border-t border-neutral-400 pt-1 text-[11px]">
            <p className="font-semibold">{r.profesional || "Profesional"}</p>
            {r.matricula && <p className="text-neutral-500">Mat. {r.matricula}</p>}
          </div>
        </div>
      </div>
      {r.verificacion && r.estado !== "Borrador" && (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-neutral-200 p-2.5">
          <span
            className="shrink-0"
            // QR generado por nosotros (SVG propio, sin datos del usuario sin escapar)
            dangerouslySetInnerHTML={{ __html: qrSvg(urlVerificacion(r.verificacion), 72) }}
          />
          <div className="min-w-0 text-[11px] leading-snug text-neutral-600">
            <p className="font-semibold text-neutral-800">Receta verificable</p>
            <p>Escaneá el código para confirmar que es auténtica y si ya fue dispensada.</p>
            <p className="mt-1 break-all font-mono text-[10px] tracking-wide text-neutral-500">
              {codigoLegible(r.verificacion)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* HTML de la receta para imprimir / guardar como PDF. Usa la misma tipografía de la app. */
export function htmlReceta(r: RecetaPaciente, contexto?: ContextoPaciente, membrete = "") {
  const fuente = getComputedStyle(document.body).fontFamily;
  const filas = r.medicamentos
    .map(
      (m, i) => `
      <tr>
        <td class="n">${i + 1}</td>
        <td>
          <strong>${escapar(m.nombre)}</strong>${m.presentacion ? ` · ${escapar(m.presentacion)}` : ""}${m.via ? ` · ${escapar(m.via)}` : ""}
          <div class="s">${escapar(m.posologia)}</div>
        </td>
        <td class="c">× ${m.cantidad}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Receta ${escapar(r.numero)}</title>
<style>
  @page { size: A5; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: ${fuente}; color: #171717; font-size: 13px; margin: 0; position: relative; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #6d28d9; padding-bottom: 10px; }
  .top h1 { font-size: 18px; margin: 0; }
  .top small { color: #737373; text-transform: uppercase; letter-spacing: .05em; font-size: 10px; }
  .der { text-align: right; font-size: 11px; color: #737373; }
  .der b { display: block; font-size: 14px; color: #171717; }
  .caja { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #fafafa; border-radius: 8px; padding: 10px 12px; margin-top: 12px; font-size: 12px; }
  .et { font-size: 10px; text-transform: uppercase; letter-spacing: .05em; color: #737373; font-weight: 600; }
  .rp { font-size: 26px; font-weight: 700; font-style: italic; color: #6d28d9; margin: 18px 0 2px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 8px 4px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
  td.n { width: 24px; color: #6d28d9; font-weight: 700; }
  td.c { width: 60px; text-align: right; color: #737373; }
  .s { font-size: 12px; margin-top: 2px; }
  .ind { border: 1px dashed #d4d4d4; border-radius: 8px; padding: 8px 10px; margin-top: 14px; font-size: 12px; white-space: pre-line; }
  .pie { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 48px; border-top: 1px solid #e5e5e5; padding-top: 10px; font-size: 11px; color: #737373; }
  .firma { width: 190px; text-align: center; color: #171717; }
  .firma-ms { font-family: 'Segoe Script','Bradley Hand','Snell Roundhand','Lucida Handwriting','Brush Script MT',cursive; font-size: 24px; line-height: 1; color: #262626; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .firma-linea { border-top: 1px solid #a3a3a3; padding-top: 4px; }
  .anulada { position: fixed; top: 40%; left: 0; right: 0; text-align: center; font-size: 90px; font-weight: 800; letter-spacing: .1em; color: rgba(239,68,68,.15); transform: rotate(-25deg); }
</style>
</head>
<body>
  ${r.estado === "Anulada" ? '<div class="anulada">ANULADA</div>' : ""}
  ${membrete}
  <div class="top">
    <div>
      <h1>${escapar(contexto?.clinica || "Receta digital")}</h1>
      <small>${contexto?.clinica ? "Receta digital" : "Prescripción médica"}</small>
    </div>
    <div class="der">
      <b>${escapar(r.numero)}</b>
      Fecha: ${escapar(formatearFecha(r.fecha))}
      ${r.vencimiento ? `<br/>Válida hasta: ${escapar(formatearFecha(r.vencimiento))}` : ""}
    </div>
  </div>

  <div class="caja">
    <div><div class="et">Paciente</div><strong>${escapar(contexto?.paciente || "—")}</strong></div>
    <div>
      <div class="et">Profesional</div><strong>${escapar(r.profesional || "—")}</strong>
      ${r.matricula ? `<div>Mat. ${escapar(r.matricula)}</div>` : ""}
    </div>
  </div>

  ${r.diagnostico ? `<p style="margin-top:12px;font-size:12px"><span class="et">Diagnóstico</span><br/>${escapar(r.diagnostico)}</p>` : ""}

  <div class="rp">Rp/</div>
  <table>${filas}</table>

  ${r.indicaciones ? `<div class="ind"><div class="et">Indicaciones</div>${escapar(r.indicaciones)}</div>` : ""}

  <div class="pie">
    <div>Estado: ${escapar(r.estado)}${
      r.selloUrl
        ? `<br/><img src="${escapar(r.selloUrl)}" alt="Sello" style="height:56px;margin-top:6px" />`
        : r.profesional
          ? `<br/><span style="display:inline-block;margin-top:6px;transform:rotate(-2deg);border:2px solid #6366f1;border-radius:6px;padding:3px 9px;color:#4338ca;text-align:center;line-height:1.15"><span style="font-size:7px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase">Odontología</span><br/><strong style="font-size:11px;color:#3730a3">${escapar(r.profesional)}</strong>${r.matricula ? `<br/><span style="font-size:9px;font-weight:600">Mat. ${escapar(r.matricula)}</span>` : ""}</span>`
          : ""
    }</div>
    <div class="firma">
      ${
        r.firmaUrl
          ? `<img src="${escapar(r.firmaUrl)}" alt="Firma" style="height:46px;margin-bottom:2px" />`
          : r.profesional
            ? `<div class="firma-ms">${escapar(r.profesional)}</div>`
            : ""
      }
      <div class="firma-linea"><strong>${escapar(r.profesional || "Profesional")}</strong>${r.matricula ? `<br/>Mat. ${escapar(r.matricula)}` : ""}</div>
    </div>
  </div>
  ${
    r.verificacion && r.estado !== "Borrador"
      ? `<div style="display:flex;align-items:center;gap:10px;margin-top:14px;border:1px solid #e5e5e5;border-radius:8px;padding:8px 10px;font-size:10.5px;color:#525252;line-height:1.35">
    ${qrSvg(urlVerificacion(r.verificacion), 70)}
    <div><strong style="color:#171717">Receta verificable</strong><br/>Escaneá el código para confirmar que es auténtica y si ya fue dispensada.<br/><span style="font-family:monospace;font-size:9.5px;letter-spacing:.04em">${escapar(codigoLegible(r.verificacion))}</span></div>
  </div>`
      : ""
  }
</body>
</html>`;
}

/* TODO backend: reemplazar por GET /pacientes/:id/recetas/:recetaId/pdf (PDF firmado digitalmente).
   Mientras tanto se genera y descarga un PDF en el navegador. */
export function imprimirReceta(r: RecetaPaciente, contexto?: ContextoPaciente, membrete = "") {
  // Formato A5 (media hoja), con el membrete de la clínica (logo y datos si tiene marca propia)
  void descargarPDF(htmlReceta(r, contexto, membrete), `receta-${r.numero}`, "a5");
}

export function RecetaVisor({
  receta,
  contexto,
  onClose,
  onImprimir,
  onEnviar,
  onWhatsApp,
}: {
  receta: RecetaPaciente;
  contexto?: ContextoPaciente | undefined;
  onClose: () => void;
  onImprimir: () => void;
  onEnviar: () => void;
  onWhatsApp?: () => void;
}) {
  const [zoom, setZoom] = useState(1);

  return (
    <Modal title={`Receta ${receta.numero}`} onClose={onClose} ancho="max-w-3xl">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <ControlesZoom zoom={zoom} setZoom={setZoom} />
        {receta.estado !== "Anulada" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <BotonMini icon={Download} label="Descargar PDF" onClick={onImprimir} />
            <BotonMini icon={Printer} label="Imprimir" onClick={onImprimir} />
            <BotonMini icon={Mail} label="Enviar por correo" onClick={onEnviar} />
            {onWhatsApp && (
              <BotonMini icon={MessageCircle} label="Enviar por WhatsApp" onClick={onWhatsApp} />
            )}
          </div>
        )}
      </div>
      <div className="max-h-[64vh] overflow-auto rounded-xl border border-border bg-muted/40 p-3">
        <div style={{ zoom }} className="mx-auto w-[560px]">
          <RecetaDocumento receta={receta} contexto={contexto} />
        </div>
      </div>
    </Modal>
  );
}

export function EnviarRecetaForm({
  receta,
  emailInicial,
  onSubmit,
  onCancel,
}: {
  receta: RecetaPaciente;
  emailInicial: string;
  onSubmit: (d: { email: string; asunto: string; mensaje: string }) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [email, setEmail] = useState(emailInicial);
  const [asunto, setAsunto] = useState(`Receta digital ${receta.numero}`);
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      await onSubmit({ email: email.trim(), asunto: asunto.trim(), mensaje: mensaje.trim() });
    } catch {
      /* el padre ya avisa con un aviso en pantalla */
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Correo del paciente *">
        <input
          autoFocus
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={INPUT}
          placeholder="paciente@correo.com"
        />
      </Field>
      <Field label="Asunto">
        <input value={asunto} onChange={(e) => setAsunto(e.target.value)} className={INPUT} />
      </Field>
      <Field label="Mensaje">
        <textarea
          rows={3}
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          className={TEXTAREA}
          placeholder="Mensaje opcional para el paciente…"
        />
      </Field>
      <div className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
        <Paperclip className="size-3.5 shrink-0 text-primary" />
        Se adjunta la receta {receta.numero} en PDF.
      </div>
      <Acciones etiqueta="Enviar receta" onCancel={onCancel} enviando={enviando} />
    </form>
  );
}

/* Receta por WhatsApp: en el celular se comparte el PDF directo a WhatsApp (menú de compartir);
   en la computadora se abre WhatsApp con la receta escrita (medicamentos y cómo tomarlos). */
export async function enviarRecetaWhatsApp(
  r: RecetaPaciente,
  contexto: ContextoPaciente | undefined,
  membrete: string,
  onToast: (m: string) => void,
) {
  const nombre = (contexto?.paciente ?? "").split(" ")[0] || "";
  const lineas = r.medicamentos
    .map(
      (m) =>
        `• ${m.nombre}${m.cantidad ? ` (x${m.cantidad})` : ""}${m.posologia ? `: ${m.posologia}` : ""}`,
    )
    .join("\n");
  const texto = `Hola${nombre ? ` ${nombre}` : ""} 👋 Te enviamos tu receta ${r.numero} de ${contexto?.clinica || "la clínica"}:\n\n${lineas}${r.indicaciones ? `\n\nIndicaciones: ${r.indicaciones}` : ""}${r.vencimiento ? `\n\nVálida hasta el ${formatearFecha(r.vencimiento)}.` : ""}\n\nProfesional: ${r.profesional}${r.matricula ? ` (${r.matricula})` : ""}.`;
  // 1) Celular: compartir el PDF (WhatsApp aparece en el menú)
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (
      typeof nav.share === "function" &&
      /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    ) {
      const blob = await pdfBlobDeHtml(htmlReceta(r, contexto, membrete), "a5");
      if (blob) {
        const archivo = new File([blob], `receta-${r.numero}.pdf`, { type: "application/pdf" });
        if (nav.canShare?.({ files: [archivo] })) {
          await nav.share({ files: [archivo], text: texto, title: `Receta ${r.numero}` });
          return;
        }
      }
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return; // canceló el menú de compartir
  }
  // 2) Computadora (o sin compartir archivos): WhatsApp con la receta escrita
  const numero = numeroWhatsApp(contexto?.telefono);
  window.open(
    `https://wa.me/${numero ?? ""}?text=${encodeURIComponent(texto)}`,
    "_blank",
    "noopener,noreferrer",
  );
  if (!numero) onToast("El paciente no tiene teléfono cargado: elegí el contacto en WhatsApp");
}

export function RecetasSec({ datos, cambiar, onToast, contexto }: PropsSeccion) {
  const { clinica: clinicaRx } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [repetirDe, setRepetirDe] = useState<RecetaPaciente | null>(null);
  const [verId, setVerId] = useState<number | null>(null);
  const [enviarId, setEnviarId] = useState<number | null>(null);
  const lista = [...datos.recetas].sort((a, b) =>
    `${b.fecha}${b.id}`.localeCompare(`${a.fecha}${a.id}`),
  );

  const recetaVista = datos.recetas.find((r) => r.id === verId) ?? null;
  const recetaEnvio = datos.recetas.find((r) => r.id === enviarId) ?? null;

  const marca = useMarca();
  const slug = useClinicaReal()?.slug ?? null;

  const cambiarEstado = (r: RecetaPaciente, estado: EstadoReceta) => {
    // TODO backend: PATCH /pacientes/:id/recetas/:recetaId { estado }
    cambiar("recetas", (prev) => prev.map((x) => (x.id === r.id ? { ...x, estado } : x)));
    onToast(`${r.numero}: ${estado.toLowerCase()}`);
    // Lo que ve la farmacia al escanear el QR (dispensada / anulada)
    if (r.verificacion) void actualizarEstadoVerificacion(slug, r, estado).catch(() => undefined);
  };

  // QR de verificación: cada receta emitida recibe su código al azar (una sola vez por receta)
  const pidiendoQr = useRef(new Set<number>());
  const asignarQr = async (r: RecetaPaciente, renovar = false) => {
    const codigo = await registrarVerificacion(slug, r, {
      paciente: contexto?.paciente,
      clinica: contexto?.clinica || clinicaRx?.nombre || marca.nombre,
      renovar,
    });
    cambiar("recetas", (prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, verificacion: codigo } : x)),
    );
    return codigo;
  };
  useEffect(() => {
    for (const r of datos.recetas) {
      if (r.verificacion || r.estado === "Borrador" || pidiendoQr.current.has(r.id)) continue;
      pidiendoQr.current.add(r.id);
      void asignarQr(r).catch(() => pidiendoQr.current.delete(r.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos.recetas, slug]);
  const cambiarQr = async (r: RecetaPaciente) => {
    try {
      await asignarQr(r, true);
      onToast(`${r.numero}: nuevo código QR. El anterior ya no sirve.`);
    } catch {
      onToast("No se pudo cambiar el código. Probá de nuevo.");
    }
  };
  const descargar = (r: RecetaPaciente) => {
    imprimirReceta(r, contexto, membreteHTML(marca, contexto?.clinica || "Clínica"));
    onToast(`${r.numero}: descargando la receta en PDF`);
  };

  return (
    <div className="space-y-3">
      <Encabezado
        icon={Pill}
        titulo="Receta digital"
        descripcion="Prescripciones emitidas al paciente, con medicamentos, posología e indicaciones."
        etiquetaBoton="Nueva receta digital"
        onAgregar={() => {
          setRepetirDe(null);
          setAbierto(true);
        }}
      />
      {lista.length === 0 ? (
        <EstadoVacio
          icon={Pill}
          titulo="Sin recetas digitales emitidas"
          texto="Cada receta pasa por estos estados:"
          chips={ESTADOS_RECETA}
        />
      ) : (
        <ul className="space-y-2.5">
          {lista.map((r) => (
            <li key={r.id} className={ITEM}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{r.numero}</p>
                  <span className="text-[11px] text-muted-foreground">
                    {formatearFecha(r.fecha)}
                  </span>
                  <Badge tono={TONO_RECETA[r.estado]}>{r.estado}</Badge>
                </div>
                <BotonBorrar
                  etiqueta="Eliminar receta"
                  onClick={() => {
                    // TODO backend: DELETE /pacientes/:id/recetas/:recetaId
                    cambiar("recetas", (prev) => prev.filter((x) => x.id !== r.id));
                    onToast("Receta eliminada");
                  }}
                />
              </div>

              <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                {r.profesional && <span>{r.profesional}</span>}
                {r.matricula && <span>Mat. {r.matricula}</span>}
                {r.vencimiento && <span>Válida hasta {formatearFecha(r.vencimiento)}</span>}
              </p>
              {r.diagnostico && (
                <p className="mt-0.5 text-xs text-muted-foreground">Diagnóstico: {r.diagnostico}</p>
              )}

              <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-background/70 text-xs">
                {r.medicamentos.map((m, i) => (
                  <li key={i} className="flex items-start justify-between gap-3 px-2.5 py-1.5">
                    <span className="min-w-0">
                      <span className="font-semibold">{m.nombre}</span>
                      {m.presentacion && (
                        <span className="text-muted-foreground"> · {m.presentacion}</span>
                      )}
                      {m.via && <span className="text-muted-foreground"> · {m.via}</span>}
                      <span className="mt-0.5 block text-muted-foreground">{m.posologia}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">× {m.cantidad}</span>
                  </li>
                ))}
              </ul>

              {r.indicaciones && (
                <p className="mt-1.5 text-xs italic text-muted-foreground">{r.indicaciones}</p>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5">
                <BotonMini icon={Eye} label="Ver receta" onClick={() => setVerId(r.id)} />
                {r.estado !== "Anulada" && (
                  <>
                    <BotonMini icon={Download} label="Descargar PDF" onClick={() => descargar(r)} />
                    <BotonMini
                      icon={Mail}
                      label="Enviar por correo"
                      onClick={() => setEnviarId(r.id)}
                    />
                    <BotonMini
                      icon={Copy}
                      label="Repetir"
                      onClick={() => {
                        setRepetirDe(r);
                        setAbierto(true);
                      }}
                    />
                    <BotonMini
                      icon={MessageCircle}
                      label="Enviar por WhatsApp"
                      onClick={() =>
                        void enviarRecetaWhatsApp(
                          r,
                          { ...contexto, clinica: contexto?.clinica || clinicaRx?.nombre || "" },
                          membreteHTML(marca, contexto?.clinica || "Clínica"),
                          onToast,
                        )
                      }
                    />
                  </>
                )}
                {r.estado === "Borrador" && (
                  <BotonMini
                    icon={Check}
                    label="Emitir"
                    onClick={() => cambiarEstado(r, "Emitida")}
                  />
                )}
                {r.verificacion && (r.estado === "Emitida" || r.estado === "Dispensada") && (
                  <BotonMini
                    icon={RefreshCw}
                    label="Cambiar QR"
                    onClick={() => void cambiarQr(r)}
                  />
                )}
                {r.estado === "Emitida" && (
                  <BotonMini
                    icon={Check}
                    label="Dispensada"
                    onClick={() => cambiarEstado(r, "Dispensada")}
                  />
                )}
                {(r.estado === "Borrador" || r.estado === "Emitida") && (
                  <BotonMini icon={X} label="Anular" onClick={() => cambiarEstado(r, "Anulada")} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {abierto && (
        <Modal
          title={repetirDe ? `Repetir receta ${repetirDe.numero}` : "Nueva receta digital"}
          onClose={() => setAbierto(false)}
        >
          {repetirDe && (
            <p className="mb-3 rounded-xl border border-primary/15 bg-primary/[0.04] px-3 py-2 text-xs text-muted-foreground">
              Se copiaron los medicamentos, el diagnóstico y las indicaciones de la receta del{" "}
              {formatearFecha(repetirDe.fecha)}. Revisalos y emití la nueva receta con la fecha de
              hoy.
            </p>
          )}
          <RecetaForm
            key={repetirDe?.id ?? "nueva"}
            repetirDe={repetirDe}
            alergias={datos.antecedentes?.alergias ?? []}
            antecedentes={datos.antecedentes}
            edad={edadDesde(contexto?.nacimiento)}
            recetasPrevias={datos.recetas}
            onCancel={() => setAbierto(false)}
            onSubmit={(nueva) => {
              // TODO backend: POST /pacientes/:id/recetas (el número y la firma digital los asigna el servidor)
              const siguiente =
                datos.recetas.reduce(
                  (max, r) => Math.max(max, Number(r.numero.replace(/\D/g, "")) || 0),
                  0,
                ) + 1;
              const numero = `RC-${String(siguiente).padStart(4, "0")}`;
              const id = Date.now();
              cambiar("recetas", (prev) => [
                ...prev,
                { ...nueva, id, numero, estado: "Borrador" as const },
              ]);
              setAbierto(false);
              setVerId(id);
              onToast(`Receta ${numero} creada`);
            }}
          />
        </Modal>
      )}

      {recetaVista && (
        <RecetaVisor
          receta={recetaVista}
          contexto={contexto}
          onClose={() => setVerId(null)}
          onImprimir={() => descargar(recetaVista)}
          onEnviar={() => {
            setVerId(null);
            setEnviarId(recetaVista.id);
          }}
          onWhatsApp={() =>
            void enviarRecetaWhatsApp(
              recetaVista,
              { ...contexto, clinica: contexto?.clinica || clinicaRx?.nombre || "" },
              membreteHTML(marca, contexto?.clinica || "Clínica"),
              onToast,
            )
          }
        />
      )}

      {recetaEnvio && (
        <Modal title={`Enviar ${recetaEnvio.numero} por correo`} onClose={() => setEnviarId(null)}>
          <EnviarRecetaForm
            receta={recetaEnvio}
            emailInicial={contexto?.email ?? ""}
            onCancel={() => setEnviarId(null)}
            onSubmit={async ({ email, asunto, mensaje }) => {
              const r = recetaEnvio;
              // En el demo (sin clínica real) no hay servidor que mande el correo.
              if (!slug && !demoMandaCorreos()) {
                setEnviarId(null);
                onToast(`${r.numero}: el envío por correo funciona en la clínica real`);
                return;
              }
              onToast(`${r.numero}: preparando el envío…`);
              const html = htmlReceta(
                r,
                contexto,
                membreteHTML(marca, contexto?.clinica || "Clínica"),
              );
              const blob = await pdfBlobDeHtml(html, "a5");
              if (!blob) {
                onToast("No se pudo generar el PDF de la receta. Probá de nuevo.");
                return;
              }
              const archivoBase64 = await blobABase64(blob);
              if (!slug) {
                // Demo: llega de verdad (con el PDF) al correo de quien prueba, tal cual le llega al paciente
                try {
                  const { llegaA } = await mandarPruebaDemo({
                    para: `${contexto?.paciente || "el paciente"} (${email})`,
                    asunto,
                    texto: mensaje || `Receta ${r.numero}`,
                    adjunto: {
                      nombre: `receta-${r.numero}.pdf`.replace(/[^\w .()-]/g, "-"),
                      base64: archivoBase64,
                    },
                  });
                  setEnviarId(null);
                  onToast(`${r.numero}: receta enviada. En esta prueba llega a ${llegaA}`);
                } catch (err) {
                  onToast(
                    err instanceof Error
                      ? `No se pudo enviar: ${err.message}`
                      : "No se pudo enviar la receta.",
                  );
                }
                return;
              }
              try {
                await pedirAClinica(slug, "POST", "/recetas/enviar", {
                  para: email,
                  asunto,
                  mensaje,
                  nombrePaciente: contexto?.paciente,
                  numeroReceta: r.numero,
                  nombreClinica: contexto?.clinica,
                  archivoNombre: `receta-${r.numero}.pdf`,
                  archivoBase64,
                });
                setEnviarId(null);
                onToast(`${r.numero}: receta enviada a ${email}`);
              } catch (err) {
                onToast(
                  err instanceof ErrorClinica
                    ? `No se pudo enviar: ${err.message}`
                    : "No se pudo enviar la receta. Probá de nuevo.",
                );
              }
            }}
          />
        </Modal>
      )}
    </div>
  );
}
