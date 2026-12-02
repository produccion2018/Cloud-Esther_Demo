import { expect, test, type Page } from "@playwright/test";
import { CLAVE_BUENA, SLUG, esperarLista, juntarErrores, servidorFalso } from "./servidor-falso";

/* Ubicación: tests/pantallas/agenda.spec.ts

   Agenda de una clínica: dar un turno a un paciente, que quede guardado en el servidor
   y que siga ahí al volver a abrir la página. Los datos son inventados y viven solo en la prueba. */

const PACIENTE = {
  id: 1,
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30111222",
  fechaNacimiento: "1985-04-10",
  genero: "Masculino",
  email: "juan@correo.test",
  telefono: "+54 9 11 5555-0000",
  sucursal: "",
  obraSocial: "",
  afiliado: "",
  direccion: "",
  nota: "",
  estado: "Activo",
  foto: null,
};

// Un día hábil que no sea hoy (así el turno nunca queda «en el pasado»)
function proximoDiaHabil(): string {
  const d = new Date();
  do d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function entrar(page: Page) {
  await page.goto(`/c/${SLUG}`);
  await esperarLista(page, "#email");
  await expect(page.getByText("Clínica Sonrisa").first()).toBeVisible();
  await page.locator("#email").fill("ana@sonrisa.com");
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/demo/);
}

test("da un turno, se guarda en el servidor y sigue ahí al volver a entrar", async ({ page }) => {
  const errores = juntarErrores(page);
  const srv = await servidorFalso(page, { pacientes: { pacientes: [PACIENTE], activoId: null } });
  await entrar(page);

  await page.goto("/demo/agenda");
  await expect(page.getByRole("heading", { name: "Agenda y turnos" })).toBeVisible();
  await page.locator("button", { hasText: "Nuevo turno" }).first().click();
  const dialogo = page.getByRole("dialog");
  await expect(
    dialogo.getByText("Asigná paciente, odontólogo, consultorio y horario."),
  ).toBeVisible();

  // El buscador sugiere los pacientes cargados; se elige escribiendo el nombre completo
  await dialogo.getByPlaceholder("Buscar paciente por nombre o documento").fill("Juan Pérez");
  const fecha = proximoDiaHabil();
  await dialogo.locator("input[type=date]").fill(fecha);
  await dialogo.locator("input[type=time]").fill("10:00");
  await dialogo.getByRole("button", { name: "Crear turno" }).click();
  await expect(dialogo).toBeHidden();

  // Quedó guardado en el servidor, con el paciente, el día y la hora elegidos
  await expect
    .poll(() => {
      const turnos =
        (
          srv.datos.get("agenda")?.datos as
            { turnos?: { paciente?: string; fecha?: string; hora?: string }[] } | undefined
        )?.turnos ?? [];
      return turnos.some(
        (t) => t.fecha === fecha && t.hora === "10:00" && /Juan/.test(t.paciente ?? ""),
      );
    })
    .toBe(true);

  // Al volver a abrir la agenda (otro día, otra computadora) el turno sigue ahí
  await page.reload();
  await page
    .locator("button", { hasText: "Turnos" })
    .filter({ hasNotText: "online" })
    .first()
    .click();
  await expect(page.getByText("Juan Pérez").first()).toBeVisible();
  expect(errores).toEqual([]);
});
