export type Plan = {
  id: string;
  name: string;
  tagline: string;
  /** Los precios se cargan desde el panel administrativo (backend). */
  price?: string;
  setup?: string;

  /** Límite de sucursales dentro del tenant/organización. */
  branches: string;

  /**
   * Usuarios internos del tenant:
   * odontólogos, asistentes, secretarias, administradores, etc.
   * Se mantiene `users` por compatibilidad con PlanCards.
   */
  users: string;

  /**
   * Se mantiene el campo por compatibilidad con componentes existentes.
   * Comercialmente se muestra como pacientes registrados, no como
   * "usuarios externos", ya que los pacientes no son necesariamente
   * usuarios del sistema.
   */
  externalUsers: string;

  /**
   * Se mantiene por compatibilidad.
   * Vacío mientras el portal de pacientes no forme parte de la oferta
   * comercial activa del producto.
   */
  portalLimit: string;

  support: string;
  modules: string;
  features: string[];
  featured?: boolean;
};

/**
 * Los planes no incluyen precios:
 * se cargan desde el panel administrativo.
 *
 * Arquitectura comercial:
 * Start → Pro → Plus → Enterprise
 *
 * Cloud Esther funciona como SaaS multitenant.
 * Los límites indicados corresponden a cada tenant/organización.
 */
export const plans: Plan[] = [
  {
    id: "esencial",
    name: "Start",
    tagline: "Para el odontólogo independiente o la clínica que empieza.",
    branches: "1 sucursal",
    users: "Hasta 5 usuarios internos",
    externalUsers: "Hasta 500 pacientes activos",
    portalLimit: "",
    support: "Soporte por email",
    modules: "Módulos esenciales",
    features: [
      "Cada usuario en 2 dispositivos a la vez (ej. celular y computadora)",
      "Agenda y turnos por día y semana, con sala de espera",
      "Recordatorios de turnos por WhatsApp desde el número de tu clínica",
      "Feriados del país cargados solos y días que cerrás",
      "Pacientes, historia clínica con plantillas y odontograma 2D",
      "Recetas e indicaciones en PDF con tu logo",
      "Tratamientos y estudios clínicos (imágenes desde el celular)",
      "Laboratorio: trabajos, estados y fechas de entrega",
      "Equipo: integrantes, especialidades, horarios y sedes",
      "Comunicación con pacientes y chat interno del equipo",
      "Notificaciones, tareas y «Tu día» cada mañana",
      "Avisos al celular aunque la app esté cerrada",
      "Descargá todos tus datos en Excel cuando quieras",
      "Verificación en dos pasos para cada persona del equipo",
      "Turnos online como módulo adicional",
    ],
  },

  {
    id: "profesional",
    name: "Pro",
    tagline: "Para clínicas en crecimiento que quieren ordenar la plata.",
    branches: "Hasta 3 sucursales",
    users: "Hasta 15 usuarios internos",
    externalUsers: "Hasta 2.000 pacientes activos",
    portalLimit: "",
    support: "Soporte prioritario",
    modules: "Módulos esenciales + gestión",
    features: [
      "Cada usuario en 2 computadoras, 2 celulares y 1 tablet a la vez",
      "Todo lo del plan Start",
      "Página de turnos online: tus pacientes reservan solos las 24 h",
      "Agenda avanzada: vista mensual, bloqueos y lista de espera",
      "Odontograma 2D completo: dentición temporal y mixta, historial y exportación",
      "Presupuestos que el paciente aprueba con su firma desde el celular",
      "Opciones A / B y de presupuesto aprobado a turnos en la agenda",
      "«Cobrar hoy», cuenta corriente y recibos con tu logo",
      "Link de pago con Mercado Pago o la billetera de tu país",
      "Cierre de caja simple con resumen por WhatsApp",
      "Analítica: cómo está tu clínica y qué conviene hacer ahora",
      "Calendario del celular para cada profesional (Google Calendar / iPhone)",
      "Estudios y diagnóstico y laboratorio avanzado",
      "Configuración: modo oscuro y color del menú",
    ],
    featured: true,
  },

  {
    id: "avanzado",
    name: "Plus",
    tagline: "Para la clínica integral con más volumen.",
    branches: "Hasta 6 sucursales",
    users: "Hasta 40 usuarios internos",
    externalUsers: "Hasta 5.000 pacientes activos",
    portalLimit: "",
    support: "Soporte prioritario con atención ampliada",
    modules: "Módulos avanzados",
    features: [
      "Cada usuario en 3 computadoras, 3 celulares y 2 tablets a la vez",
      "Todo lo del plan Pro",
      "Esther Infinity: pregúntale a tu clínica y que haga cosas con tu confirmación",
      "Odontograma 3D con rayos X y simulador de sonrisa",
      "Notas de voz y audio clínico",
      "Finanzas: el mes en una pantalla, gastos con foto y vencimientos",
      "Cuánto deja cada profesional y cada tratamiento",
      "Inventario: el kit se descuenta solo y pedidos por WhatsApp",
      "Marketing: de dónde vienen tus pacientes, referidos y campañas medidas",
      "RRHH: fichaje desde el celular, vacaciones, licencias, comisiones y nómina",
      "Recordatorio automático de presupuestos y «Tu día» por WhatsApp",
      "Permisos por rol y auditoría",
      "Webhooks para conectar tu propio sistema",
      "Tu logo y tu color en documentos y páginas",
    ],
  },

  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Para grupos odontológicos y organizaciones con varias sedes.",
    branches: "Hasta 20 sucursales",
    users: "Hasta 150 usuarios internos",
    externalUsers: "Hasta 15.000 pacientes activos",
    portalLimit: "",
    support: "Soporte dedicado 24/7",
    modules: "Todos los módulos",
    features: [
      "Cada usuario en 5 computadoras, 5 celulares y 5 tablets a la vez",
      "Todo lo del plan Plus",
      "Agente 24/7 que atiende tu WhatsApp y da turnos solo",
      "Las 126 automatizaciones, listas para prender en un toque",
      "«¿Funciona?»: quién confirmó, aprobó, pagó o volvió después de cada mensaje",
      "Portal del paciente: turnos, papeles y pagos desde su celular",
      "Portal del profesional",
      "Multiempresa: hasta 5 empresas por cuenta corporativa",
      "Tablero del grupo con cada sede, sus cajas y sus turnos",
      "Mover turnos entre sedes con aviso al paciente",
      "Esther Infinity avanzada",
      "Seguridad avanzada y auditoría completa",
      "Gerente de cuenta asignado",
    ],
  },
];

