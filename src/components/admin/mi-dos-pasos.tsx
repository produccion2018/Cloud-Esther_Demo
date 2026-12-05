import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, KeyRound, Loader2, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Seccion } from "@/components/admin/bits";
import { CampoClave } from "@/components/admin/campos-clave";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { codigosRecuperacionNuevos, confirmarCelularNuevo, iniciarCelularNuevo, verMi2fa } from "@/lib/admin/api";
import { fecha } from "@/lib/admin/formato";

/* Ubicación: src/components/admin/mi-dos-pasos.tsx
   MI VERIFICACIÓN EN DOS PASOS (Mi perfil)
   · «Pasar a un celular nuevo»: si se pierde, se roba o se cambia el celular, desde la computadora
     (con la sesión abierta y la contraseña) se muestra un QR nuevo, se escanea con el celular nuevo
     y el viejo deja de servir. El mismo QR se puede escanear también con un segundo dispositivo.
   · «Códigos de recuperación nuevos»: para guardar en la compu o en papel (los anteriores se anulan).
   Si no hay sesión abierta ni códigos: el Dueño reinicia el 2.º paso de su equipo desde «Equipo y
   accesos»; el del Dueño se reinicia desde el servidor (emergencia). */

type Paso = "inicio" | "clave-celular" | "qr" | "clave-codigos" | "codigos";

