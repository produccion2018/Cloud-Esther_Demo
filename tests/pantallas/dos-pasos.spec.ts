import { expect, test, type Route } from "@playwright/test";
import {
  ADMIN,
  CLAVE_BUENA,
  CODIGO_2FA,
  esperarLista,
  juntarErrores,
  servidorFalso,
} from "./servidor-falso";

/* Ubicación: tests/pantallas/dos-pasos.spec.ts

   Perdí o cambié el celular: desde la compu (Mi perfil) paso la verificación en dos pasos a un
   celular nuevo escaneando un QR nuevo, y me llevo los códigos de recuperación. */

test("Mi perfil: pasar la verificación en dos pasos a un celular nuevo desde la compu", async ({
  page,
}) => {
  const errores = juntarErrores(page);
  await servidorFalso(page);
  const pedidos: { ruta: string; cuerpo: unknown }[] = [];
  await page.route("http://api.test/admin/auth/2fa**", async (route: Route) => {
    const ruta = new URL(route.request().url()).pathname;
    if (
      ![
        "/admin/auth/2fa",
        "/admin/auth/2fa/celular-nuevo",
        "/admin/auth/2fa/celular-nuevo/confirmar",
        "/admin/auth/2fa/codigos-nuevos",
      ].includes(ruta)
    )
      return route.fallback();
    const cuerpo = route.request().method() === "GET" ? null : route.request().postDataJSON();
    pedidos.push({ ruta, cuerpo });
    const json = (status: number, b: unknown) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(b) });
    if (ruta === "/admin/auth/2fa")
      return json(200, { activa: true, desde: "2026-11-13T12:00:00Z", codigosRestantes: 6 });
    if (ruta === "/admin/auth/2fa/celular-nuevo") {
      if ((cuerpo as { clave: string }).clave !== CLAVE_BUENA)
        return route.fulfill({
          status: 401,
          contentType: "text/plain",
          body: "La contraseña no es correcta.",
        });
      return json(200, {
        secreto: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
        uri: "otpauth://totp/Cloud%20Esther:yo?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Cloud%20Esther",
      });
    }
    return json(200, {
      codigosRecuperacion: [
        "AAAA-1111",
        "BBBB-2222",
        "CCCC-3333",
        "DDDD-4444",
        "EEEE-5555",
        "FFFF-6666",
        "GGGG-7777",
        "HHHH-8888",
      ],
    });
  });

  await page.goto("/admin/login");
  await esperarLista(page, "#email");
  await page.locator("#email").fill(ADMIN.email);
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("#codigo").fill(CODIGO_2FA);
  await page.getByRole("button", { name: "Entrar al panel" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/cuenta");

  await expect(page.getByText("Verificación en dos pasos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pasar a un celular nuevo" }).click();
  await page.locator("#clave-2fa").fill("otra-clave");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("La contraseña no es correcta.")).toBeVisible();
  await page.locator("#clave-2fa").fill(CLAVE_BUENA);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByAltText("Código QR para el celular nuevo")).toBeVisible();
  await expect(page.getByText("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP")).toBeVisible();
  await page.locator("#codigo-celular-nuevo").fill("123456");
  await page.getByRole("button", { name: "Confirmar celular nuevo" }).click();
  await expect(
    page.getByText("Tus códigos de recuperación nuevos", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("AAAA-1111")).toBeVisible();
  const [descarga] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Descargar (.txt)" }).click(),
  ]);
  expect(descarga.suggestedFilename()).toBe("cloud-esther-codigos-de-recuperacion.txt");
  expect(pedidos.find((p) => p.ruta === "/admin/auth/2fa/celular-nuevo/confirmar")?.cuerpo).toEqual(
    { codigo: "123456" },
  );
  expect(errores).toEqual([]);
});
