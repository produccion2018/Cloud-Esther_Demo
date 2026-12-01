/* Ubicación: src/lib/admin/tipos-empresa.ts
   Módulos internos para administrar la empresa Cloud Esther (no las clínicas clientes):
   personal, asistencia, ausencias, documentación, nómina, pagos, anticipos, gastos,
   proveedores, contratos, soporte técnico, incidentes, tareas, notificaciones y auditoría
   del panel. Son los mismos objetos que devolverá el backend. */

/* ───────────── Personal ───────────── */

export type Empleado = {
  id: string;
  nombre: string;
  documento: string;
  cargo: string;
  area: "Dirección" | "Desarrollo" | "Soporte" | "Comercial" | "Administración" | "Otra";
  ingreso: string; // día ISO
  contratacion: "Relación de dependencia" | "Monotributo / factura" | "Freelance" | "Pasantía";
  /** Sueldo base mensual (dato sensible: solo Dueño y Socio). */
  sueldoBase: number;
  moneda: "ARS" | "USD" | "UYU" | "CLP";
  jornadaHoras: number; // horas semanales
  horario: string; // ej. «Lun a Vie 9 a 18»
  estado: "Activo" | "Licencia" | "Baja";
  email: string;
  telefono: string;
};

export type Asistencia = {
  id: string;
  empleadoId: string;
  fecha: string; // día ISO
  entrada: string; // HH:MM
  salida: string; // HH:MM ("" si todavía no salió)
  horasExtra: number;
  tipo: "Presente" | "Llegada tarde" | "Ausente" | "Ausente justificado";
  observaciones: string;
};

export type Ausencia = {
  id: string;
  empleadoId: string;
  tipo: "Vacaciones" | "Licencia médica" | "Licencia por estudio" | "Licencia personal" | "Otra";
  desde: string;
  hasta: string;
  estado: "Solicitada" | "Aprobada" | "Rechazada";
  observaciones: string;
};

export type DocumentoInterno = {
  id: string;
  titulo: string;
  categoria:
    | "Contrato laboral"
    | "Recibo de sueldo"
    | "Legajo"
    | "Política interna"
    | "Contrato comercial"
    | "Otro";
  empleadoId: string | null;
  fecha: string;
  vence: string | null;
  /** Nombre del archivo */
  archivo: string;
  /** Dirección del archivo en Cloudinary (el archivo nunca se guarda en la base de datos) */
  archivoUrl?: string | null;
};

/* ───────────── Nómina y pagos ───────────── */

export type ConceptoNomina = {
  id: string;
  nombre: string;
  tipo: "Haber" | "Descuento";
  importe: number;
};

export type Liquidacion = {
  id: string;
  empleadoId: string;
  periodo: string; // AAAA-MM
  jurisdiccion: string; // país / régimen configurable
  conceptos: ConceptoNomina[];
  estado: "Borrador" | "Aprobada";
  creada: string;
};

export type PagoNomina = {
  id: string;
  liquidacionId: string;
  empleadoId: string;
  periodo: string;
  importe: number;
  fecha: string;
  metodo: "Transferencia" | "Efectivo" | "Cheque" | "Otro";
  referencia: string;
  observaciones: string;
};

export type Anticipo = {
  id: string;
  empleadoId: string;
  periodo: string; // período en que se descuenta
  importe: number;
  fecha: string;
  observaciones: string;
};

/* ───────────── Gastos, proveedores y contratos ───────────── */

export type Proveedor = {
  id: string;
  nombre: string;
  rubro: string;
  contacto: string;
  email: string;
  telefono: string;
};

export type Gasto = {
  id: string;
  fecha: string;
  categoria:
    | "Infraestructura y servidores"
    | "Software y licencias"
    | "Marketing"
    | "Oficina"
    | "Servicios profesionales"
    | "Impuestos"
    | "Otro";
  descripcion: string;
  proveedorId: string | null;
  importe: number;
  moneda: "ARS" | "USD";
  comprobante: string;
  estado: "Pendiente" | "Pagado";
};

export type Contrato = {
  id: string;
  titulo: string;
  contraparte: string;
  tipo: "Proveedor" | "Cliente" | "Laboral" | "Otro";
  inicio: string;
  fin: string | null;
  importe: number | null;
  estado: "Vigente" | "Por renovar" | "Finalizado";
};

/* ───────────── Soporte técnico, incidentes y tareas ───────────── */

export type EstadoTicket =
  "Nuevo" | "En revisión" | "En progreso" | "En espera" | "Resuelto" | "Cerrado";

