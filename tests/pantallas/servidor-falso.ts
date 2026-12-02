import type { Page, Route } from "@playwright/test";

/* Ubicación: tests/pantallas/servidor-falso.ts

   Servidor SIMULADO para las pruebas de pantalla: responde como el servidor de Cloud Esther
   (mismas direcciones y mismos datos), pero todo vive en memoria y se borra al terminar.
   Nunca se conecta a nada real. Cada prueba puede ver qué pidió la app (pedidos) y qué guardó (datos). */

export const CLAVE_BUENA = "Clave-Buena-2026!";
export const CODIGO_2FA = "123456";
export const SLUG = "sonrisa";

export const ADMIN = {
  id: "admin-1",
  nombre: "Mauro Pinto",
  email: "mauro@cloudesther.com",
  telefono: "",
  rol: "owner",
  activo: true,
  ultimoAcceso: null,
  creado: "2026-01-01T00:00:00.000Z",
};

const USUARIO_CLINICA = {
  id: "u-1",
  nombre: "Ana Díaz",
  email: "ana@sonrisa.com",
  rol: "admin",
  rolNombre: "Administrador/a",
};
const SESION_CLINICA = {
  token: "t".repeat(40),
  usuario: USUARIO_CLINICA,
  clinica: { nombre: "Clínica Sonrisa", slug: SLUG, plan: "PRO", modulos: [], pais: "AR" },
};

export type Pedido = { metodo: string; ruta: string; cuerpo: unknown };

export type ServidorFalso = {
  pedidos: Pedido[];
  /** Datos guardados de la clínica (como en el servidor: { version, datos } por módulo) */
  datos: Map<string, { version: number; datos: unknown }>;
  /** Contraseña vigente (cambia cuando la app la cambia) */
  clave: string;
  /** Respuesta forzada para el próximo cambio de contraseña (para probar errores) */
  errorCambioClave: string | null;
};

const texto = (route: Route, status: number, body: string) =>
  route.fulfill({ status, contentType: "text/plain; charset=utf-8", body });
const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

