import { BookOpen, ChevronDown, Printer, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Seccion } from "@/components/admin/bits";
import { INPUT, Pildora } from "@/components/admin/formularios";
import { Button } from "@/components/ui/button";

/* Ubicación: src/components/admin/manual-soporte.tsx
   MANUAL DEL EQUIPO (Soporte técnico › Manual del equipo)
   Guía fija para capacitar a quien entra a soporte: qué hace cada rol, la rutina del día, cómo se
   atiende un ticket paso a paso, los tiempos, el modo soporte, los casos más comunes y cuándo escalar.
   Es texto fijo (no se edita desde el panel): las soluciones que se van aprendiendo van en
   «Guías y soluciones». Los tiempos y estados son los mismos que usa la pestaña Tickets. */

type Bloque =
  | { tipo: "texto"; texto: string }
  | { tipo: "pasos"; items: string[] }
  | { tipo: "lista"; items: string[] }
  | { tipo: "tabla"; columnas: string[]; filas: string[][] }
  | { tipo: "aviso"; texto: string }
  | { tipo: "caso"; titulo: string; sintoma: string; revisar: string[]; resolver: string[]; escalar?: string };

type Capitulo = { id: string; titulo: string; resumen: string; bloques: Bloque[] };

const MANUAL: Capitulo[] = [
  {
    id: "rol",
    titulo: "1. Para qué está soporte técnico",
    resumen: "Tu función, la del resto del equipo y quién atiende qué.",
    bloques: [
      {
        tipo: "texto",
        texto:
          "Soporte técnico resuelve los problemas de uso y los errores que tienen las clínicas con Cloud Esther. Tu objetivo es que cada clínica vuelva a trabajar lo antes posible, que quede registrado qué pasó y que, si se puede repetir, quede la solución escrita para el próximo.",
      },
      {
        tipo: "tabla",
        columnas: ["Rol", "Qué hace", "Qué NO hace"],
        filas: [
          ["Dueño", "Decide todo: planes, precios, equipo, conexiones (ARCA, Meta) y casos graves.", "—"],
          ["Socio", "Lo que el Dueño le asigne en «Equipo y accesos».", "Lo que no tenga tildado."],
          [
            "Soporte técnico",
            "Tickets, ficha técnica de cada clínica, guías, incidentes, tareas internas, estado del sistema y entrar a una clínica en modo soporte.",
            "Cambiar precios, cobrar, dar de baja clínicas o borrar datos.",
          ],
          [
            "Asistente / Secretaría",
            "Atención a clínicas: atiende llamadas y consultas, hace seguimientos, demos y recordatorios de pago. Si es técnico, abre un ticket para soporte.",
            "Resolver errores técnicos o entrar a la clínica.",
          ],
        ],
      },
      {
        tipo: "aviso",
        texto:
          "La clínica habla primero con Atención a clínicas. Si el problema es técnico, Atención abre un ticket y lo toma soporte. Soporte le contesta a la clínica por el mismo ticket.",
      },
    ],
  },
  {
    id: "dia",
    titulo: "2. Tu rutina del día",
    resumen: "Qué revisar al empezar, durante el día y antes de irte.",
    bloques: [
      { tipo: "texto", texto: "Al empezar el turno:" },
      {
        tipo: "pasos",
        items: [
          "Abrí «Estado del sistema». Si algo está en rojo (servidor, base, correos, IA, ARCA, respaldos), avisá al Dueño y abrí un incidente si afecta a las clínicas.",
          "Abrí «Tickets» y ordená por los que están en rojo (fuera de tiempo). Esos van primero.",
          "Mirá «Incidentes» abiertos: si hay uno en curso, todo ticket parecido se asocia a ese incidente.",
          "Revisá «Tareas internas» que te asignaron.",
        ],
      },
      { tipo: "texto", texto: "Durante el día:" },
      {
        tipo: "lista",
        items: [
          "Tomá los tickets nuevos: ponete como responsable y pasalo a «En revisión».",
          "Contestá dentro del tiempo de su prioridad (ver capítulo 4).",
          "Todo lo que hagas o averigües va en las notas internas del ticket.",
        ],
      },
      { tipo: "texto", texto: "Antes de irte:" },
      {
        tipo: "lista",
        items: [
          "Ningún ticket tuyo queda sin una nota de dónde quedó.",
          "Si un ticket urgente queda abierto, pasáselo a quien sigue y avisale.",
          "Si resolviste algo que se puede repetir, guardalo en «Guías y soluciones».",
        ],
      },
    ],
  },
  {
    id: "ticket",
    titulo: "3. Cómo atender un ticket, paso a paso",
    resumen: "Desde que llega hasta que se cierra.",
    bloques: [
      {
        tipo: "pasos",
        items: [
          "Leé el ticket completo y fijate la clínica, la categoría y la prioridad.",
          "Abrí la «Ficha de clínica»: plan, estado de pago, contacto, tickets anteriores y casos de atención. Muchas veces la respuesta ya está ahí (por ejemplo, la clínica está suspendida por falta de pago).",
          "Buscá en «Guías y soluciones» si ya pasó antes.",
          "Revisá o corregí la prioridad (Alta / Media / Baja) según el capítulo 4.",
          "Ponete como responsable y pasalo a «En revisión». Cuando empieces a trabajarlo, a «En progreso».",
          "Si necesitás ver lo que ve la clínica, entrá en modo soporte (capítulo 5).",
          "Si esperás una respuesta de la clínica, pasalo a «En espera» y anotá qué le pediste.",
          "Contestale a la clínica con palabras simples (tenés «Respuestas listas» para lo más común).",
          "Cuando quede resuelto, pasalo a «Resuelto» con una nota de qué se hizo. Si la clínica confirma o pasan unos días sin novedades, «Cerrado».",
          "Si la solución sirve para otra vez, guardala en «Guías y soluciones».",
        ],
      },
      {
        tipo: "tabla",
        columnas: ["Estado", "Cuándo se usa"],
        filas: [
          ["Nuevo", "Recién llegó, nadie lo tomó."],
          ["En revisión", "Alguien lo tomó y está entendiendo qué pasa."],
          ["En progreso", "Se está resolviendo."],
          ["En espera", "Falta algo de la clínica (una captura, un dato, que pruebe)."],
          ["Resuelto", "Está solucionado; se le avisó a la clínica."],
          ["Cerrado", "Confirmado o sin novedades. No se vuelve a tocar."],
        ],
      },
    ],
  },
  {
    id: "tiempos",
    titulo: "4. Prioridades y tiempos",
    resumen: "Cuánto tiempo hay para cada ticket antes de que se ponga en rojo.",
    bloques: [
      {
        tipo: "tabla",
        columnas: ["Prioridad", "Tiempo para resolver", "Ejemplos"],
        filas: [
          ["Alta", "4 horas", "La clínica no puede entrar, no puede dar turnos o cobrar, se ven datos de otra clínica, falla para varias clínicas."],
          ["Media", "24 horas", "Una función no anda pero hay otra forma de seguir trabajando; factura o WhatsApp que no salen."],
          ["Baja", "72 horas", "Consultas de uso, pedidos de mejora, detalles de pantalla."],
        ],
      },
      {
        tipo: "aviso",
        texto:
          "El reloj corre desde que se abre el ticket hasta que se marca «Resuelto». Si se pasa del tiempo, el ticket se pone en rojo. Si ves que no vas a llegar, avisale a la clínica antes y dejalo anotado.",
      },
    ],
  },
  {
    id: "modo-soporte",
    titulo: "5. Entrar a una clínica (modo soporte)",
    resumen: "Ver lo que ve la clínica, sin tocar nada y quedando registrado.",
    bloques: [
      {
        tipo: "pasos",
        items: [
          "Andá a «Clínicas clientes», abrí la clínica y tocá «Entrar como (soporte)».",
          "Escribí el motivo (por ejemplo: «Ticket 123: no aparece la agenda de la Dra. Pérez»).",
          "Se abre en otra pestaña: ves lo mismo que su Administrador, pero no podés cambiar nada ni ver el chat interno.",
          "Dura 30 minutos. Queda en la auditoría quién entró, cuándo, el motivo y qué miró.",
        ],
      },
      {
        tipo: "aviso",
        texto:
          "Nunca le pidas a una clínica su contraseña ni su código de verificación. Si hay que cambiar algo dentro de la clínica, se lo explicás a su Administrador para que lo haga él.",
      },
    ],
  },
  {
    id: "casos",
    titulo: "6. Los casos más comunes",
    resumen: "Qué revisar y cómo resolver lo que más se repite.",
    bloques: [
      {
        tipo: "caso",
        titulo: "No puede entrar / olvidó la contraseña",
        sintoma: "«No me deja entrar», «me dice clave incorrecta», «no me llega el código».",
        revisar: [
          "Que esté entrando por la dirección de SU clínica (cada clínica tiene la suya).",
          "Ficha de clínica: si está suspendida por falta de pago, no es un problema técnico.",
          "Si probó muchas veces seguidas, el ingreso queda frenado un rato por seguridad.",
        ],
        resolver: [
          "Que use «Olvidé mi contraseña» en la pantalla de ingreso: le llega un correo para crear una nueva.",
          "Si no le llega el correo: que revise correo no deseado y que el correo esté bien escrito.",
          "Si es un integrante del equipo de la clínica, el Administrador de la clínica puede revisarle el acceso.",
        ],
        escalar: "Si el correo no sale para nadie (mirá «Estado del sistema › Correos»): incidente y aviso al Dueño.",
      },
      {
        tipo: "caso",
        titulo: "Perdió o le robaron el celular (verificación en dos pasos)",
        sintoma: "«Me pide el código de 6 números y no tengo el celular», «cambié de celular y ya no me llegan los códigos».",
        revisar: [
          "Si tiene los códigos de recuperación (los que se descargan al activar): con uno de esos entra al toque.",
          "Si todavía tiene la sesión abierta en la compu: puede quitarla con su contraseña en «Mi cuenta › Seguridad» y activarla de nuevo con el celular nuevo.",
          "Si es alguien del equipo de la clínica: el Administrador de su clínica se la quita desde «Seguridad › Personas».",
          "Confirmá que es esa persona: llamala al teléfono de la ficha o pedile al Administrador de la clínica que lo confirme. Nunca solo por un mensaje o un correo.",
        ],
        resolver: [
          "Si es el Administrador de la clínica (o nadie de la clínica puede): «Clínicas clientes» › la clínica › «Celular perdido (quitar 2.º paso)», con el correo de la persona y el motivo.",
          "Se le cierran las sesiones abiertas (por si le robaron el celular), le llega un correo de aviso y queda en la auditoría.",
          "Decile que entre con su correo y su contraseña, que vuelva a activar la verificación con el celular nuevo y que guarde los códigos de recuperación en la compu o en papel.",
          "Alguien de nuestro equipo (panel): el Dueño lo resuelve en «Equipo y accesos» › «Celular perdido»; al volver a entrar escanea un QR nuevo.",
        ],
        escalar: "Si es el Dueño y no tiene ni la sesión abierta ni los códigos: lo reinicia quien administra el servidor (comando admin:reiniciar-2fa).",
      },
      {
        tipo: "caso",
        titulo: "Clínica suspendida o pago rechazado",
        sintoma: "«Me dice que mi cuenta está suspendida», «no puedo usar un módulo».",
        revisar: ["Ficha de clínica: estado de pago y plan.", "Si el módulo que pide está incluido en su plan."],
        resolver: [
          "No es técnico: pasáselo a Atención a clínicas / Pagos y cobranza.",
          "Si el módulo no está en su plan, explicale qué plan lo incluye (sin prometer precios: eso lo da el Dueño o Atención).",
        ],
      },
      {
        tipo: "caso",
        titulo: "La factura electrónica no sale (Argentina)",
        sintoma: "«Me sale comprobante de prueba», «ARCA rechazó la factura», «no me da el CAE».",
        revisar: [
          "Facturación › Datos fiscales de la clínica: CUIT, punto de venta y condición.",
          "Que la clínica haya delegado en ARCA el servicio «Facturación electrónica» al CUIT de Cloud Esther.",
          "Que haya tocado «Probar conexión» después de cargar o cambiar los datos.",
          "Estado del sistema › ARCA.",
        ],
        resolver: [
          "Si dice «comprobante de prueba»: la clínica todavía no conectó ARCA. Guiala para delegar y probar.",
          "Si ARCA rechaza por el CUIT del cliente o la condición: corregir los datos del paciente o el tipo (Factura A solo a Responsable Inscripto con CUIT).",
          "Para anular, se hace una Nota de crédito desde el comprobante (no se borra).",
        ],
        escalar: "Si falla para todas las clínicas o el certificado está por vencer: aviso al Dueño (Soporte › Conexiones).",
      },
      {
        tipo: "caso",
        titulo: "WhatsApp no manda los recordatorios",
        sintoma: "«No les llegan los recordatorios a los pacientes», «el Agente IA no contesta».",
        revisar: [
          "Automatizaciones › Conexión de la clínica: que diga conectado y con qué número.",
          "Que la plantilla de avisos esté aprobada por Meta (al conectar, Meta la revisa; puede tardar).",
          "Que el número no se esté usando también en la app común de WhatsApp.",
          "Automatizaciones › Ejecuciones: qué error dio el envío.",
        ],
        resolver: [
          "Si no está conectado: que la clínica toque «Conectar WhatsApp» y siga la ventana de Meta.",
          "Si Meta rechazó la plantilla: aviso al Dueño.",
          "Si el error dice pago o límite: la clínica tiene que cargar o revisar su tarjeta en Meta (Meta le cobra a la clínica).",
        ],
      },
      {
        tipo: "caso",
        titulo: "La IA contesta cosas genéricas",
        sintoma: "«Esther no entiende», «responde siempre lo mismo».",
        revisar: ["Estado del sistema › Inteligencia artificial: si dice que no responde, muestra el motivo."],
        resolver: ["Si la IA está caída, es general: incidente y aviso al Dueño. La clínica puede seguir trabajando igual."],
      },
      {
        tipo: "caso",
        titulo: "«Estamos actualizando la página» o la página tarda",
        sintoma: "Pantalla de actualización, carga lenta la primera vez.",
        revisar: ["Si salió una versión nueva hace un rato.", "Estado del sistema: servidor y base de datos."],
        resolver: [
          "Que toque «Recargar»: baja la versión nueva y sigue donde estaba (los datos quedan guardados).",
          "La primera carga del día puede tardar unos segundos más.",
        ],
        escalar: "Si tarda más de un minuto o pasa en varias clínicas: incidente.",
      },
      {
        tipo: "caso",
        titulo: "«No me aparecen los datos» / «se borró algo»",
        sintoma: "No ve un paciente, un turno o un cobro que había cargado.",
        revisar: [
          "Filtros de la pantalla y la sede elegida (en clínicas con varias sedes).",
          "Que lo esté buscando con el mismo usuario o con permisos para verlo.",
          "Entrar en modo soporte y buscarlo.",
        ],
        resolver: [
          "La mayoría de las veces es un filtro o la sede: mostrale dónde cambiarlo.",
          "Si de verdad falta, no prometas recuperarlo: hay respaldos diarios, pero restaurar lo decide el Dueño.",
        ],
        escalar: "Siempre que se hayan perdido datos de verdad.",
      },
      {
        tipo: "caso",
        titulo: "Ve datos de otra clínica o algo raro con la privacidad",
        sintoma: "Aparece un paciente que no es suyo, o alguien entró sin permiso.",
        revisar: ["Qué ve exactamente (captura), con qué usuario y desde cuándo."],
        resolver: ["No toques nada y no lo comentes fuera del equipo."],
        escalar: "Siempre y en el momento, prioridad Alta: aviso directo al Dueño.",
      },
      {
        tipo: "caso",
        titulo: "Pedidos de exportar o borrar datos, o dar de baja",
        sintoma: "«Quiero llevarme mis datos», «borren a este paciente», «quiero dar de baja la cuenta».",
        revisar: ["Que lo pida el Administrador de la clínica (no cualquier integrante)."],
        resolver: ["Registralo en el ticket y pasáselo al Dueño. Soporte no borra ni da de baja."],
        escalar: "Siempre.",
      },
      {
        tipo: "caso",
        titulo: "Un error real del sistema",
        sintoma: "Un botón no hace nada, aparece un mensaje de error, algo calcula mal.",
        revisar: [
          "Repetirlo vos en modo soporte o en la demo, con los mismos pasos.",
          "Pedir captura, navegador, celular o computadora, y la hora en que pasó.",
        ],
        resolver: [
          "Ticket con categoría «Error del sistema»: pasos exactos para repetirlo, qué esperaba y qué pasó.",
          "Si hay una forma de seguir trabajando mientras tanto, explicásela a la clínica.",
        ],
        escalar: "Al Dueño, con el ticket completo. Si afecta a varias clínicas: incidente.",
      },
    ],
  },
  {
    id: "incidentes",
    titulo: "7. Incidentes (cuando afecta a muchas clínicas)",
    resumen: "Qué hacer si algo se cae para todos.",
    bloques: [
      {
        tipo: "pasos",
        items: [
          "Confirmá que no es una sola clínica (dos o más avisos parecidos, o Estado del sistema en rojo).",
          "Abrí un incidente en «Incidentes» con qué pasa, desde qué hora y a quiénes afecta.",
          "Avisale al Dueño enseguida.",
          "Asociá los tickets que lleguen por lo mismo, para no responder cada uno por separado.",
          "Actualizá el incidente cada vez que haya novedades y cerralo cuando quede resuelto, con qué se hizo.",
        ],
      },
    ],
  },
  {
    id: "escribir",
    titulo: "8. Cómo escribirle a una clínica",
    resumen: "Tono y forma de las respuestas.",
    bloques: [
      {
        tipo: "lista",
        items: [
          "Palabras simples, sin términos técnicos. Tratá de «vos» y con respeto.",
          "Primero lo que tiene que hacer, después la explicación (si hace falta).",
          "Pasos cortos y numerados, uno por línea.",
          "No prometas fechas ni funciones nuevas: decí que lo pasás al equipo.",
          "Cerrá siempre con qué sigue: «Probalo y contame», o «Te escribo cuando esté».",
        ],
      },
      {
        tipo: "texto",
        texto:
          "Ejemplo: «Hola Ana, ya lo revisamos. Para volver a entrar: 1) tocá ‘Olvidé mi contraseña’, 2) abrí el correo que te llega, 3) creá una clave nueva. Si en 10 minutos no te llegó el correo, avisame por acá y lo vemos juntos.»",
      },
    ],
  },
  {
    id: "reglas",
    titulo: "9. Reglas de oro",
    resumen: "Lo que no se negocia.",
    bloques: [
      {
        tipo: "lista",
        items: [
          "Nunca pidas ni anotes contraseñas, códigos de verificación ni datos de tarjetas.",
          "Antes de quitarle la verificación en dos pasos a alguien, confirmá que es esa persona (llamada al teléfono de la ficha o confirmación del Administrador de la clínica).",
          "Los datos de los pacientes son de la clínica: no se sacan del sistema, no se comparten, no se mandan por WhatsApp personal.",
          "Entrá a una clínica solo con un motivo real y anotado.",
          "Todo queda en el ticket: lo que hiciste, lo que dijiste y lo que falta.",
          "Si no sabés, no inventes: preguntá o escalá.",
          "Lo que se resuelve más de una vez, se escribe en «Guías y soluciones».",
        ],
      },
    ],
  },
  {
    id: "escalar",
    titulo: "10. Cuándo pasarle algo al Dueño",
    resumen: "Lo que soporte no decide solo.",
    bloques: [
      {
        tipo: "lista",
        items: [
          "Cualquier problema de privacidad o seguridad (en el momento).",
          "Pérdida de datos o pedido de restaurar un respaldo.",
          "Algo que afecta a varias clínicas (incidente).",
          "Pedidos de borrar datos, exportar todo o dar de baja.",
          "Temas de precios, planes, descuentos o reclamos de cobro.",
          "Conexiones de Cloud Esther: certificado de ARCA, app de Meta (WhatsApp), IA.",
          "Si el Dueño perdió el celular y no tiene los códigos de recuperación.",
          "Un error del sistema que no tiene forma de evitarse.",
        ],
      },
    ],
  },
];