export type TicketSoporte = {
  id: string;
  asunto: string;
  descripcion: string;
  clinica: string; // «Interno» si no es de una clínica
  categoria:
    "Acceso" | "Facturación" | "Error del sistema" | "Consulta" | "Mejora" | "Integraciones";
  prioridad: "Alta" | "Media" | "Baja";
  estado: EstadoTicket;
  responsable: string | null;
  abierto: string; // ISO
  resuelto: string | null; // ISO
  notasInternas: { fecha: string; autor: string; texto: string }[];
  historial: { fecha: string; autor: string; cambio: string }[];
};

/* Atención a clínicas: la secretaría / mesa de atención de CLOUD ESTHER (nuestro equipo) que
   atiende a las clínicas clientes. No es la secretaría de una clínica: esa trabaja dentro del
   Portal administrativo de cada clínica, con sus propios datos y aislada por empresa. */
export type TipoAtencion =
  | "Consulta"
  | "Mensaje interno"
  | "Llamada"
  | "Solicitud administrativa"
  | "Seguimiento"
  | "Incidencia";
export type EstadoAtencion = "Nuevo" | "En curso" | "Esperando a la clínica" | "Resuelto";

export type CasoAtencion = {
  id: string;
  clinica: string;
  tipo: TipoAtencion;
  canal: "Teléfono" | "WhatsApp" | "Email" | "Chat" | "Reunión";
  asunto: string;
  detalle: string;
  contacto: string; // persona de la clínica
  prioridad: "Alta" | "Media" | "Baja";
  estado: EstadoAtencion;
  responsable: string | null;
  creado: string; // ISO
  proximoSeguimiento: string | null; // yyyy-mm-dd
  /** Si se derivó a Soporte técnico, id del ticket. */
  ticket: string | null;
  mensajes: { fecha: string; autor: string; texto: string; interno: boolean }[];
  historial: { fecha: string; autor: string; cambio: string }[];
};

export type Incidente = {
  id: string;
  titulo: string;
  impacto: "Crítico" | "Alto" | "Medio" | "Bajo";
  estado: "Abierto" | "Mitigado" | "Resuelto";
  inicio: string;
  fin: string | null;
  descripcion: string;
};

export type TareaInterna = {
  id: string;
  titulo: string;
  responsable: string | null;
  vence: string | null;
  estado: "Pendiente" | "En curso" | "Hecha";
};

/* ───────────── Notificaciones y auditoría del panel ───────────── */

export type CategoriaNotificacion =
  "Clínicas" | "Suscripciones" | "Pagos" | "Comercial" | "Soporte" | "Seguridad" | "Sistema";

/** Qué le llega a cada persona del panel y por dónde (lo elige ella en Notificaciones › Preferencias). */
export type CanalesNotificacion = { panel: boolean; correo: boolean; push: boolean };
export type PreferenciasNotificaciones = {
  categorias: Record<CategoriaNotificacion, CanalesNotificacion>;
  /** Por correo y push solo lo de prioridad Alta */
  soloImportantes: boolean;
};
export type EstadoPreferencias = {
  preferencias: PreferenciasNotificaciones;
  push: { disponible: boolean; clavePublica: string | null; dispositivos: number };
};

export type Notificacion = {
  id: string;
  fecha: string;
  categoria: CategoriaNotificacion;
  prioridad: "Alta" | "Media" | "Baja";
  titulo: string;
  detalle: string;
  enlace: string | null;
  leida: boolean;
  archivada: boolean;
};

export type SesionPanel = {
  id: string;
  usuario: string;
  email: string;
  rol: string;
  inicio: string;
  ultimaActividad: string;
  fin: string | null;
  cierre: "Manual" | "Inactividad" | null;
  dispositivo: string;
  navegador: string;
  /** Dirección IP: la completa el backend (el navegador no la conoce). */
  ip?: string | null;
  /** Secciones del panel visitadas durante la sesión (módulo utilizado). */
  secciones?: string[];
};

export type IntentoFallido = {
  id: string;
  fecha: string;
  email: string;
  motivo: string;
  dispositivo: string;
  navegador: string;
};

/* ───────────── Países donde opera Cloud Esther ───────────── */

export type EstadoPais = "Activo" | "Próximamente" | "Pausado";

/** País habilitado para vender Cloud Esther: moneda, facturación e impuestos de cada uno. */
export type PaisOperacion = {
  id: string;
  /** Código ISO de dos letras (AR, UY, CL…). */
  codigo: string;
  nombre: string;
  estado: EstadoPais;
  moneda: string;
  /** Organismo o sistema de facturación electrónica del país. */
  facturacion: string;
  impuesto: string;
  zonaHoraria: string;
  /** Fecha en que se habilitó la venta (ISO, día) o vacío si todavía no. */
  desde: string;
  notas: string;
};

/* ───────────── Atención y Soporte: llamadas, respuestas listas y guías ───────────── */

