import { expect, test, type Route } from "@playwright/test";
import {
  ADMIN,
  CLAVE_BUENA,
  CODIGO_2FA,
  SLUG,
  esperarLista,
  juntarErrores,
  servidorFalso,
} from "./servidor-falso";

/* Ubicación: tests/pantallas/conexiones.spec.ts

   1) La clínica conecta su WhatsApp con el botón de Meta: se abre la ventana oficial (acá simulada),
      Meta devuelve el código y el número, y el servidor termina la conexión. La clínica no copia llaves.
   2) El Dueño carga, desde Soporte técnico › Conexiones, el certificado de ARCA (pedido → certificado)
      y la app de Meta. */

const ESTADO_AUTO = {
  habilitado: true,
  nivel: "completo",
  eventosBasicos: [],
  ia: { habilitada: true, conLlave: true },
  whatsapp: {
    conectado: false,
    phoneId: "",
    numero: "",
    token: "",
    appSecret: "",
    plantilla: "",
    idioma: "es",
    webhook: "http://api.test/webhooks/whatsapp/sonrisa",
    verifyToken: "vt",
    registroIntegrado: { appId: "1234567", configId: "7654321" },
  },
  n8n: {
    eventosUrl: "",
    webhookAcciones: "http://api.test/webhooks/automatizacion/sonrisa",
    secreto: "s",
  },
  agente: { activo: false },
  correo: { estado: "prueba" },
  cuidado: { desde: "09:00", hasta: "20:00", domingos: false, maxPorDia: 1 },
  flujosActivos: 0,
};

