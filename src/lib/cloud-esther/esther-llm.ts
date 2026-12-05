import { createServerFn } from "@tanstack/react-start";
import { preguntarIAServidor } from "@/lib/clinica/api";
import { clinicaReal } from "@/lib/clinica/modo-clinica";

/* Ubicación: src/lib/cloud-esther/esther-llm.ts
   Cerebro real de Esther Infinity: un endpoint de SERVIDOR (solo planes con IA) que le pasa a
   OpenAI la pregunta + un contexto corto con los datos REALES de la clínica, y devuelve una
   respuesta natural. La clave (OPENAI_API_KEY) vive solo en el servidor (Vercel), nunca llega al
   navegador. Si no hay clave o falla, devuelve null y la pantalla usa el motor interno de reglas.
   Costo acotado a propósito: modelo económico (gpt-4o-mini), respuesta corta y contexto breve. */

type EntradaIA = {
  pregunta: string;
  /** Resumen corto con datos reales de la clínica (ya aterrizados por el motor interno). */
  contexto: string;
};

const SISTEMA =
  "Sos Esther Infinity, la asistente de IA de una clínica odontológica (software Cloud Esther). " +
  "Respondé en español rioplatense, con calidez, de forma breve y clara. " +
  "Usá ÚNICAMENTE la información del bloque CONTEXTO para dar datos concretos (números, nombres, montos, fechas): " +
  "si un dato no está en el CONTEXTO, decí con naturalidad que no lo tenés a mano y sugerí en qué módulo verlo; " +
  "NUNCA inventes datos, cifras ni nombres. No hables de modelos de IA, proveedores ni de cómo estás hecha.";

/* ── Modelo de IA que sigue andando aunque el proveedor retire el configurado ──
   Los proveedores gratis (Groq, Gemini…) dan de baja modelos cada tanto y responden «modelo no
   existe». Cuando pasa, se pide la lista de modelos de ESE proveedor, se elige uno que sirva
   (de una lista de preferidos) y se reintenta. El elegido queda guardado mientras viva el servidor. */
const PREFERIDOS = [
  "gpt-4o-mini",
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "llama-3.1-8b-instant",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
];
const modeloElegido = new Map<string, string>();