function descargarCodigos(codigos: string[]) {
  const texto =
    "Cloud Esther · Panel de administración\nCódigos de recuperación de la verificación en dos pasos\n" +
    `Generados el ${new Date().toLocaleString("es-AR")}. Cada código sirve UNA sola vez.\n\n` +
    codigos.join("\n") +
    "\n\nGuardalos en un lugar seguro (la compu, un gestor de contraseñas o en papel). Si perdés el celular, entrás con uno de estos.\n";
  const url = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "cloud-esther-codigos-de-recuperacion.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MiDosPasos() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["mi2fa"], queryFn: verMi2fa });
  const [paso, setPaso] = useState<Paso>("inicio");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [qr, setQr] = useState<{ img: string; secreto: string } | null>(null);
  const [codigos, setCodigos] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reiniciar = () => {
    setPaso("inicio");
    setClave("");
    setCodigo("");
    setQr(null);
    setError(null);
  };
  const hacer = async (fn: () => Promise<void>) => {
    setOcupado(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo. Probá de nuevo.");
    } finally {
      setOcupado(false);
    }
  };

  const pedirQr = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => {
      const r = await iniciarCelularNuevo(clave);
      setQr({ img: await QRCode.toDataURL(r.uri, { margin: 1, width: 220 }), secreto: r.secreto });
      setClave("");
      setPaso("qr");
    });
  };
  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => {
      const r = await confirmarCelularNuevo(codigo.replace(/\s/g, ""));
      setCodigos(r.codigosRecuperacion);
      setPaso("codigos");
      setQr(null);
      setCodigo("");
      void qc.invalidateQueries({ queryKey: ["mi2fa"] });
      toast.success("Listo: tu verificación quedó en el celular nuevo. El anterior ya no sirve.");
    });
  };
  const nuevosCodigos = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => {
      const r = await codigosRecuperacionNuevos(clave);
      setCodigos(r.codigosRecuperacion);
      setClave("");
      setPaso("codigos");
      void qc.invalidateQueries({ queryKey: ["mi2fa"] });
    });
  };

  return (
    <Seccion
      titulo="Verificación en dos pasos"
      descripcion="Si perdés o cambiás el celular, desde acá (con tu sesión abierta en la compu) pasás la verificación a un celular nuevo. Guardá también tus códigos de recuperación fuera del celular."
    >
      <div className="space-y-4 text-sm">
        <dl className="divide-y divide-border/60 rounded-2xl border border-border">
          <div className="flex justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground">Estado</dt>
            <dd className="font-semibold">{data?.activa ? "Activa" : "—"}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground">Activa desde</dt>
            <dd className="font-semibold">{fecha(data?.desde ?? null)}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2">
            <dt className="text-muted-foreground">Códigos de recuperación sin usar</dt>
            <dd className={`font-semibold ${data && data.codigosRestantes <= 2 ? "text-destructive" : ""}`}>{data?.codigosRestantes ?? "—"}</dd>
          </div>
        </dl>

        {paso === "inicio" && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => setPaso("clave-celular")}>
              <Smartphone className="mr-1.5 h-4 w-4" /> Pasar a un celular nuevo
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setPaso("clave-codigos")}>
              <KeyRound className="mr-1.5 h-4 w-4" /> Códigos de recuperación nuevos
            </Button>
          </div>
        )}

        {(paso === "clave-celular" || paso === "clave-codigos") && (
          <form onSubmit={paso === "clave-celular" ? pedirQr : nuevosCodigos} className="space-y-3 rounded-2xl border border-border p-3">
            <p className="text-xs text-muted-foreground">
              {paso === "clave-celular"
                ? "Por seguridad, confirmá tu contraseña. Después vas a ver un código QR para escanear con el celular nuevo."
                : "Por seguridad, confirmá tu contraseña. Los códigos que tenías dejan de servir."}
            </p>
            <CampoClave id="clave-2fa" label="Tu contraseña" value={clave} onChange={setClave} autoComplete="current-password" />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={ocupado || !clave}>
                {ocupado && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Continuar
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={reiniciar}>
                Cancelar
              </Button>
            </div>
          </form>
        )}

        {paso === "qr" && qr && (
          <form onSubmit={confirmar} className="space-y-3 rounded-2xl border border-border p-3">
            <p className="text-xs text-muted-foreground">
              1) En el celular nuevo abrí tu app de códigos (Google Authenticator, Microsoft Authenticator…) y escaneá este QR. Si querés, escanealo también con
              un segundo dispositivo (una tablet o la app de claves de tu compu) y así tenés un repuesto. 2) Escribí los 6 números que aparecen. Tenés 10
              minutos.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <img src={qr.img} alt="Código QR para el celular nuevo" className="h-[180px] w-[180px] rounded-xl border border-border bg-white p-2" />
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] text-muted-foreground">¿No podés escanear? Cargá esta clave a mano:</p>
                <p className="break-all rounded-lg bg-muted px-2 py-1 font-mono text-xs">{qr.secreto.replace(/(.{4})/g, "$1 ").trim()}</p>
              </div>
            </div>
            <div className="max-w-[220px] space-y-1.5">
              <Label htmlFor="codigo-celular-nuevo">Código del celular nuevo</Label>
              <Input
                id="codigo-celular-nuevo"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/[^\d ]/g, ""))}
                placeholder="123456"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={ocupado || codigo.replace(/\s/g, "").length !== 6}>
                {ocupado && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Confirmar celular nuevo
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={reiniciar}>
                Cancelar
              </Button>
            </div>
          </form>
        )}

        {paso === "codigos" && codigos.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
            <p className="text-xs font-semibold text-amber-900">
              Tus códigos de recuperación nuevos. Se muestran UNA sola vez: descargalos y guardalos en la compu o en papel. Cada uno sirve una vez.
            </p>
            <ul className="grid grid-cols-2 gap-1.5 font-mono text-sm sm:grid-cols-4">
              {codigos.map((c) => (
                <li key={c} className="rounded-lg bg-white px-2 py-1 text-center">
                  {c}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => descargarCodigos(codigos)}>
                <Download className="mr-1.5 h-4 w-4" /> Descargar (.txt)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard?.writeText(codigos.join("\n"));
                  toast.success("Códigos copiados");
                }}
              >
                <Copy className="mr-1.5 h-4 w-4" /> Copiar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCodigos([]);
                  reiniciar();
                }}
              >
                Ya los guardé
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>
    </Seccion>
  );
}
