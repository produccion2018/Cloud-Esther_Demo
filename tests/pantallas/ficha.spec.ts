import { expect, test, type Page } from "@playwright/test";
import { CLAVE_BUENA, SLUG, esperarLista, juntarErrores, servidorFalso } from "./servidor-falso";

/* Ubicación: tests/pantallas/ficha.spec.ts

   Ficha del paciente (el archivo más grande de la app): recorre cada sección (historia, tratamientos,
   recetas, estudios, laboratorio, cuenta, turnos…), abre los formularios de «nuevo» y los cierra.
   Sirve de red de seguridad para ordenar el código por dentro: si algo se rompe, esta prueba falla. */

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

async function entrar(page: Page) {
  await page.goto(`/c/${SLUG}`);
  await esperarLista(page, "#email");
  await expect(page.getByText("Clínica Sonrisa").first()).toBeVisible();
  await page.locator("#email").fill("ana@sonrisa.com");
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/demo/);
}

/** Abre (y cierra) cada formulario de «Nuevo / Nueva / Agregar» que se vea en la ficha. */
async function abrirFormularios(page: Page): Promise<number> {
  const botones = page
    .locator("[data-ficha] button")
    .filter({ hasText: /^\s*(\+\s*)?(Nuev[oa]|Agregar)\b/ });
  const total = await botones.count();
  let abiertos = 0;
  for (let i = 0; i < total; i++) {
    const b = botones.nth(i);
    if (!(await b.isVisible()) || !(await b.isEnabled())) continue;
    await b.click();
    const dialogo = page.getByRole("dialog").last();
    if (await dialogo.isVisible({ timeout: 3_000 }).catch(() => false)) {
      abiertos++;
      await page.keyboard.press("Escape");
      if (await dialogo.isVisible().catch(() => false)) {
        await dialogo
          .getByRole("button", { name: /Cancelar|Cerrar/ })
          .first()
          .click()
          .catch(() => undefined);
      }
    }
  }
  return abiertos;
}

const SECCIONES: { ruta: string; titulo: RegExp }[] = [
  { ruta: "/demo/historia", titulo: /Historia clínica/ },
  { ruta: "/demo/tratamientos", titulo: /Tratamientos/ },
  { ruta: "/demo/recetas", titulo: /Receta/ },
  { ruta: "/demo/estudios", titulo: /Estudios/ },
  { ruta: "/demo/laboratorio", titulo: /Laboratorio/ },
];

test("recorre las secciones de la ficha del paciente y abre sus formularios sin errores", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errores = juntarErrores(page);
  await servidorFalso(page, { pacientes: { pacientes: [PACIENTE], activoId: 1 } });
  await entrar(page);

  let formularios = 0;
  for (const s of SECCIONES) {
    await page.goto(s.ruta);
    await page
      .getByRole("button", { name: /Juan Pérez/ })
      .first()
      .click();
    const ficha = page.locator("[data-ficha]");
    await expect(ficha).toBeVisible();
    await expect(ficha.getByRole("heading", { name: s.titulo }).first()).toBeVisible();
    formularios += await abrirFormularios(page);
  }

  // Las tarjetas del resumen llevan a otras secciones (cuenta corriente, turnos, estudios, fotos)
  await page.goto("/demo/historia");
  await page
    .getByRole("button", { name: /Juan Pérez/ })
    .first()
    .click();
  for (const tarjeta of ["Saldo", "Próximo turno", "Fotografías"]) {
    const t = page.locator("[data-ficha]").getByText(tarjeta, { exact: true }).first();
    if (await t.isVisible().catch(() => false)) {
      await t.click();
      formularios += await abrirFormularios(page);
    }
  }

  expect(formularios).toBeGreaterThan(5);
  expect(errores).toEqual([]);
});