async function otroModelo(url: string, key: string, fallido: string): Promise<string | null> {
  try {
    const r = await fetch(url.replace(/\/chat\/completions\/?$/, "/models"), {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { data?: { id?: string }[] };
    const ids = (j.data ?? []).map((m) => String(m.id ?? "")).filter((id) => id && id !== fallido);
    const sirve = ids.filter((id) => !/whisper|tts|embed|guard|vision|audio|image|moderation|transcri|speech|realtime|search|preview/i.test(id));
    const corto = (id: string) => id.replace(/^models\//, "");
    for (const p of PREFERIDOS) {
      const m = sirve.find((id) => corto(id) === p);
      if (m) return m;
    }
    return sirve.find((id) => /llama|gemini|gpt|mistral|qwen/i.test(id)) ?? null;
  } catch {
    return null;
  }
}

/** Pide una respuesta de chat al proveedor (API estilo OpenAI). Si el modelo ya no existe, busca
 *  otro del mismo proveedor y reintenta una vez. Devuelve el texto o null. */
export async function chatProveedor(
  url: string,
  key: string,
  modelo: string,
  cuerpo: { messages: { role: string; content: string }[]; max_tokens: number; temperature: number },
  ms: number,
): Promise<{ texto: string | null; status: number }> {
  let usar = modeloElegido.get(`${url}|${modelo}`) ?? modelo;
  for (let intento = 0; intento < 2; intento++) {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      // Los modelos que «piensan» antes de responder (gpt-oss, gemini-2.5…) gastan tokens
      // pensando: se les pide pensar poco y se les da margen para que la respuesta no salga vacía
      body: JSON.stringify(
        /gpt-oss|gemini-2\.5|o\d-mini/i.test(usar)
          ? { model: usar, ...cuerpo, max_tokens: Math.max(cuerpo.max_tokens, 600), reasoning_effort: "low" }
          : { model: usar, ...cuerpo },
      ),
      signal: AbortSignal.timeout(ms),
    });
    if (r.ok) {
      const j = (await r.json()) as { choices?: { message?: { content?: unknown } }[] };
      const t = j.choices?.[0]?.message?.content;
      return { texto: typeof t === "string" && t.trim() ? t.trim() : null, status: 200 };
    }
    const error = await r.text().catch(() => "");
    const modeloMalo = r.status === 404 || (r.status === 400 && /model/i.test(error));
    if (intento > 0 || !modeloMalo) return { texto: null, status: r.status };
    const otro = await otroModelo(url, key, usar);
    if (!otro) return { texto: null, status: r.status };
    console.warn(`IA: el modelo «${usar}» ya no está disponible; se usa «${otro}».`);
    modeloElegido.set(`${url}|${modelo}`, otro);
    usar = otro;
  }
  return { texto: null, status: 0 };
}

const preguntarIAVercel = createServerFn({ method: "POST" })
  .inputValidator((d: EntradaIA) => d)
  .handler(async ({ data }): Promise<{ text: string } | null> => {
    // Proveedor flexible (todos usan la misma API estilo OpenAI):
    //  - OpenAI (pago):   OPENAI_API_KEY   (sin más, usa gpt-4o-mini)
    //  - Gratuito (Groq / Gemini u otro): ESTHER_IA_KEY + ESTHER_IA_URL + ESTHER_IA_MODEL
    const key = process.env["OPENAI_API_KEY"] ?? process.env["ESTHER_IA_KEY"];
    if (!key) return null; // sin clave: la pantalla usa el motor interno
    const url = process.env["ESTHER_IA_URL"] ?? "https://api.openai.com/v1/chat/completions";
    const model = process.env["ESTHER_IA_MODEL"] ?? "gpt-4o-mini";

    try {
      const { texto } = await chatProveedor(
        url,
        key,
        model,
        {
          max_tokens: 400,
          temperature: 0.3,
          messages: [
            { role: "system", content: SISTEMA },
            {
              role: "user",
              content:
                `Pregunta del usuario:\n${data.pregunta}\n\n` +
                `CONTEXTO (datos reales de la clínica; usá SOLO esto, no inventes):\n${data.contexto}`,
            },
          ],
        },
        12_000,
      );
      return texto ? { text: texto } : null;
    } catch {
      return null; // cualquier error: respaldo al motor interno
    }
  });

/** Pregunta a la IA. En una CLÍNICA REAL va primero al servidor de Cloud Esther (con su llave y
 *  el límite diario de la clínica); si no hay llave ahí, prueba el endpoint de Vercel; si nada
 *  responde, devuelve null y la pantalla usa el motor interno. Nunca rompe. */
export async function preguntarIA(args: { data: EntradaIA }): Promise<{ text: string } | null> {
  const real = clinicaReal();
  if (real) {
    try {
      const r = await preguntarIAServidor(real.slug, { pregunta: args.data.pregunta, contexto: args.data.contexto.slice(0, 6000) });
      if (r.texto) return { text: r.texto };
    } catch {
      /* sin conexión o sin el módulo: se prueba la otra vía */
    }
  }
  try {
    return await preguntarIAVercel(args);
  } catch {
    return null;
  }
}

/** AUDIO → TEXTO (Probador del Agente IA, en la demo y en la clínica): Whisper del mismo proveedor
 *  de IA cargado en Vercel. Máximo ~3 MB (un audio de 1 minuto). null si no se pudo. */
export const transcribirAudioWeb = createServerFn({ method: "POST" })
  .inputValidator((d: { audio: string; mime: string }) => {
    if (typeof d?.audio !== "string" || d.audio.length > 4_200_000) throw new Error("El audio es demasiado largo (máximo 1 minuto).");
    return { audio: d.audio, mime: typeof d.mime === "string" ? d.mime.slice(0, 60) : "audio/webm" };
  })
  .handler(async ({ data }): Promise<{ texto: string | null }> => {
    const key = process.env["OPENAI_API_KEY"] ?? process.env["ESTHER_IA_KEY"];
    if (!key) return { texto: null };
    const openai = !!process.env["OPENAI_API_KEY"];
    const chatUrl = openai ? "https://api.openai.com/v1/chat/completions" : (process.env["ESTHER_IA_URL"] ?? "https://api.openai.com/v1/chat/completions");
    const url = openai ? "https://api.openai.com/v1/audio/transcriptions" : chatUrl.replace(/\/chat\/completions\/?$/, "/audio/transcriptions");
    const model = openai ? "whisper-1" : /groq\.com/.test(chatUrl) ? "whisper-large-v3-turbo" : (process.env["ESTHER_TRANSCRIPCION_MODEL"] ?? "whisper-1");
    const audio = Buffer.from(data.audio, "base64");
    if (!audio.length) return { texto: null };
    const ext = data.mime.includes("mp4") ? "m4a" : data.mime.includes("ogg") ? "ogg" : data.mime.includes("mpeg") ? "mp3" : "webm";
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: data.mime }), `audio.${ext}`);
    form.append("model", model);
    form.append("language", "es");
    try {
      const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(45_000) });
      if (!r.ok) return { texto: null };
      const d = (await r.json()) as { text?: unknown };
      return { texto: typeof d.text === "string" && d.text.trim() ? d.text.trim() : null };
    } catch {
      return { texto: null };
    }
  });

