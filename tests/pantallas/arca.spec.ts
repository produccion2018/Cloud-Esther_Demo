import { expect, test, type Page, type Route } from "@playwright/test";
import { CLAVE_BUENA, SLUG, esperarLista, juntarErrores, servidorFalso } from "./servidor-falso";

/* Ubicación: tests/pantallas/arca.spec.ts

   Factura electrónica (Argentina): con la clínica conectada a ARCA la factura sale con el CAE que
   devuelve ARCA; sin conexión, queda como comprobante de prueba y la pantalla NO dice «autorizada».
   ARCA y el servidor se simulan dentro de la prueba. */

const PACIENTE = {
  id: 1,
  nombre: "Juan",
  apellido: "Pérez",
  documento: "30111222",
  fechaNacimiento: "1985-04-10",
  genero: "Masculino",
  email: "juan@correo.test",
  telefono: "",
  sucursal: "",
  obraSocial: "",
  afiliado: "",
  direccion: "",
  nota: "",
  estado: "Activo",
  foto: null,
};

type Arca = { servicio: boolean; verificado: boolean };
async function simularArca(page: Page, a: Arca) {
  const pedidos: { ruta: string; cuerpo: unknown }[] = [];
  const emisor = {
    cuit: "30712345671",
    puntoVenta: 3,
    condicion: "responsable_inscripto",
    razonSocial: "",
    verificado: a.verificado ? "2026-12-01T10:00:00Z" : null,
  };
  await page.route(`http://api.test/c/${SLUG}/fiscal/**`, async (route: Route) => {
    const ruta = new URL(route.request().url()).pathname.replace(`/c/${SLUG}`, "");
    let cuerpo: unknown = null;
    try {
      cuerpo = route.request().postDataJSON();
    } catch {
      cuerpo = null;
    }
    pedidos.push({ ruta, cuerpo });
    const json = (b: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
    if (ruta === "/fiscal/arca" && route.request().method() === "GET") {
      return json({
        servicio: a.servicio,
        ambiente: "homologacion",
        cuitCloudEsther: "20111111112",
        emisor,
      });
    }
    if (ruta === "/fiscal/arca" && route.request().method() === "PUT")
      return json({ ok: true, verificar: true });
    if (ruta === "/fiscal/arca/probar") {
      a.verificado = true;
      emisor.verificado = new Date().toISOString();
      return json({
        ok: true,
        servidores: true,
        ultimo: 41,
        tipo: "Factura B",
        ambiente: "homologacion",
      });
    }
    if (ruta === "/fiscal/arca/autorizar") {
      return json({
        tipo: "Factura B",
        puntoVenta: 3,
        numero: 42,
        fecha: "2026-12-05",
        cae: "76123456789012",
        caeVto: "2026-12-15",
        total: 15000,
        neto: 0,
        exento: 15000,
        iva: 0,
        observaciones: [],
        ambiente: "homologacion",
        cuit: "30712345671",
        tipoCbte: 6,
        docTipo: 96,
        docNro: "30111222",
      });
    }
    return route.fulfill({ status: 404, body: "" });
  });
  return pedidos;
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

async function emitirFactura(page: Page) {
  await page.goto("/demo/facturacion");
  await page.getByRole("button", { name: "Nuevo comprobante" }).first().click();
  const d = page.getByRole("dialog").last();
  await d.getByPlaceholder("Buscar por nombre o DNI").fill("Pérez");
  await d.getByText("Juan Pérez").first().click();
  await d.getByRole("button", { name: "Ítem libre" }).click();
  const fila = d.locator("tbody tr").first();
  await fila.locator("input").nth(0).fill("Consulta odontológica");
  await fila.locator("input[type=number]").nth(1).fill("15000");
  await d.getByRole("button", { name: "Emitir comprobante" }).click();
  return d;
}

test("con ARCA conectado, la factura sale con el CAE de ARCA y su número", async ({ page }) => {
  const errores = juntarErrores(page);
  const srv = await servidorFalso(page, { pacientes: { pacientes: [PACIENTE], activoId: null } });
  const pedidos = await simularArca(page, { servicio: true, verificado: true });
  await entrar(page);
  await emitirFactura(page);
  await expect(page.getByText(/autorizada por ARCA · CAE 76123456789012/)).toBeVisible();
  const autorizar = pedidos.find((p) => p.ruta === "/fiscal/arca/autorizar")?.cuerpo as {
    tipo: string;
    items: { precio: number }[];
    receptor: { documento: string; condicion: string };
  };
  expect(autorizar.tipo).toBe("Factura B");
  expect(autorizar.items[0]?.precio).toBe(15000);
  expect(autorizar.receptor).toMatchObject({
    documento: "30111222",
    condicion: "Consumidor Final",
  });
  // Se guardó con el número y el CAE que dio ARCA
  await expect
    .poll(() => {
      const c =
        (
          srv.datos.get("facturacion")?.datos as
            { comprobantes?: { numero: number; cae: string; arca?: unknown }[] } | undefined
        )?.comprobantes ?? [];
      return c.some((x) => x.numero === 42 && x.cae === "76123456789012" && !!x.arca);
    })
    .toBe(true);
  // El PDF lleva el QR oficial de ARCA con los datos del comprobante
  await page.evaluate(() => {
    const w = window as unknown as { __qr: string[]; btoa: (s: string) => string };
    w.__qr = [];
    const original = w.btoa.bind(window);
    w.btoa = (t: string) => {
      if (t.includes("codAut")) w.__qr.push(t);
      return original(t);
    };
  });
  const [descarga] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "PDF" }).first().click(),
  ]);
  expect(descarga.suggestedFilename()).toMatch(/\.pdf$/);
  const qr = await page.evaluate(() => (window as unknown as { __qr: string[] }).__qr);
  expect(qr.length).toBeGreaterThan(0);
  expect(JSON.parse(qr[0]!)).toMatchObject({
    ver: 1,
    cuit: 30712345671,
    ptoVta: 3,
    tipoCmp: 6,
    nroCmp: 42,
    importe: 15000,
    tipoDocRec: 96,
    nroDocRec: 30111222,
    tipoCodAut: "E",
    codAut: 76123456789012,
  });
  expect(errores).toEqual([]);
});