/** Llamada registrada: por teléfono, WhatsApp (gratis) o videollamada. */
export type Llamada = {
  id: string;
  fecha: string; // ISO
  direccion: "Entrante" | "Saliente";
  clinica: string;
  contacto: string;
  telefono: string;
  duracionMin: number;
  resultado: "Atendida" | "No atendió" | "Ocupado" | "Buzón de voz" | "Número equivocado";
  motivo: string;
  notas: string;
  atendio: string;
  casoId: string | null;
  origen: "Manual" | "Pedido web";
  medio: "Teléfono" | "WhatsApp" | "Videollamada";
  proximoSeguimiento: string | null; // yyyy-mm-dd
};

/** «Te llamamos gratis»: una clínica pidió desde la web que la llamen. */
export type PedidoLlamada = {
  id: string;
  fecha: string; // ISO
  nombre: string;
  telefono: string;
  pais: string; // AR, CL…
  clinica: string;
  motivo: string;
  horario: "Cuanto antes" | "Mañana (9 a 12)" | "Mediodía (12 a 15)" | "Tarde (15 a 19)";
  estado: "Pendiente" | "Llamado" | "No contestó" | "Descartado";
  atendidoPor: string | null;
  llamadaId: string | null;
  notas: string;
  origen: "Web";
};

/** Respuesta lista para copiar (WhatsApp, correo). */
export type Plantilla = {
  id: string;
  titulo: string;
  area: "Atención" | "Soporte" | "Marketing";
  canal: "WhatsApp" | "Email" | "General";
  texto: string;
  etiquetas: string[];
};

/** Guía de Soporte: un problema común y cómo se resuelve. */
export type Guia = {
  id: string;
  titulo: string;
  categoria: TicketSoporte["categoria"];
  problema: string;
  solucion: string;
  etiquetas: string[];
  autor: string;
  actualizada: string; // yyyy-mm-dd
};

/* ───────────── Redes y marketing ───────────── */

export type RedSocial = "Instagram" | "Facebook" | "TikTok" | "LinkedIn" | "YouTube" | "X" | "WhatsApp" | "Otra";

export type Publicacion = {
  id: string;
  red: RedSocial;
  fecha: string; // yyyy-mm-dd
  hora: string; // HH:MM o ""
  titulo: string;
  texto: string;
  hashtags: string;
  estado: "Idea" | "En preparación" | "Lista" | "Publicada";
  campanaId: string | null;
  enlace: string;
  responsable: string | null;
  alcance: number;
  interacciones: number;
  mensajes: number;
};

export type Campana = {
  id: string;
  nombre: string;
  objetivo: string;
  redes: RedSocial[];
  desde: string;
  hasta: string | null;
  presupuesto: number | null;
  moneda: "USD" | "ARS";
  estado: "Planificada" | "Activa" | "Terminada";
  alcance: number;
  clics: number;
  mensajes: number;
  demos: number;
  clientes: number;
  notas: string;
};

export type IdeaMarketing = {
  id: string;
  tipo: "Texto" | "Hashtags" | "Idea" | "Imagen / video";
  titulo: string;
  contenido: string;
  red: RedSocial | null;
  etiquetas: string[];
};

/** Interesado que escribió por redes: se sigue hasta que prueba el demo o contrata. */
export type ContactoRed = {
  id: string;
  fecha: string; // yyyy-mm-dd
  red: RedSocial;
  nombre: string;
  usuario: string;
  telefono: string;
  email: string;
  pais: string;
  clinica: string;
  mensaje: string;
  estado: "Nuevo" | "Contactado" | "Probando demo" | "Contrató" | "Descartado";
  responsable: string | null;
  campanaId: string | null;
  proximoContacto: string | null;
  notas: { fecha: string; autor: string; texto: string }[];
};

/* ───────────── Uso de herramientas de IA del equipo (solo Dueño y Socio) ───────────── */

export type HerramientaIA = "ChatGPT" | "Claude" | "Gemini" | "Generador de video" | "Generador de imágenes" | "Otra";

/** Cuánto puede gastar una persona por mes en una herramienta de IA. */
export type PresupuestoIA = {
  id: string;
  persona: string;
  herramienta: HerramientaIA;
  periodo: string; // AAAA-MM
  montoUSD: number;
  notas: string;
};

/** Lo que consumió (se copia del panel de facturación de cada herramienta). */
export type ConsumoIA = {
  id: string;
  fecha: string; // yyyy-mm-dd
  persona: string;
  herramienta: HerramientaIA;
  para: string;
  cantidad: number;
  unidad: "Videos" | "Imágenes" | "Textos" | "Minutos" | "Créditos" | "Otro";
  costoUSD: number;
  enlace: string;
  notas: string;
};