const textoDe = (c: Capitulo) =>
  [
    c.titulo,
    c.resumen,
    ...c.bloques.flatMap((b) =>
      b.tipo === "texto" || b.tipo === "aviso"
        ? [b.texto]
        : b.tipo === "pasos" || b.tipo === "lista"
          ? b.items
          : b.tipo === "tabla"
            ? b.filas.flat()
            : [b.titulo, b.sintoma, ...b.revisar, ...b.resolver, b.escalar ?? ""],
    ),
  ]
    .join(" ")
    .toLowerCase();

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

function VerBloque({ b }: { b: Bloque }) {
  if (b.tipo === "texto") return <p className="text-sm leading-relaxed text-foreground/90">{b.texto}</p>;
  if (b.tipo === "aviso")
    return <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-relaxed text-amber-900">{b.texto}</p>;
  if (b.tipo === "pasos")
    return (
      <ol className="space-y-1.5">
        {b.items.map((t, i) => (
          <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    );
  if (b.tipo === "lista")
    return (
      <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed marker:text-primary/60">
        {b.items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    );
  if (b.tipo === "tabla")
    return (
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-muted/50">
            <tr>
              {b.columnas.map((c) => (
                <th key={c} className="px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.filas.map((f, i) => (
              <tr key={i} className="border-t border-border/60 align-top">
                {f.map((c, j) => (
                  <td key={j} className={`px-3 py-2 ${j === 0 ? "font-medium" : "text-muted-foreground"}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <p className="text-sm font-semibold">{b.titulo}</p>
      <p className="mt-1 text-[12.5px] italic text-muted-foreground">{b.sintoma}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Qué revisar</p>
          <ul className="list-disc space-y-1 pl-4 text-[13px] leading-relaxed">
            {b.revisar.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Cómo resolverlo</p>
          <ul className="list-disc space-y-1 pl-4 text-[13px] leading-relaxed">
            {b.resolver.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
      {b.escalar && (
        <p className="mt-3 text-[12.5px]">
          <Pildora tono="alerta">Escalar</Pildora> <span className="text-muted-foreground">{b.escalar}</span>
        </p>
      )}
    </div>
  );
}

export function ManualSoporte() {
  const [buscar, setBuscar] = useState("");
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set(["rol"]));
  const q = sinAcentos(buscar.trim().toLowerCase());
  const visibles = useMemo(() => (q ? MANUAL.filter((c) => sinAcentos(textoDe(c)).includes(q)) : MANUAL), [q]);
  const estaAbierto = (id: string) => !!q || abiertos.has(id);
  const alternar = (id: string) =>
    setAbiertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="space-y-4">
      <Seccion
        titulo="Manual del equipo de soporte"
        descripcion="Guía para capacitar a quien entra a soporte: qué hace cada uno, la rutina, cómo se atiende un ticket, los casos más comunes y cuándo escalar. Las soluciones que se van aprendiendo se guardan en «Guías y soluciones»."
        acciones={
          <Button size="sm" variant="outline" onClick={() => (setAbiertos(new Set(MANUAL.map((c) => c.id))), setTimeout(() => window.print(), 50))}>
            <Printer className="mr-1.5 h-4 w-4" /> Imprimir
          </Button>
        }
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            className={`${INPUT} pl-9`}
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar en el manual (por ejemplo: contraseña, WhatsApp, factura)"
            aria-label="Buscar en el manual"
          />
        </div>
      </Seccion>

      {visibles.length === 0 && <p className="px-1 text-sm text-muted-foreground">No hay nada en el manual con «{buscar}». Probá con otra palabra o buscá en «Guías y soluciones».</p>}

      {visibles.map((c) => (
        <section key={c.id} className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
          <button
            type="button"
            onClick={() => alternar(c.id)}
            aria-expanded={estaAbierto(c.id)}
            className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-muted/40"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{c.titulo}</span>
              <span className="block text-xs text-muted-foreground">{c.resumen}</span>
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${estaAbierto(c.id) ? "rotate-180" : ""}`} />
          </button>
          {estaAbierto(c.id) && (
            <div className="space-y-3 border-t border-border/60 px-5 py-4">
              {c.bloques.map((b, i) => (
                <VerBloque key={i} b={b} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