test("sin conexión con ARCA, el comprobante queda de prueba y no dice «autorizada»", async ({
  page,
}) => {
  const errores = juntarErrores(page);
  await servidorFalso(page, { pacientes: { pacientes: [PACIENTE], activoId: null } });
  const pedidos = await simularArca(page, { servicio: false, verificado: false });
  await entrar(page);
  await emitirFactura(page);
  await expect(
    page.getByText(/registrada como comprobante de prueba \(sin validez fiscal\)/),
  ).toBeVisible();
  await expect(page.getByText(/autorizada por/)).toHaveCount(0);
  expect(pedidos.some((p) => p.ruta === "/fiscal/arca/autorizar")).toBe(false);
  expect(errores).toEqual([]);
});

test("el Administrador carga sus datos y prueba la conexión con ARCA", async ({ page }) => {
  const errores = juntarErrores(page);
  await servidorFalso(page);
  const pedidos = await simularArca(page, { servicio: true, verificado: false });
  await entrar(page);
  await page.goto("/demo/facturacion");
  await page.getByRole("button", { name: "Datos fiscales" }).first().click();
  await expect(page.getByText("Factura electrónica con ARCA")).toBeVisible();
  await expect(page.getByText("Falta probar la conexión.")).toBeVisible();
  await expect(page.getByText("20-11111111-2")).toBeVisible(); // a quién delegar
  await page.getByRole("button", { name: "Guardar datos" }).click();
  await expect(page.getByText(/Datos guardados/)).toBeVisible();
  await page.getByRole("button", { name: "Probar conexión" }).click();
  await expect(page.getByText(/Conexión con ARCA funcionando\. Último Factura B/)).toBeVisible();
  await expect(page.getByText(/Conectada desde el/)).toBeVisible();
  const put = pedidos.find((p) => p.ruta === "/fiscal/arca" && p.cuerpo)?.cuerpo as {
    cuit: string;
    puntoVenta: number;
    condicion: string;
  };
  expect(put).toMatchObject({
    cuit: "30-71234567-1",
    puntoVenta: 3,
    condicion: "responsable_inscripto",
  });
  expect(errores).toEqual([]);
});
