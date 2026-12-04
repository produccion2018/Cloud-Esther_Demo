/* Ubicación: src/components/cloud-esther/ficha-paciente/profesionales.tsx

   Profesionales que atienden al paciente.
   Parte de la ficha del paciente (antes todo estaba en PacienteSecciones.tsx, de casi 13.000 líneas).
   Se movió tal cual, sin cambiar lo que hace. */
import { useState, type FormEvent } from "react";
import { HeartPulse } from "lucide-react";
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
} from "@/components/cloud-esther/ficha-paciente/comun";
import {
  type ProfesionalPaciente,
  ROLES_PROFESIONAL,
  type RolProfesional,
  formatearFecha,
  iniciales,
} from "@/components/cloud-esther/ficha-paciente/registros";

/* ───────────── Profesionales ───────────── */

export function ProfesionalForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (p: Omit<ProfesionalPaciente, "id">) => void;
  onCancel: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const [especialidad, setEspecialidad] = useState("");
  const [rol, setRol] = useState<RolProfesional>("Principal");
  const [desde, setDesde] = useState("");

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ nombre: nombre.trim(), especialidad: especialidad.trim(), rol, desde });
  };

  return (
    <form onSubmit={enviar} className="space-y-2.5">
      <Field label="Profesional *">
        <input
          autoFocus
          required
          list="dl-profesionales"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className={INPUT}
          placeholder="Nombre y apellido"
        />
      </Field>
      <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
        <Field label="Especialidad">
          <input
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value)}
            className={INPUT}
            placeholder="Ej: Odontología general"
          />
        </Field>
        <Field label="Rol">
          <SelectField
            value={rol}
            onChange={(v) => setRol(v as RolProfesional)}
            options={ROLES_PROFESIONAL}
          />
        </Field>
      </div>
      <Field label="Atiende desde">
        <input
          type="date"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
          className={INPUT}
        />
      </Field>
      <Acciones etiqueta="Agregar profesional" onCancel={onCancel} />
    </form>
  );
}

export function ProfesionalesSec({ datos, cambiar, onToast }: PropsSeccion) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="space-y-3">
      <Encabezado
        titulo="Profesionales"
        descripcion="Profesionales que atienden al paciente."
        etiquetaBoton="Agregar profesional"
        onAgregar={() => setAbierto(true)}
      />
      {datos.profesionales.length === 0 ? (
        <EstadoVacio
          icon={HeartPulse}
          titulo="Sin profesionales asignados"
          texto="Roles disponibles:"
          chips={ROLES_PROFESIONAL}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {datos.profesionales.map((p) => (
            <li key={p.id} className={`${ITEM} flex items-center gap-3`}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-[oklch(0.45_0.2_290)] text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25">
                {iniciales(p.nombre)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.nombre}</p>
                <p className="truncate text-xs text-muted-foreground">{p.especialidad || "—"}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge tono="primary">{p.rol}</Badge>
                  {p.desde && (
                    <span className="text-[11px] text-muted-foreground">
                      Desde {formatearFecha(p.desde)}
                    </span>
                  )}
                </div>
              </div>
              <BotonBorrar
                etiqueta="Quitar profesional"
                onClick={() => {
                  // TODO backend: DELETE /pacientes/:id/profesionales/:profesionalId
                  cambiar("profesionales", (prev) => prev.filter((x) => x.id !== p.id));
                  onToast("Profesional quitado");
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <Modal title="Agregar profesional" onClose={() => setAbierto(false)}>
          <ProfesionalForm
            onCancel={() => setAbierto(false)}
            onSubmit={(nuevo) => {
              // TODO backend: POST /pacientes/:id/profesionales
              cambiar("profesionales", (prev) => [...prev, { ...nuevo, id: Date.now() }]);
              setAbierto(false);
              onToast("Profesional agregado");
            }}
          />
        </Modal>
      )}
    </div>
  );
}
