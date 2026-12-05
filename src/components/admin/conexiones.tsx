import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Copy, Download, FileUp, KeyRound, Loader2, Plug, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Cargando, Seccion } from "@/components/admin/bits";
import { Campo, INPUT, Pildora, confirmar } from "@/components/admin/formularios";
import { Button } from "@/components/ui/button";
import {
  CON_BACKEND,
  cambiarAmbienteArca,
  generarPedidoArca,
  guardarAppMeta,
  guardarDatosArcaCE,
  probarArcaCE,
  quitarAppMeta,
  subirCertificadoArca,
  verConexiones,
  type AmbienteArca,
  type Conexiones,
} from "@/lib/admin/api";
import { useAccion } from "@/lib/admin/consultas";

/* Ubicación: src/components/admin/conexiones.tsx
   CONEXIONES DE CLOUD ESTHER (solo el Dueño) — Soporte técnico › Conexiones
   · Factura electrónica (ARCA): Cloud Esther factura en nombre de cada clínica argentina que le
     delega el servicio. Acá se genera el pedido de certificado (la clave privada se crea y queda en el
     servidor), se sube el certificado que da ARCA, se prueba y se pasa de pruebas a real.
   · WhatsApp (Meta): la app de Cloud Esther como proveedor tecnológico. Con esto, cada clínica conecta
     su WhatsApp con un botón («Conectar WhatsApp»), sin copiar llaves. */

const NOMBRE_AMB: Record<AmbienteArca, string> = { homologacion: "Pruebas (homologación)", produccion: "Real (producción)" };
const fechaCorta = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-AR") : "");