export async function servidorFalso(
  page: Page,
  inicial?: Record<string, unknown>,
  opciones?: { plan?: string },
): Promise<ServidorFalso> {
  const sesionClinica = {
    ...SESION_CLINICA,
    clinica: { ...SESION_CLINICA.clinica, plan: opciones?.plan ?? SESION_CLINICA.clinica.plan },
  };
  const s: ServidorFalso = {
    pedidos: [],
    datos: new Map(),
    clave: CLAVE_BUENA,
    errorCambioClave: null,
  };
  for (const [clave, datos] of Object.entries(inicial ?? {}))
    s.datos.set(clave, { version: 1, datos });

  await page.route("http://api.test/**", async (route) => {
    const req = route.request();
    const ruta = new URL(req.url()).pathname;
    const metodo = req.method();
    let cuerpo: unknown = null;
    try {
      cuerpo = req.postDataJSON();
    } catch {
      cuerpo = req.postData();
    }
    s.pedidos.push({ metodo, ruta, cuerpo });
    const b = (cuerpo ?? {}) as Record<string, string | number>;

    /* ───── Panel interno (/admin) ───── */
    if (ruta === "/admin/auth/login") {
      if (b["clave"] !== s.clave || b["email"] !== ADMIN.email)
        return texto(route, 401, "El correo o la contraseña no son correctos.");
      return json(route, { estado: "2fa_codigo", desafio: "d".repeat(32) });
    }
    if (ruta === "/admin/auth/2fa/codigo") {
      if (b["codigo"] !== CODIGO_2FA) return texto(route, 401, "El código no es correcto.");
      return json(route, {
        usuario: ADMIN,
        token: "a".repeat(40),
        inicio: new Date().toISOString(),
      });
    }
    if (ruta === "/admin/auth/sesion") return json(route, ADMIN);
    if (ruta === "/admin/auth/cambiar-clave") {
      if (s.errorCambioClave) return texto(route, 400, s.errorCambioClave);
      if (b["actual"] !== s.clave) return texto(route, 400, "La contraseña actual no es correcta.");
      s.clave = String(b["nueva"]);
      return route.fulfill({ status: 204, body: "" });
    }
    if (ruta.startsWith("/admin/"))
      return metodo === "GET" ? json(route, []) : route.fulfill({ status: 204, body: "" });

    /* ───── App de la clínica (/c/<slug>) ───── */
    const base = `/c/${SLUG}`;
    if (ruta === base && metodo === "GET") return json(route, { nombre: "Clínica Sonrisa" });
    if (ruta === `${base}/ingresar`) {
      if (b["clave"] !== s.clave || b["email"] !== USUARIO_CLINICA.email)
        return texto(route, 401, "El correo o la contraseña no son correctos.");
      return json(route, sesionClinica);
    }
    if (ruta === `${base}/cambiar-clave`) {
      if (s.errorCambioClave) return texto(route, 400, s.errorCambioClave);
      if (b["actual"] !== s.clave) return texto(route, 400, "La contraseña actual no es correcta.");
      s.clave = String(b["nueva"]);
      return route.fulfill({ status: 204, body: "" });
    }
    if (ruta === `${base}/sesion`) {
      const { token: _t, ...resto } = sesionClinica;
      return json(route, resto);
    }
    if (ruta === `${base}/datos`)
      return json(route, Object.fromEntries([...s.datos].map(([k, v]) => [k, v.version])));
    if (ruta.startsWith(`${base}/datos/`)) {
      const clave = ruta.slice(`${base}/datos/`.length);
      const actual = s.datos.get(clave);
      if (metodo === "GET")
        return actual ? json(route, actual) : texto(route, 404, "Todavía no hay datos.");
      const pedido = b as unknown as { version: number; datos: unknown };
      if ((actual?.version ?? 0) !== pedido.version)
        return texto(route, 409, "Otro dispositivo guardó cambios recién.");
      const nuevo = { version: pedido.version + 1, datos: pedido.datos };
      s.datos.set(clave, nuevo);
      return json(route, { version: nuevo.version });
    }
    if (ruta === `${base}/equipo`) {
      return json(route, {
        personas: [{ ...USUARIO_CLINICA, estado: "activa", ultimoIngreso: null, soyYo: true }],
        usados: 1,
        limite: null,
        plan: "PRO",
      });
    }
    if (ruta === `${base}/fichaje`) {
      return json(route, {
        fecha: "",
        hora: "",
        abierto: null,
        fichajes: [],
        minutos: 0,
        horario: null,
      });
    }
    if (ruta === `${base}/dos-pasos`)
      return json(route, { activa: false, desde: null, codigosRestantes: 0 });
    if (ruta === `${base}/avisos`) return json(route, { avisos: [], soporte: [] });
    if (ruta === `${base}/chat/avisos`)
      return json(route, { noLeidos: 0, pendientes: 0, ultimo: null });
    if (ruta === `${base}/automatizaciones/bandeja`) return json(route, []);
    if (ruta === `${base}/sesiones`) return json(route, []);
    // Lo que la prueba no usa: como un servidor que todavía no tiene ese dato
    return metodo === "GET" ? texto(route, 404, "") : route.fulfill({ status: 204, body: "" });
  });
  return s;
}

/** Errores de la página (JavaScript roto). Una prueba que termina con errores, falla. */
export function juntarErrores(page: Page): string[] {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.stack ?? e.message));
  return errores;
}

/** Espera a que la pantalla esté lista para usarse (React ya tomó el control del campo):
 *  si se escribe antes, el formulario se manda «a la antigua» y la prueba falla sin motivo. */
export async function esperarLista(page: Page, selector: string): Promise<void> {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
    },
    selector,
    { timeout: 30_000 },
  );
}
