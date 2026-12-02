import { expect, test } from "@playwright/test";
import { CLAVE_BUENA, SLUG, esperarLista, juntarErrores, servidorFalso } from "./servidor-falso";

const MIEMBRO = {
  id: "m-1",
  firstName: "Laura",
  lastName: "Gómez",
  email: "laura@sonrisa.com",
  phone: "",
  role: "odontologo",
  status: "activo",
  office: "",
  schedule: [],
};

test("edita el legajo de una persona del equipo y lo guarda", async ({ page }) => {
  const errores = juntarErrores(page);
  await servidorFalso(page, { equipo: { miembros: [MIEMBRO] } }, { plan: "PLUS" });
  await page.goto(`/c/${SLUG}`);
  await esperarLista(page, "#email");
  await expect(page.getByText("Clínica Sonrisa").first()).toBeVisible();
  await page.locator("#email").fill("ana@sonrisa.com");
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/demo/);
  await page.goto("/demo/rrhh");
  await expect(page.getByRole("heading", { name: "Recursos humanos" })).toBeVisible();
  await page.getByRole("button", { name: "Personas" }).nth(1).click();
  await page.getByText("Laura Gómez").first().click();
  await page.getByRole("button", { name: "Editar legajo" }).click();
  const legajo = page.getByRole("dialog", { name: "Legajo de Laura Gómez" });
  await expect(legajo).toBeVisible();
  await legajo.getByRole("button", { name: "Guardar legajo" }).click();
  // Se guarda y se cierra (antes la pantalla se rompía al guardar)
  await expect(legajo).toBeHidden();
  expect(errores).toEqual([]);
});