function descargar(nombre: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: "application/pkcs10" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Copiable({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <div className="flex gap-2">
      <input className={`${INPUT} font-mono text-xs`} value={valor} readOnly aria-label={etiqueta} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-10"
        aria-label={`Copiar ${etiqueta}`}
        onClick={() => {
          void navigator.clipboard?.writeText(valor);
          toast.success(`${etiqueta} copiado`);
        }}
      >
        <Copy className="h-4 w-4" />
      </Button>
    </div>
  );
}

function Paso({ n, titulo, children, hecho }: { n: number; titulo: string; children: React.ReactNode; hecho?: boolean }) {
  return (
    <div className="flex gap-3">
      <span
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${hecho ? "bg-emerald-100 text-emerald-700" : "bg-primary/10 text-primary"}`}
      >
        {hecho ? <CheckCircle2 className="h-4 w-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-semibold">{titulo}</p>
        {children}
      </div>
    </div>
  );
}

function Arca({ c, poner }: { c: Conexiones; poner: (x: Conexiones) => void }) {
  const a = c.arca.datos;
  const [form, setForm] = useState({ cuit: a?.cuit ?? "", organizacion: a?.organizacion ?? "", alias: a?.alias ?? "cloudesther" });
  const [amb, setAmb] = useState<AmbienteArca>(a?.activo ?? "homologacion");
  const [cert, setCert] = useState("");
  const datos = useAccion(guardarDatosArcaCE, ["conexiones", "estadoSistema"], "Datos de ARCA guardados");
  const pedido = useAccion(generarPedidoArca, ["conexiones"], "Pedido de certificado listo para descargar");
  const subir = useAccion(subirCertificadoArca, ["conexiones", "estadoSistema"], "Certificado cargado: la factura electrónica ya usa este certificado");
  const activo = useAccion(cambiarAmbienteArca, ["conexiones", "estadoSistema"]);
  const probar = useAccion(probarArcaCE, ["estadoSistema"]);
  useEffect(() => {
    if (a) setForm({ cuit: a.cuit, organizacion: a.organizacion, alias: a.alias });
  }, [a?.cuit, a?.organizacion, a?.alias]);
  const esteAmb = a?.ambientes[amb];

  const estado =
    c.arca.enUso === "ninguno" ? (
      <Pildora tono="neutro">Sin conectar: las clínicas emiten comprobantes de prueba</Pildora>
    ) : c.arca.ambienteEnUso === "produccion" ? (
      <Pildora tono="ok">Conectado · real (producción)</Pildora>
    ) : (
      <Pildora tono="alerta">Conectado · pruebas (homologación)</Pildora>
    );

  return (
    <Seccion
      titulo="Factura electrónica (ARCA)"
      descripcion="Cloud Esther pide el CAE en nombre de cada clínica argentina que le delega el servicio. Se hace una sola vez con tu clave fiscal; la clave privada se crea acá y nunca sale del servidor."
      acciones={estado}
    >
      <div className="space-y-5">
        {c.arca.enUso === "render" && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Hoy se usa el certificado cargado en Render (ARCA_CERT). Cuando subas uno acá, pasa a usarse el de este panel.
          </p>
        )}
        <Paso n={1} titulo="Tus datos en ARCA" hecho={!!a}>
          <div className="grid gap-3 md:grid-cols-3">
            <Campo label="CUIT" ayuda="El tuyo (o el de tu empresa), que va a figurar como Cloud Esther.">
              <input className={INPUT} inputMode="numeric" value={form.cuit} onChange={(e) => setForm({ ...form, cuit: e.target.value })} placeholder="20-12345678-9" />
            </Campo>
            <Campo label="Nombre o razón social" ayuda="Como figura en ARCA.">
              <input className={INPUT} value={form.organizacion} onChange={(e) => setForm({ ...form, organizacion: e.target.value })} />
            </Campo>
            <Campo label="Alias del certificado" ayuda="Un nombre corto, sin espacios.">
              <input className={INPUT} value={form.alias} onChange={(e) => setForm({ ...form, alias: e.target.value.replace(/[^a-z0-9-]/gi, "") })} />
            </Campo>
          </div>
          <Button size="sm" disabled={datos.isPending || !form.cuit || !form.organizacion} onClick={() => datos.mutate(form, { onSuccess: poner })}>
            {datos.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Guardar datos
          </Button>
        </Paso>

        {a && (
          <>
            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
              <span className="text-xs font-semibold text-muted-foreground">Ambiente:</span>
              {(["homologacion", "produccion"] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => setAmb(x)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${amb === x ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}
                >
                  {NOMBRE_AMB[x]}
                  {a.ambientes[x].certificado ? " ✓" : ""}
                </button>
              ))}
            </div>

            <Paso n={2} titulo="Pedido de certificado" hecho={!!esteAmb?.csr || !!esteAmb?.certificado}>
              <p className="text-xs text-muted-foreground">
                Generalo acá y descargalo. Después, en ARCA con tu clave fiscal:{" "}
                {amb === "homologacion" ? (
                  <>
                    servicio <b>WSASS – Autogestión Certificados Homologación</b> › Nuevo certificado › pegá el contenido del pedido.
                  </>
                ) : (
                  <>
                    servicio <b>Administración de Certificados Digitales</b> › Agregar alias › subí el pedido.
                  </>
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={esteAmb?.csr ? "outline" : "default"}
                  disabled={pedido.isPending}
                  onClick={() =>
                    (!esteAmb?.csr || confirmar("¿Generar un pedido nuevo? El anterior deja de servir (el certificado en uso sigue andando hasta que subas el nuevo).")) &&
                    pedido.mutate({ ambiente: amb }, { onSuccess: poner })
                  }
                >
                  {pedido.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <KeyRound className="mr-1.5 h-4 w-4" />}
                  {esteAmb?.csr ? "Generar otro pedido" : "Generar pedido"}
                </Button>
                {esteAmb?.csr && (
                  <>
                    <Button size="sm" onClick={() => descargar(`cloudesther-${amb}.csr`, esteAmb.csr!)}>
                      <Download className="mr-1.5 h-4 w-4" /> Descargar pedido (.csr)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard?.writeText(esteAmb.csr!);
                        toast.success("Pedido copiado: pegalo en ARCA");
                      }}
                    >
                      <Copy className="mr-1.5 h-4 w-4" /> Copiar
                    </Button>
                  </>
                )}
              </div>
              {esteAmb?.generado && <p className="text-[11px] text-muted-foreground">Pedido generado el {fechaCorta(esteAmb.generado)}.</p>}
            </Paso>

            <Paso n={3} titulo="Certificado que te dio ARCA" hecho={!!esteAmb?.certificado}>
              {esteAmb?.certificado && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                  Cargado · vence el {fechaCorta(esteAmb.vence)} {esteAmb.sujeto ? `· ${esteAmb.sujeto}` : ""}
                </p>
              )}
              <textarea
                className={`${INPUT} h-24 py-2 font-mono text-[11px]`}
                value={cert}
                onChange={(e) => setCert(e.target.value)}
                placeholder="-----BEGIN CERTIFICATE----- … (o elegí el archivo .crt)"
              />
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex h-8 cursor-pointer items-center rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted">
                  <FileUp className="mr-1.5 h-4 w-4" /> Elegir archivo
                  <input
                    type="file"
                    accept=".crt,.pem,.cer,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void f.text().then(setCert);
                      e.target.value = "";
                    }}
                  />
                </label>
                <Button
                  size="sm"
                  disabled={subir.isPending || cert.trim().length < 100}
                  onClick={() => subir.mutate({ ambiente: amb, certificado: cert }, { onSuccess: (x) => (poner(x), setCert("")) })}
                >
                  {subir.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Subir certificado
                </Button>
              </div>
            </Paso>

            <Paso n={4} titulo="Probar y activar" hecho={c.arca.enUso === "panel" && c.arca.ambienteEnUso === amb}>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={probar.isPending || c.arca.enUso === "ninguno"}
                  onClick={() =>
                    probar.mutate(undefined, {
                      onSuccess: (r) => toast.success(`ARCA aceptó el certificado (${r.ambiente === "produccion" ? "real" : "pruebas"}). Pase válido hasta las ${new Date(r.paseHasta).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}.`),
                    })
                  }
                >
                  {probar.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plug className="mr-1.5 h-4 w-4" />} Probar con ARCA
                </Button>
                {a.activo !== amb && (
                  <Button
                    size="sm"
                    disabled={activo.isPending || !esteAmb?.certificado}
                    onClick={() =>
                      (amb === "homologacion" ||
                        confirmar("¿Pasar a PRODUCCIÓN? Desde ahora las facturas de las clínicas salen con CAE real y valor fiscal.")) &&
                      activo.mutate(
                        { ambiente: amb },
                        { onSuccess: (x) => (poner(x), toast.success(amb === "produccion" ? "Factura electrónica en modo REAL" : "Factura electrónica en modo PRUEBAS")) },
                      )
                    }
                  >
                    Usar {NOMBRE_AMB[amb].toLowerCase()}
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Cada clínica, con su clave fiscal, delega en ARCA el servicio <b>Facturación electrónica</b> al CUIT{" "}
                <b>{c.arca.cuitEnUso ?? a.cuit}</b> y después toca «Probar conexión» en su Facturación.
              </p>
            </Paso>
          </>
        )}
      </div>
    </Seccion>
  );
}

function Meta({ c, poner }: { c: Conexiones; poner: (x: Conexiones) => void }) {
  const [form, setForm] = useState({ appId: c.meta.appId, configId: c.meta.configId, appSecret: "" });
  const guardar = useAccion(guardarAppMeta, ["conexiones"], "App de Meta conectada: las clínicas ya ven el botón «Conectar WhatsApp»");
  const quitar = useAccion(quitarAppMeta, ["conexiones"], "App de Meta quitada");
  useEffect(() => setForm((f) => ({ ...f, appId: c.meta.appId, configId: c.meta.configId })), [c.meta.appId, c.meta.configId]);
  return (
    <Seccion
      titulo="WhatsApp (Meta) — botón «Conectar WhatsApp»"
      descripcion="Tu app de Meta como proveedor tecnológico. Con esto cargado, cada clínica conecta su WhatsApp con un botón: entra con su Facebook, elige su número y listo. Meta le cobra los mensajes directamente a la clínica."
      acciones={c.meta.configurada ? <Pildora tono="ok">Conectada</Pildora> : <Pildora tono="neutro">Sin conectar</Pildora>}
    >
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Campo label="App ID" ayuda="Arriba de todo en tu app de developers.facebook.com.">
            <input className={INPUT} inputMode="numeric" value={form.appId} onChange={(e) => setForm({ ...form, appId: e.target.value.replace(/\D/g, "") })} />
          </Campo>
          <Campo label="ID de configuración" ayuda="WhatsApp › Registro integrado (Embedded Signup) › Configuración.">
            <input className={INPUT} inputMode="numeric" value={form.configId} onChange={(e) => setForm({ ...form, configId: e.target.value.replace(/\D/g, "") })} />
          </Campo>
          <Campo label="Clave secreta de la app" ayuda="Configuración de la app › Básica. Queda cifrada.">
            <input
              className={INPUT}
              type="password"
              autoComplete="off"
              value={form.appSecret}
              onChange={(e) => setForm({ ...form, appSecret: e.target.value.trim() })}
              placeholder={c.meta.secreto || ""}
            />
          </Campo>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={guardar.isPending || !form.appId || !form.configId || (!form.appSecret && !c.meta.configurada)}
            onClick={() =>
              guardar.mutate(
                { appId: form.appId, configId: form.configId, ...(form.appSecret ? { appSecret: form.appSecret } : {}) },
                { onSuccess: (x) => (poner(x), setForm((f) => ({ ...f, appSecret: "" }))) },
              )
            }
          >
            {guardar.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Guardar y probar con Meta
          </Button>
          {c.meta.configurada && (
            <Button
              size="sm"
              variant="outline"
              disabled={quitar.isPending}
              onClick={() => confirmar("¿Quitar la app de Meta? Las clínicas dejan de ver el botón (las ya conectadas siguen andando).") && quitar.mutate(undefined, { onSuccess: poner })}
            >
              <Trash2 className="mr-1.5 h-4 w-4" /> Quitar
            </Button>
          )}
        </div>
        {c.meta.configurada && (
          <div className="grid gap-3 border-t border-border/60 pt-4 md:grid-cols-2">
            <Campo label="Webhook: URL de devolución de llamada" ayuda="En tu app: WhatsApp › Configuración › Webhook. Suscribí el campo «messages».">
              <Copiable valor={c.meta.webhookUrl} etiqueta="URL del webhook" />
            </Campo>
            <Campo label="Webhook: token de verificación">
              <Copiable valor={c.meta.verifyToken} etiqueta="Token de verificación" />
            </Campo>
          </div>
        )}
      </div>
    </Seccion>
  );
}

export function ConexionesPanel() {
  const { data, isLoading, error } = useQuery({ queryKey: ["conexiones"], queryFn: verConexiones, enabled: CON_BACKEND });
  const [c, setC] = useState<Conexiones | null>(null);
  useEffect(() => {
    if (data) setC(data);
  }, [data]);
  if (!CON_BACKEND) return <p className="text-sm text-muted-foreground">Las conexiones se configuran con el servidor conectado.</p>;
  if (error) return <p className="text-sm text-destructive">{error instanceof Error ? error.message : "No se pudieron leer las conexiones."}</p>;
  if (isLoading || !c) return <Cargando />;
  return (
    <div className="space-y-5">
      <Arca c={c} poner={setC} />
      <Meta c={c} poner={setC} />
    </div>
  );
}