test("la clínica conecta su WhatsApp con el botón de Meta, sin copiar llaves", async ({ page }) => {
  const errores = juntarErrores(page);
  await servidorFalso(page, undefined, { plan: "ENTERPRISE" });
  const registros: unknown[] = [];
  await page.route(`http://api.test/c/${SLUG}/automatizaciones/**`, async (route: Route) => {
    const ruta = new URL(route.request().url()).pathname.replace(`/c/${SLUG}`, "");
    const json = (b: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
    if (ruta === "/automatizaciones/estado") return json(ESTADO_AUTO);
    if (ruta === "/automatizaciones/whatsapp/registro") {
      registros.push(route.request().postDataJSON());
      return json({
        ...ESTADO_AUTO,
        whatsapp: {
          ...ESTADO_AUTO.whatsapp,
          conectado: true,
          phoneId: "111222333",
          numero: "+54 9 11 4444-5555 · Clínica Sonrisa",
          token: "••••ueno",
          plantilla: "aviso_clinica",
        },
        plantillaCreada: true,
      });
    }
    return route.fallback();
  });
  // La ventana de Meta (simulada): devuelve el código y, por mensaje aparte, el número elegido
  await page.addInitScript(() => {
    const w = window as unknown as { FB: unknown; __opcionesMeta?: unknown };
    w.FB = {
      init() {},
      login(cb: (r: unknown) => void, opciones: unknown) {
        w.__opcionesMeta = opciones;
        setTimeout(() => {
          window.dispatchEvent(
            new MessageEvent("message", {
              origin: "https://www.facebook.com",
              data: JSON.stringify({
                type: "WA_EMBEDDED_SIGNUP",
                event: "FINISH",
                data: { phone_number_id: "111222333", waba_id: "444555666" },
              }),
            }),
          );
          cb({ authResponse: { code: "CODIGO-DE-META-123" } });
        }, 100);
      },
    };
  });

  await page.goto(`/c/${SLUG}`);
  await esperarLista(page, "#email");
  await page.locator("#email").fill("ana@sonrisa.com");
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.locator("form button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/demo/);
  await page.goto("/demo/automatizaciones");
  await page.getByRole("button", { name: "Conexión" }).first().click();
  await expect(page.getByText("Conectá el WhatsApp de tu clínica en 2 minutos")).toBeVisible();
  // Lo manual queda guardado como «avanzado»
  await expect(
    page.getByText("Conexión manual (avanzado: con tu propia app de Meta)"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Conectar WhatsApp" }).click();
  await expect(page.getByText("¡Listo! WhatsApp quedó conectado")).toBeVisible();
  expect(registros).toEqual([
    { code: "CODIGO-DE-META-123", phoneId: "111222333", wabaId: "444555666" },
  ]);
  const opciones = await page.evaluate(
    () => (window as unknown as { __opcionesMeta: Record<string, unknown> }).__opcionesMeta,
  );
  expect(opciones).toMatchObject({
    config_id: "7654321",
    response_type: "code",
    override_default_response_type: true,
  });
  await expect(page.getByText("Tu WhatsApp quedó conectado con Meta")).toBeVisible();
  await expect(page.getByText(/Conectado · \+54 9 11 4444-5555/)).toBeVisible();
  expect(errores).toEqual([]);
});

test("el Dueño carga el certificado de ARCA y la app de Meta desde Soporte › Conexiones", async ({
  page,
}) => {
  const errores = juntarErrores(page);
  await servidorFalso(page);
  const amb = {
    csr: null as string | null,
    generado: null as string | null,
    certificado: false,
    vence: null as string | null,
    sujeto: null as string | null,
  };
  const estado = {
    arca: {
      datos: null as null | {
        cuit: string;
        organizacion: string;
        alias: string;
        activo: string;
        ambientes: Record<string, typeof amb>;
      },
      enUso: "ninguno",
      ambienteEnUso: null as string | null,
      cuitEnUso: null as string | null,
    },
    meta: {
      configurada: false,
      appId: "",
      configId: "",
      secreto: "",
      verifyToken: "",
      webhookUrl: "",
    },
  };
  const pedidos: { ruta: string; cuerpo: unknown }[] = [];
  await page.route("http://api.test/admin/sistema**", (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        new URL(route.request().url()).pathname === "/admin/sistema"
          ? { revisado: new Date().toISOString(), general: "ok", chequeos: [] }
          : [],
      ),
    }),
  );
  await page.route("http://api.test/admin/conexiones**", async (route: Route) => {
    const ruta = new URL(route.request().url()).pathname;
    const cuerpo =
      route.request().method() === "GET"
        ? null
        : (route.request().postDataJSON() as Record<string, string>);
    pedidos.push({ ruta, cuerpo });
    const json = (b: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
    if (ruta === "/admin/conexiones/arca" && cuerpo) {
      estado.arca.datos = {
        cuit: cuerpo["cuit"]!.replace(/\D/g, ""),
        organizacion: cuerpo["organizacion"]!,
        alias: cuerpo["alias"]!,
        activo: "homologacion",
        ambientes: { homologacion: { ...amb }, produccion: { ...amb } },
      };
    }
    if (ruta === "/admin/conexiones/arca/pedido") {
      estado.arca.datos!.ambientes["homologacion"] = {
        ...amb,
        csr: "-----BEGIN CERTIFICATE REQUEST-----\nMIIC…\n-----END CERTIFICATE REQUEST-----\n",
        generado: new Date().toISOString(),
      };
    }
    if (ruta === "/admin/conexiones/arca/certificado") {
      estado.arca.datos!.ambientes["homologacion"] = {
        ...amb,
        certificado: true,
        vence: "2028-12-05T00:00:00Z",
        sujeto: "CN=cloudesther",
      };
      Object.assign(estado.arca, {
        enUso: "panel",
        ambienteEnUso: "homologacion",
        cuitEnUso: estado.arca.datos!.cuit,
      });
    }
    if (ruta === "/admin/conexiones/meta" && cuerpo) {
      estado.meta = {
        configurada: true,
        appId: cuerpo["appId"]!,
        configId: cuerpo["configId"]!,
        secreto: "••••ueno",
        verifyToken: "token-verif-123",
        webhookUrl: "http://api.test/webhooks/whatsapp",
      };
    }
    return json(estado);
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
  await page.getByRole("tab", { name: "Conexiones" }).click();

  // ARCA: datos → pedido → certificado
  await expect(
    page.getByText("Sin conectar: las clínicas emiten comprobantes de prueba"),
  ).toBeVisible();
  await page.getByPlaceholder("20-12345678-9").fill("20-12345678-6");
  await page.getByLabel("Nombre o razón social").fill("Mauro Pinto");
  await page.getByRole("button", { name: "Guardar datos" }).click();
  await page.getByRole("button", { name: "Generar pedido" }).click();
  await expect(page.getByRole("button", { name: "Descargar pedido (.csr)" })).toBeVisible();
  await expect(page.getByText(/WSASS/)).toBeVisible();
  await page
    .getByPlaceholder(/BEGIN CERTIFICATE/)
    .fill("-----BEGIN CERTIFICATE-----\n" + "A".repeat(120) + "\n-----END CERTIFICATE-----");
  await page.getByRole("button", { name: "Subir certificado" }).click();
  await expect(page.getByText(/Cargado · vence el/)).toBeVisible();
  await expect(page.getByText("Conectado · pruebas (homologación)")).toBeVisible();
  expect(pedidos.find((p) => p.ruta === "/admin/conexiones/arca")?.cuerpo).toMatchObject({
    cuit: "20-12345678-6",
    organizacion: "Mauro Pinto",
    alias: "cloudesther",
  });

  // Meta: la app de Cloud Esther → aparece el webhook para cargar en Meta
  await page.getByLabel("App ID").fill("1234567");
  await page.getByLabel("ID de configuración").fill("7654321");
  await page.getByLabel("Clave secreta de la app").fill("secreto-bueno");
  await page.getByRole("button", { name: "Guardar y probar con Meta" }).click();
  await expect(page.getByRole("textbox", { name: "URL del webhook" })).toHaveValue(
    "http://api.test/webhooks/whatsapp",
  );
  await expect(page.getByRole("textbox", { name: "Token de verificación" })).toHaveValue(
    "token-verif-123",
  );
  expect(errores).toEqual([]);
});

test("el manual del equipo de soporte se abre, se busca y muestra los casos comunes", async ({
  page,
}) => {
  const errores = juntarErrores(page);
  await servidorFalso(page);
  await page.route("http://api.test/admin/sistema**", (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        new URL(route.request().url()).pathname === "/admin/sistema"
          ? { revisado: new Date().toISOString(), general: "ok", chequeos: [] }
          : [],
      ),
    }),
  );
  await page.goto("/admin/login");
  await esperarLista(page, "#email");
  await page.locator("#email").fill(ADMIN.email);
  await page.locator("#clave").fill(CLAVE_BUENA);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("#codigo").fill(CODIGO_2FA);
  await page.getByRole("button", { name: "Entrar al panel" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/soporte");
  await page.getByRole("tab", { name: "Manual del equipo" }).click();
  await expect(page.getByText("Manual del equipo de soporte")).toBeVisible();
  await expect(page.getByText("1. Para qué está soporte técnico")).toBeVisible();
  await page.getByRole("button", { name: /3\. Cómo atender un ticket/ }).click();
  await expect(page.getByText("Abrí la «Ficha de clínica»", { exact: false })).toBeVisible();
  await page.getByLabel("Buscar en el manual").fill("whatsapp");
  await expect(page.getByText("WhatsApp no manda los recordatorios")).toBeVisible();
  await expect(page.getByText("2. Tu rutina del día")).toHaveCount(0);
  await page.getByLabel("Buscar en el manual").fill("algo que no existe");
  await expect(page.getByText(/No hay nada en el manual/)).toBeVisible();
  await page.getByLabel("Buscar en el manual").fill("");
  expect(errores).toEqual([]);
});
