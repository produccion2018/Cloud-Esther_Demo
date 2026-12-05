import { expect, test } from "@playwright/test";
import {
  ADMIN,
  CLAVE_BUENA,
  CODIGO_2FA,
  esperarLista,
  juntarErrores,
  servidorFalso,
} from "./servidor-falso";

/* Ubicación: tests/pantallas/respaldos.spec.ts

   Estado del sistema → Respaldos de la base: el equipo hace un respaldo completo con un botón
   y queda en la lista (además del automático de todos los días). */

test("el equipo hace un respaldo de la base con «Respaldar ahora» y aparece en la lista", async ({
  page,
}) => {
  const errores = juntarErrores(page);
  const srv = await servidorFalso(page);
  const respaldos: Record<string, string>[] = [];
  await page.route("http://api.test/admin/sistema**", async (route) => {
    const ruta = new URL(route.request().url()).pathname;
    const metodo = route.request().method();
    srv.pedidos.push({ metodo, ruta, cuerpo: null });
    const json = (d: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(d) });
    if (ruta === "/admin/sistema")
      return json({ revisado: new Date().toISOString(), general: "ok", chequeos: [] });
    if (ruta === "/admin/sistema/respaldos") return json(respaldos);
    if (ruta === "/admin/sistema/respaldos/ahora" && metodo === "POST") {
      await new Promise((r) => setTimeout(r, 300));
      respaldos.unshift({
        id: "r1",
        fecha: new Date().toISOString(),
        donde: "Cloudinary · respaldos/2026-12-05-0600 (1 parte, 320 KB)",
        nota: "Manual · comprobado · 1.234 filas en 80 tablas",
        quien: ADMIN.nombre,
        anotado: new Date().toISOString(),
      });
      return json({
        carpeta: "2026-12-05-0600",
        partes: 1,
        bytes: 327680,
        filas: 1234,
        tablas: 80,
        borrados: 0,
      });
    }
    return route.fallback();
  });

  await page.goto("/admin/login");
  await esperarLista(page, "#email");
  await page.locator("#email").fill(ADMIN.email);
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("#codigo").fill(CODIGO_2FA);
  await page.getByRole("button", { name: "Entrar al panel" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/soporte");
  await page.getByRole("tab", { name: /Estado del sistema/ }).click();
  await expect(page.getByText("Todavía no hay respaldos anotados")).toBeVisible();
  await page.getByRole("button", { name: "Respaldar ahora" }).click();
  await expect(page.getByText("Respaldo hecho y comprobado")).toBeVisible();
  await expect(page.getByText("Manual · comprobado · 1.234 filas en 80 tablas")).toBeVisible();
  expect(srv.pedidos.filter((p) => p.ruta === "/admin/sistema/respaldos/ahora")).toHaveLength(1);
  // Anotar a mano sigue como antes
  await expect(page.getByRole("button", { name: "Anotar respaldo" }).first()).toBeVisible();
  expect(errores).toEqual([]);
});