/**
 * Comparación de módulos incluidos en cada plan.
 *
 * Orden:
 * 0 = Start
 * 1 = Pro
 * 2 = Plus
 * 3 = Enterprise
 *
 * Los límites pertenecen al tenant/organización correspondiente.
 */
export const comparison: { feature: string; values: string[] }[] = [
  { feature: "Sucursales", values: ["1", "Hasta 3", "Hasta 6", "Hasta 20"] },
  { feature: "Usuarios internos", values: ["Hasta 5", "Hasta 15", "Hasta 40", "Hasta 150"] },
  {
    feature: "Dispositivos por usuario a la vez",
    values: ["2 en total", "2 computadoras · 2 celulares · 1 tablet", "3 computadoras · 3 celulares · 2 tablets", "5 computadoras · 5 celulares · 5 tablets"],
  },
  { feature: "Pacientes activos", values: ["Hasta 500", "Hasta 2.000", "Hasta 5.000", "Hasta 15.000"] },
  { feature: "Empresas por cuenta", values: ["1", "1", "1", "Hasta 5"] },
  { feature: "Dashboard", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Agenda y turnos", values: ["Esencial", "Avanzada", "Completa", "Completa"] },
  { feature: "Recordatorios de turnos por WhatsApp", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Feriados del país y días que cerrás", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Página de turnos online", values: ["Adicional", "✓", "✓", "✓"] },
  { feature: "Pacientes", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Historia clínica", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Odontograma 2D", values: ["Esencial", "Completo", "—", "—"] },
  { feature: "Odontograma 3D con rayos X y simulador de sonrisa", values: ["—", "—", "✓", "Avanzado"] },
  { feature: "Recetas e indicaciones en PDF", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Tratamientos", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Estudios", values: ["Estudios clínicos", "Estudios y diagnóstico", "Avanzado", "Avanzado"] },
  { feature: "Laboratorio", values: ["Básico", "Avanzado", "Avanzado", "Avanzado"] },
  { feature: "Equipo: integrantes, especialidades, horarios y sedes", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Comunicación con pacientes", values: ["Básica", "✓", "Avanzada", "Avanzada"] },
  { feature: "Chat interno del equipo", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Notificaciones, tareas y «Tu día»", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Avisos al celular y por correo (cada persona elige)", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Presupuestos con firma del paciente", values: ["—", "✓", "✓", "✓"] },
  { feature: "Pagos, caja y cuenta corriente", values: ["—", "✓", "✓", "✓"] },
  { feature: "Link de pago (Mercado Pago o billeteras del país)", values: ["—", "✓", "✓", "✓"] },
  { feature: "Analítica y reportes", values: ["—", "✓", "Avanzada", "Avanzada"] },
  { feature: "Calendario del celular para cada profesional", values: ["—", "✓", "✓", "✓"] },
  { feature: "Finanzas", values: ["—", "—", "✓", "✓"] },
  { feature: "Inventario", values: ["—", "—", "✓", "✓"] },
  { feature: "Marketing y captación", values: ["—", "—", "✓", "Avanzado"] },
  { feature: "Recursos Humanos (fichaje, licencias, comisiones, nómina)", values: ["—", "—", "✓", "Avanzado"] },
  { feature: "Esther Infinity (IA)", values: ["—", "—", "✓", "Avanzada"] },
  { feature: "Notas de voz y audio clínico", values: ["—", "—", "✓", "✓"] },
  { feature: "Automatizaciones", values: ["Básicas", "Básicas", "Básicas", "Completas (126)"] },
  { feature: "Agente 24/7 por WhatsApp", values: ["—", "—", "—", "✓"] },
  { feature: "Permisos por rol y auditoría", values: ["—", "—", "✓", "Completa"] },
  { feature: "Webhooks para tu sistema", values: ["—", "—", "✓", "✓"] },
  { feature: "Tu logo y color en documentos y páginas", values: ["—", "—", "✓", "✓"] },
  { feature: "Portal del paciente", values: ["—", "—", "—", "✓"] },
  { feature: "Portal del profesional", values: ["—", "—", "—", "✓"] },
  { feature: "Multiempresa y tablero del grupo", values: ["—", "—", "—", "✓"] },
  { feature: "Descargar todos tus datos en Excel", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Verificación en dos pasos y cerrar sesiones a distancia", values: ["✓", "✓", "✓", "✓"] },
  { feature: "Soporte", values: ["Email", "Prioritario", "Atención ampliada", "24/7"] },
  { feature: "Gerente de cuenta", values: ["—", "—", "—", "✓"] },
];

/**
 * Módulos que pueden contratarse adicionalmente.
 *
 * Importante:
 * "Adicional" significa que el módulo puede comercializarse
 * fuera del paquete principal cuando Cloud Esther lo habilite.
 * No implica que todos los módulos puedan agregarse a cualquier
 * plan sin restricciones comerciales.
 */
export type AdditionalModule = {
  id: string;
  name: string;
  description: string;
  price?: string;
  billing?: string;
};

export const additionalModules: AdditionalModule[] = [
  {
    id: "turnos-online",
    name: "Turnos online",
    description: "Tu página para que los pacientes saquen turno solos, las 24 horas. Incluida desde Pro; Start la puede sumar.",
  },
  {
    id: "automatizaciones-n8n",
    name: "Automatizaciones completas",
    description: "Las 126 automatizaciones y el Agente 24/7 por WhatsApp. Incluidas en Enterprise; los demás planes las pueden sumar.",
  },
  {
    id: "esther-ia",
    name: "Esther Infinity",
    description: "La asistente que responde con los datos reales de tu clínica y hace cosas con tu confirmación.",
  },
  {
    id: "marketing",
    name: "Marketing y captación",
    description: "De dónde vienen tus pacientes, referidos, ideas para redes y campañas medidas con la agenda.",
  },
  {
    id: "inventario",
    name: "Inventario",
    description: "Stock, kits que se descuentan solos al atender y pedidos al proveedor por WhatsApp.",
  },
  {
    id: "recursos-humanos",
    name: "Recursos Humanos",
    description: "Fichaje desde el celular, vacaciones, licencias, comisiones y nómina.",
  },
  {
    id: "analitica-avanzada",
    name: "Analítica avanzada",
    description: "Cómo está tu clínica, metas del mes y resumen para el dueño por correo y WhatsApp.",
  },
  {
    id: "auditoria",
    name: "Auditoría",
    description: "Quién hizo qué y cuándo, para control interno y seguridad.",
  },
  {
    id: "integraciones",
    name: "Integraciones",
    description: "WhatsApp Business, Mercado Pago, calendario del celular y webhooks para tu sistema.",
  },
];

/**
 * Módulos disponibles para formularios de interés,
 * demostraciones y contratación.
 */
export const modulesOfInterest = [
  "Dashboard",
  "Agenda y gestión de turnos",
  "Gestión de pacientes",
  "Gestión clínica",
  "Historia clínica",
  "Odontograma 2D",
  "Odontograma 3D",
  "Recetas y tratamientos",
  "Estudios y diagnóstico",
  "Laboratorio",
  "Facturación y pagos",
  "Presupuestos",
  "Analítica y reportes",
  "Analítica avanzada",
  "Notificaciones",
  "Comunicación con pacientes",
  "Marketing y captación",
  "Inventario",
  "Recursos Humanos",
  "Automatizaciones inteligentes",
  "Directorio de clínicas y odontólogos",
  "Seguridad y control de accesos",
  "Auditoría",
  "Configuración",
  "Equipo profesional",
  "Administración multiempresa",
  "IA Esther",
  "Documentos",
  "Integraciones",
];

/**
 * Preguntas frecuentes.
 */
export const faqs = [
  {
    q: "¿En qué países funciona?",
    a: "En Argentina, Uruguay, Chile, Colombia, Perú, Ecuador, Paraguay, Costa Rica, Panamá, México y España. Cada clínica trabaja con su moneda, su identificación fiscal y los feriados de su país.",
  },
  {
    q: "¿Cómo me pagan mis pacientes?",
    a: "Les mandás un link de pago. Donde existe Mercado Pago, pagan online y la plata va directo a tu cuenta. Además pueden pagarte con la billetera de tu país (Nequi, Yape, Plin, SINPE Móvil, Yappy, Bizum, MODO…) o por transferencia, y avisar «Ya pagué» con el comprobante.",
  },
  {
    q: "¿Mis pacientes pueden sacar turno solos?",
    a: "Sí. Desde Pro tenés tu página de turnos online: el paciente elige el motivo, el profesional, el día y la hora, y el turno entra a tu agenda. Solo ofrece horarios libres de verdad (respeta horarios, ausencias, feriados y sedes).",
  },
  {
    q: "¿Puedo llevarme mis datos?",
    a: "Sí, cuando quieras. Desde Configuración descargás todos los datos de tu clínica en un Excel. Son tuyos.",
  },
  {
    q: "¿Cloud Esther sirve para cualquier clínica?",
    a: "Sí. Cloud Esther funciona como una plataforma SaaS multitenant para consultorios, clínicas con varias sucursales y organizaciones odontológicas.",
  },
  {
    q: "¿Cada clínica tiene sus propios datos?",
    a: "Sí. Cada empresa opera dentro de su propio tenant, con aislamiento de información, usuarios, pacientes, sucursales y permisos.",
  },
  {
    q: "¿Puedo cambiar de plan?",
    a: "Sí. Podés subir o bajar de plan según las necesidades de tu organización. La disponibilidad de módulos y límites se actualiza según el plan contratado.",
  },
  {
    q: "¿Puedo contratar módulos adicionales?",
    a: "Algunos módulos pueden contratarse por separado cuando estén disponibles para contratación adicional. Su disponibilidad depende del plan y de las condiciones comerciales vigentes.",
  },
  {
    q: "¿Puedo administrar varias sucursales?",
    a: "Sí. El plan Pro permite administrar hasta 3 sucursales, Plus hasta 6 y Enterprise hasta 20 sucursales dentro de la organización.",
  },
  {
    q: "¿Cuántos usuarios puedo tener?",
    a: "Start permite hasta 5 usuarios internos, Pro hasta 15, Plus hasta 40 y Enterprise hasta 150 usuarios internos.",
  },
  {
    q: "¿Cloud Esther permite administrar varias empresas?",
    a: "Sí. La administración multiempresa está disponible en Enterprise, con hasta 5 empresas por cuenta corporativa.",
  },
  {
    q: "¿Puedo migrar la información de mi clínica?",
    a: "La migración de información puede acompañarse durante el proceso de implementación, según el origen, formato y alcance de los datos.",
  },
  {
    q: "¿Existe período de prueba?",
    a: "Sí. Podés probar el demo completo: arranca en blanco, igual que tu clínica real, para que cargues tus propios datos y veas cómo funciona.",
  },
  {
    q: "¿El equipo de Cloud Esther puede ver los datos de mi clínica?",
    a: "Solo para ayudarte, y siempre en modo solo lectura: alguien de soporte puede ver tu sistema como lo ve el Administrador, sin poder cambiar nada ni ver el chat interno de tu equipo, durante 30 minutos como máximo. Cada acceso queda registrado con el motivo, te avisamos por correo y lo ves en tu sistema.",
  },
  {
    q: "¿Necesito instalar algún programa?",
    a: "No. Cloud Esther funciona en la nube y puede utilizarse desde un navegador compatible.",
  },
  {
    q: "¿Mis datos están protegidos?",
    a: "Sí. Los datos de cada clínica se guardan cifrados y separados de los de las demás. Cada persona entra con su usuario, puede activar la verificación en dos pasos y ve solo lo que su rol permite. Desde Plus tenés la auditoría: quién entró, desde dónde y qué cambió.",
  },
  {
    q: "¿Cloud Esther tiene inteligencia artificial?",
    a: "Sí. Esther Infinity (Plus y Enterprise) responde con los datos reales de tu clínica —turnos, deudas, caja, stock— y puede agendar turnos o mandar recordatorios con tu confirmación. Cada persona ve solo lo que le corresponde.",
  },
];
