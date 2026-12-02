import { expect, test } from "@playwright/test";
import {
  ADMIN,
  CLAVE_BUENA,
  CODIGO_2FA,
  SLUG,
  esperarLista,
  juntarErrores,
  servidorFalso,
} from "./servidor-falso";

/* Ubicación: tests/pantallas/acceso.spec.ts

   Ingreso y cambio de contraseña, en pantalla y como lo haría una persona:
   el panel interno de Cloud Esther (/admin) y la app de una clínica (/c/<slug>). */

const NUEVA = "Otra-Clave-Segura-77!";

test.describe("Panel interno (/admin)", () => {
  test("ingresa con contraseña y código de verificación; con la contraseña mal, no", async ({
    page,
  }) => {
    const errores = juntarErrores(page);
    const srv = await servidorFalso(page);
    await page.goto("/admin/login");
    await esperarLista(page, "#email");

    await page.locator("#email").fill(ADMIN.email);
    await page.locator("#clave").fill("Clave-Equivocada-1");
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByText("El correo o la contraseña no son correctos.")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);

    await page.locator("#clave").fill(CLAVE_BUENA);
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.locator("#codigo").fill(CODIGO_2FA);
    await page.getByRole("button", { name: "Entrar al panel" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    expect(srv.pedidos.some((p) => p.ruta === "/admin/auth/2fa/codigo")).toBe(true);
    expect(errores).toEqual([]);
  });

  test("cambia la contraseña: avisa los errores y guarda la nueva", async ({ page }) => {
    const errores = juntarErrores(page);
    const srv = await servidorFalso(page);
    await page.goto("/admin/login");
    await esperarLista(page, "#email");
    await page.locator("#email").fill(ADMIN.email);
    await page.locator("#clave").fill(CLAVE_BUENA);
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.locator("#codigo").fill(CODIGO_2FA);
    await page.getByRole("button", { name: "Entrar al panel" }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto("/admin/cuenta");
    await esperarLista(page, "#actual");
    const cambiar = page.getByRole("button", { name: "Cambiar contraseña" });

    // Las nuevas no coinciden: no se manda nada
    await page.locator("#actual").fill(CLAVE_BUENA);
    await page.locator("#nueva").fill(NUEVA);
    await page.locator("#repetir").fill(`${NUEVA}x`);
    await cambiar.click();
    await expect(page.getByText("Las contraseñas nuevas no coinciden.")).toBeVisible();
    expect(srv.pedidos.some((p) => p.ruta === "/admin/auth/cambiar-clave")).toBe(false);

    // La actual está mal: lo dice el servidor y se muestra
    await page.locator("#actual").fill("Clave-Equivocada-1");
    await page.locator("#repetir").fill(NUEVA);
    await cambiar.click();
    await expect(page.getByText("La contraseña actual no es correcta.")).toBeVisible();
    expect(srv.clave).toBe(CLAVE_BUENA);

    // Todo bien: queda guardada
    await page.locator("#actual").fill(CLAVE_BUENA);
    await cambiar.click();
    await expect(page.getByText("Contraseña actualizada")).toBeVisible();
    expect(srv.clave).toBe(NUEVA);
    expect(
      srv.pedidos.find(
        (p) =>
          p.ruta === "/admin/auth/cambiar-clave" &&
          (p.cuerpo as { actual: string }).actual === CLAVE_BUENA,
      )?.cuerpo,
    ).toEqual({
      actual: CLAVE_BUENA,
      nueva: NUEVA,
    });
    expect(errores).toEqual([]);
  });
});

test.describe("App de la clínica (/c/<slug>)", () => {
  test("ingresa con su correo y contraseña; con la contraseña mal, no", async ({ page }) => {
    const errores = juntarErrores(page);
    await servidorFalso(page);
    await page.goto(`/c/${SLUG}`);
    await esperarLista(page, "#email");
    await expect(page.getByText("Clínica Sonrisa").first()).toBeVisible();

    await page.locator("#email").fill("ana@sonrisa.com");
    await page.locator("#clave").fill("Clave-Equivocada-1");
    await page.locator("form button[type=submit]").first().click();
    await expect(page.getByText("El correo o la contraseña no son correctos.")).toBeVisible();

    await page.locator("#clave").fill(CLAVE_BUENA);
    await page.locator("form button[type=submit]").first().click();
    await expect(page).toHaveURL(/\/demo/);
    await expect(page.getByText("Ana Díaz").first()).toBeVisible();
    expect(errores).toEqual([]);
  });

  test("cambia su contraseña desde Mi cuenta", async ({ page }) => {
    const errores = juntarErrores(page);
    const srv = await servidorFalso(page);
    await page.goto(`/c/${SLUG}`);
    await esperarLista(page, "#email");
    // El nombre llega del servidor: recién ahí la pantalla está lista para usarse
    await expect(page.getByText("Clínica Sonrisa").first()).toBeVisible();
    await page.locator("#email").fill("ana@sonrisa.com");
    await page.locator("#clave").fill(CLAVE_BUENA);
    await page.locator("form button[type=submit]").first().click();
    await expect(page).toHaveURL(/\/demo/);

    await page.goto("/demo/mi-cuenta");
    await esperarLista(page, "#actual");
    await expect(page.getByText("Cambiar mi contraseña")).toBeVisible();
    await page.locator("#actual").fill("Clave-Equivocada-1");
    await page.locator("#nueva").fill(NUEVA);
    await page.locator("#repetir").fill(NUEVA);
    const boton = page
      .locator("form", { has: page.locator("#repetir") })
      .locator("button[type=submit]");
    await boton.click();
    await expect(page.getByText("La contraseña actual no es correcta.")).toBeVisible();
    expect(srv.clave).toBe(CLAVE_BUENA);

    await page.locator("#actual").fill(CLAVE_BUENA);
    await boton.click();
    await expect(page.getByText(/Contraseña cambiada/)).toBeVisible();
    expect(srv.clave).toBe(NUEVA);
    expect(errores).toEqual([]);
  });
});
