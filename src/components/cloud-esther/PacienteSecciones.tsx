import { useEffect, useState } from "react";
import { storeAgenda } from "@/lib/cloud-esther/agenda-store";
import { PeriodontogramaSec } from "@/components/cloud-esther/pacientes/Periodontograma";
import { FichasEspecialidadSec } from "@/components/cloud-esther/pacientes/FichasEspecialidad";
import { Datalists } from "@/components/cloud-esther/ficha-paciente/comun";
import { CuentaSec } from "@/components/cloud-esther/ficha-paciente/cuenta";
import { DocumentosSec } from "@/components/cloud-esther/ficha-paciente/documentos";
import { EstudiosSec } from "@/components/cloud-esther/ficha-paciente/estudios";
import { HistoriaSec } from "@/components/cloud-esther/ficha-paciente/historia";
import { LaboratorioSec } from "@/components/cloud-esther/ficha-paciente/laboratorio";
import { PresupuestosSec } from "@/components/cloud-esther/ficha-paciente/presupuestos";
import { ProfesionalesSec } from "@/components/cloud-esther/ficha-paciente/profesionales";
import { RecetasSec } from "@/components/cloud-esther/ficha-paciente/recetas";
import {
  type Cambiar,
  type ContextoPaciente,
  type Registros,
  type SeccionRegistros,
} from "@/components/cloud-esther/ficha-paciente/registros";
import { ResumenPaciente } from "@/components/cloud-esther/ficha-paciente/resumen";
import { TratamientosSec } from "@/components/cloud-esther/ficha-paciente/tratamientos";
import { TurnosSec, turnoDeAgenda } from "@/components/cloud-esther/ficha-paciente/turnos";

/* La ficha está repartida en ficha-paciente/ (una parte por sección). Acá queda el componente
   principal y se re-exporta lo que usan otras pantallas, así nada más cambia de lugar. */
export {
  CATEGORIAS_ARCHIVO_LAB,
  DIAS_TRATAMIENTO_INCONCLUSO,
  ESTADOS_PRESUPUESTO,
  ETAPAS_PLAN,
  ETAPAS_PRUEBA_LAB,
  MOTIVOS_REPETICION_LAB,
  TIPOS_TRABAJO_LAB,
  cambiarRegistro,
  diasDesdeFecha,
  esImagenLab,
  laboratorioLlego,
  leerRegistros,
  storeRegistros,
  textoAvisoLaboratorio,
  textoReclamoLaboratorio,
  ultimaActividadTratamiento,
  unirRegistros,
  useRegistrosPacientes,
  useTodosLosRegistros,
} from "@/components/cloud-esther/ficha-paciente/registros";
export type {
  Antecedentes,
  ArchivoLaboratorio,
  Cambiar,
  ContextoPaciente,
  EstadoPresupuesto,
  LineaPresupuesto,
  Movimiento,
  OrdenEstudio,
  PresupuestoPaciente,
  PruebaLaboratorio,
  Registros,
  RepeticionLaboratorio,
  SeccionRegistros,
  SeguimientoPresupuesto,
  TrabajoLaboratorio,
  TratamientoPaciente,
} from "@/components/cloud-esther/ficha-paciente/registros";
export { NotaVozRecorder } from "@/components/cloud-esther/ficha-paciente/historia";
export { DIAS_ORDEN_PENDIENTE } from "@/components/cloud-esther/ficha-paciente/estudios";

/* ───────────── Componente principal ───────────── */

export function SeccionPaciente({
  seccion,
  datos,
  cambiar,
  onToast,
  contexto,
}: {
  seccion: SeccionRegistros;
  datos: Registros;
  cambiar: Cambiar;
  onToast: (msg: string) => void;
  contexto?: ContextoPaciente | undefined;
}) {
  const [seccionActiva, setSeccionActiva] = useState<SeccionRegistros>(seccion);
  useEffect(() => setSeccionActiva(seccion), [seccion]);
  // Los turnos del paciente salen de la Agenda de la empresa (resumen, timeline, alertas y pestaña Turnos).
  const { turnos: turnosAgenda } = storeAgenda.usar();
  const datosConAgenda: Registros = {
    ...datos,
    turnos: turnosAgenda.filter((t) => t.paciente === contexto?.paciente).map(turnoDeAgenda),
  };
  const props = { datos: datosConAgenda, cambiar, onToast, contexto, onSeccion: setSeccionActiva };
  return (
    <div
      data-ficha
      className="relative isolate overflow-hidden rounded-[30px] border border-primary/10 bg-gradient-to-b from-[#fbfaff] via-background to-background p-2.5 shadow-[0_18px_50px_-34px_rgba(124,58,237,0.32)] sm:p-4"
    >
      {/* Fondo visual del módulo Paciente: suave, clínico y alineado al lenguaje violeta del SaaS. */}
      <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-primary/[0.07] blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-12 size-80 rounded-full bg-primary/[0.055] blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-10rem] left-1/2 size-96 -translate-x-1/2 rounded-full bg-primary/[0.035] blur-3xl" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(124,58,237,0.055) 1px, transparent 0)",
          backgroundSize: "24px 24px",
          maskImage: "linear-gradient(to bottom, black 0%, black 58%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 58%, transparent 100%)",
        }}
      />

      {/* @container: las grillas de la ficha se acomodan al ancho real de la ficha (que en la
          carpeta del paciente es más angosta que la pantalla), no al de la ventana. */}
      <div className="@container relative z-10">
        <Datalists />
        <ResumenPaciente datos={datosConAgenda} contexto={contexto} onSeccion={setSeccionActiva} />
        <div id="seccion-ficha" className="scroll-mt-4" />

        {seccionActiva === "historia" && <HistoriaSec {...props} />}
        {seccionActiva === "tratamientos" && <TratamientosSec {...props} />}
        {seccionActiva === "documentos" && <DocumentosSec {...props} />}
        {seccionActiva === "recetas" && <RecetasSec {...props} />}
        {seccionActiva === "estudios" && <EstudiosSec {...props} />}
        {seccionActiva === "presupuestos" && <PresupuestosSec {...props} />}
        {seccionActiva === "turnos" && <TurnosSec {...props} />}
        {seccionActiva === "cuenta" && <CuentaSec {...props} />}
        {seccionActiva === "profesionales" && <ProfesionalesSec {...props} />}
        {seccionActiva === "laboratorio" && <LaboratorioSec {...props} />}
        {seccionActiva === "periodontograma" && <PeriodontogramaSec {...props} />}
        {seccionActiva === "especialidades" && <FichasEspecialidadSec {...props} />}
      </div>
    </div>
  );
}