/* NOTA DE VOZ → NOTA CLÍNICA (odontograma 3D y ficha del paciente, demo y clínica): la IA ordena
   lo que dictó el profesional en los campos de la nota. Solo reacomoda lo dicho: no agrega
   diagnósticos ni datos. El profesional revisa y guarda. null si no hay IA o falla. */
export type CamposNotaClinica = {
  motivoConsulta: string;
  diagnostico: string;
  procedimiento: string;
  evolucion: string;
  indicaciones: string;
  observaciones: string;
};
const CAMPOS_NOTA: (keyof CamposNotaClinica)[] = [
  "motivoConsulta",
  "diagnostico",
  "procedimiento",
  "evolucion",
  "indicaciones",
  "observaciones",
];
export const notaClinicaIA = createServerFn({ method: "POST" })
  .inputValidator((d: { texto: string; pieza?: string }) => ({
    texto: String(d?.texto ?? "").slice(0, 6000),
    pieza: d?.pieza ? String(d.pieza).slice(0, 20) : "",
  }))
  .handler(async ({ data }): Promise<CamposNotaClinica | null> => {
    const key = process.env["OPENAI_API_KEY"] ?? process.env["ESTHER_IA_KEY"];
    if (!key || !data.texto.trim()) return null;
    const url = process.env["OPENAI_API_KEY"]
      ? "https://api.openai.com/v1/chat/completions"
      : (process.env["ESTHER_IA_URL"] ?? "https://api.openai.com/v1/chat/completions");
    const model = process.env["OPENAI_API_KEY"] ? "gpt-4o-mini" : (process.env["ESTHER_IA_MODEL"] ?? "gpt-4o-mini");
    const sistema =
      "Sos asistente de un odontólogo. Recibís lo que dictó por voz después de atender a un paciente" +
      (data.pieza ? ` (pieza dental ${data.pieza})` : "") +
      ". Ordenalo en una nota clínica en español, en tercera persona y con lenguaje odontológico correcto. " +
      "Usá SOLO lo que dijo: no inventes diagnósticos, piezas, materiales ni indicaciones. Si un campo no se mencionó, dejalo vacío. " +
      'Respondé SOLO un JSON con estas claves de texto: {"motivoConsulta":"","diagnostico":"","procedimiento":"","evolucion":"","indicaciones":"","observaciones":""}';
    try {
      const { texto } = await chatProveedor(
        url,
        key,
        model,
        {
          max_tokens: 600,
          temperature: 0.1,
          messages: [
            { role: "system", content: sistema },
            { role: "user", content: data.texto },
          ],
        },
        20_000,
      );
      const crudo = texto ?? "";
      const json = crudo.slice(crudo.indexOf("{"), crudo.lastIndexOf("}") + 1);
      const o = JSON.parse(json) as Record<string, unknown>;
      const nota = Object.fromEntries(
        CAMPOS_NOTA.map((k) => [k, typeof o[k] === "string" ? (o[k] as string).trim().slice(0, 2000) : ""]),
      ) as CamposNotaClinica;
      return CAMPOS_NOTA.some((k) => nota[k]) ? nota : null;
    } catch {
      return null;
    }
  });

/** Pasa un audio grabado (Blob) a texto con el servidor. null si no se pudo. */
export async function audioATexto(blob: Blob): Promise<string | null> {
  if (blob.size < 1000) return null;
  const b64 = await new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(",")[1] ?? "");
    fr.onerror = () => rej(new Error("audio"));
    fr.readAsDataURL(blob);
  });
  try {
    const { texto } = await transcribirAudioWeb({ data: { audio: b64, mime: blob.type || "audio/webm" } });
    return texto;
  } catch {
    return null;
  }
}
