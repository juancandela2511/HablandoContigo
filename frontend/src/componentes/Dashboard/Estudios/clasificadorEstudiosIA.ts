/**
 * ============================================================================
 * CLASIFICADOR SEMÁNTICO DINÁMICO DE ESTUDIOS Y RESPUESTAS ABIERTAS (clasificadorEstudiosIA.ts)
 * ============================================================================
 * PROPÓSITO:
 * Encasilla automáticamente respuestas de texto abierto sobre estudios, carreras
 * o profesiones (y temas abiertos en general):
 * - Si alguien escribe "sistemas" / "ing de sistemas" -> "Sistemas"
 * - Si alguien escribe "software" / "adso" / "programación" -> "Software"
 * - Si alguien escribe "data" / "ciencia de datos" / "analítica" -> "Data"
 * - Si alguien escribe "abogado" / "derecho" / "leyes" -> "Abogado / Derecho"
 * - Si alguien escribe cualquier otra profesión (ej. "arquitecto", "enfermero",
 *   "economista", "médico", etc.), crea dinámicamente su propia categoría
 *   para saber exactamente cuál es el punto fuerte de profesionales de la empresa.
 */

export interface DefinicionCategoriaEstudio {
  categoria: string
  palabrasClave: string[]
  habilidades: string[]
  usoRecomendado: string
  color: string
}

/**
 * Catálogo base de profesiones/carreras reconocidas con sus palabras clave.
 * Si el usuario escribe otra profesión fuera de esta lista, el sistema crea
 * dinámicamente el punto con el nombre capitalizado de esa profesión.
 */
export const CATALOGO_CATEGORIAS_ESTUDIO: DefinicionCategoriaEstudio[] = [
  {
    categoria: 'Tecnología, Sistemas, Software y Datos',
    palabrasClave: [
      'sistemas', 'software', 'data', 'datos', 'adso', 'programacion', 'programador',
      'desarrollo', 'desarrollador', 'informatica', 'computacion', 'redes',
      'telecomunicaciones', 'ciberseguridad', 'analitica', 'analytics', 'bi',
      'inteligencia artificial', 'ia', 'web', 'fullstack', 'ti', 'soporte',
      'electronica', 'mecatronica', 'telematica'
    ],
    habilidades: ['Desarrollo de Software & Sistemas', 'Analítica de Datos & IA', 'Infraestructura & Soporte TI'],
    usoRecomendado: 'Rama tecnológica ideal para automatización, desarrollo de sistemas, soporte TI y analítica de datos.',
    color: '#2563eb'
  },
  {
    categoria: 'Administración, Negocios y Finanzas',
    palabrasClave: [
      'administracion', 'administrador', 'empresas', 'negocios', 'gerencia',
      'comercio', 'contaduria', 'contador', 'contabilidad', 'finanzas',
      'economia', 'economista', 'bancaria', 'costos', 'auditoria', 'tributaria',
      'financiera', 'presupuesto', 'emprendimiento', 'mba', 'proyectos'
    ],
    habilidades: ['Gestión Empresarial & Proyectos', 'Contabilidad, Costos y Finanzas', 'Auditoría y Control'],
    usoRecomendado: 'Excelente para coordinación administrativa, control financiero, nómina y supervisión operativa.',
    color: '#10b981'
  },
  {
    categoria: 'Ingenierías, Industria y Operaciones',
    palabrasClave: [
      'industrial', 'ingenieria', 'ingeniero', 'logistica', 'operaciones',
      'calidad', 'procesos', 'produccion', 'supply chain', 'civil', 'mecanica',
      'ambiental', 'quimica', 'arquitectura', 'arquitecto', 'construccion', 'sst', 'salud ocupacional'
    ],
    habilidades: ['Mejora Continua & Procesos', 'Gestión de Calidad y Logística', 'Seguridad Industrial'],
    usoRecomendado: 'Idóneo para optimización de procesos operativos, calidad, logística y eficiencia.',
    color: '#14b8a6'
  },
  {
    categoria: 'Psicología, Talento Humano y Sociales',
    palabrasClave: [
      'psicologia', 'psicologo', 'psicologa', 'talento humano', 'recursos humanos',
      'rrhh', 'gestion humana', 'trabajo social', 'sociologia', 'bienestar', 'humanidades', 'filosofia'
    ],
    habilidades: ['Clima y Cultura Organizacional', 'Gestión del Talento Humano', 'Bienestar y Convivencia'],
    usoRecomendado: 'Clave para Gestión Humana, comités de convivencia, selección y prevención de riesgos psicosociales.',
    color: '#ec4899'
  },
  {
    categoria: 'Derecho y Ciencias Jurídicas',
    palabrasClave: [
      'abogado', 'abogada', 'derecho', 'leyes', 'juridica', 'juridico',
      'ciencias juridicas', 'legislacion', 'penal', 'laboralista', 'politicas', 'criminalistica'
    ],
    habilidades: ['Normatividad Legal & Laboral', 'Cumplimiento Regulatorio', 'Gestión Contractual'],
    usoRecomendado: 'Fuerte respaldo para cumplimiento legal, contratos, normatividad laboral y auditoría jurídica.',
    color: '#f59e0b'
  },
  {
    categoria: 'Mercadeo, Diseño y Comunicación',
    palabrasClave: [
      'mercadeo', 'marketing', 'publicidad', 'comunicacion', 'periodismo',
      'diseno', 'disenador', 'grafico', 'audiovisual', 'multimedia', 'comercial', 'ventas', 'artes'
    ],
    habilidades: ['Comunicación Corporativa', 'Marketing & Estrategia Comercial', 'Diseño & Medios'],
    usoRecomendado: 'Perfecto para comunicación interna, campañas de cultura organizacional y gestión comercial.',
    color: '#8b5cf6'
  },
  {
    categoria: 'Salud, Educación y Otras Ramas',
    palabrasClave: [
      'medicina', 'medico', 'enfermeria', 'enfermero', 'salud', 'odontologia',
      'fisioterapia', 'farmacia', 'nutricion', 'educacion', 'pedagogia',
      'licenciatura', 'docencia', 'idiomas', 'ingles', 'lenguas', 'gastronomia'
    ],
    habilidades: ['Formación & Capacitación', 'Salud & Bienestar', 'Competencias Multidisciplinarias'],
    usoRecomendado: 'Apoyo transversal en capacitación interna, servicio al cliente bilingüe y programas de salud.',
    color: '#0ea5e9'
  }
]

export const NOMBRES_CATEGORIAS_ESTUDIO = CATALOGO_CATEGORIAS_ESTUDIO.map(c => c.categoria)

const PALETA_DINAMICA = [
  '#2563eb', '#10b981', '#14b8a6', '#ec4899', '#f59e0b',
  '#8b5cf6', '#0ea5e9', '#f97316'
]

/**
 * Normaliza un texto eliminando tildes, signos y pasándolo a minúsculas.
 */
function normalizarTexto(texto: string): string {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Clasifica (encasilla) cualquier respuesta abierta de estudio/profesión ESTRICTAMENTE por Ramas.
 * Nunca crea una barra nueva por texto libre: todo queda agrupado en las 7 ramas oficiales.
 */
export function clasificarEstudioAbierto(respuestaRaw: string): string | null {
  const limpio = normalizarTexto(respuestaRaw)
  if (!limpio || limpio.length < 2) return null

  const respuestasNegativas = new Set([
    'no', 'ninguno', 'ninguna', 'nada', 'n a', 'na', 'no estudio',
    'no aplica', 'pase directamente al bloque 7', 'si', 'respuesta generada para prueba local',
    'ningun', 'sin estudios', 'bachiller', 'colegio'
  ])
  if (respuestasNegativas.has(limpio) || limpio.startsWith('no ') || limpio.includes('pase directamente')) {
    return null
  }

  // Excluir frases de opinión de otras preguntas si se filtraron
  const esFraseOpinionOpcion = /\b(conocimiento|estable|retos|puesto|avanzar|acuerdo|desacuerdo|neutral|excelente|regular|bueno|malo|siempre|nunca|a veces|casi siempre|opcion|siento|considero|oportunidad|salario|beneficios|liderazgo|jefe|ambiente)\b/.test(limpio)
  if (esFraseOpinionOpcion) {
    return null
  }

  // 1. Rama Tecnología, Sistemas, Software y Datos
  if (/\b(data|datos|big data|analitica|analytics|bi|estadistica|software|adso|programacion|programador|desarrollador|desarrollo|web|fullstack|frontend|backend|coding|apps|sistema|sistemas|informatica|computacion|redes|telecomunicaciones|ciberseguridad|telematica|soporte|ti|computador|electronica|mecatronica|ia)\b/.test(limpio)) {
    return 'Tecnología, Sistemas, Software y Datos'
  }

  // 2. Rama Administración, Negocios y Finanzas
  if (/\b(administracion|administrador|administradora|negocios|gerencia|gestion empresarial|comercio|empresas|mba|emprendimiento|contaduria|contador|contadora|contabilidad|finanzas|economia|economista|bancaria|costos|auditoria|tributaria|financiera|presupuesto|proyectos)\b/.test(limpio)) {
    return 'Administración, Negocios y Finanzas'
  }

  // 3. Rama Ingenierías, Industria y Operaciones
  if (/\b(industrial|logistica|operaciones|calidad|procesos|produccion|supply chain|civil|mecanica|ambiental|quimica|arquitectura|arquitecto|construccion|sst|salud ocupacional|ingenieria|ingeniero)\b/.test(limpio)) {
    return 'Ingenierías, Industria y Operaciones'
  }

  // 4. Rama Psicología, Talento Humano y Sociales
  if (/\b(psicologia|psicologo|psicologa|talento humano|recursos humanos|rrhh|gestion humana|trabajo social|sociologia|humanidades|filosofia|historia|antropologia)\b/.test(limpio)) {
    return 'Psicología, Talento Humano y Sociales'
  }

  // 5. Rama Derecho y Ciencias Jurídicas
  if (/\b(abogado|abogada|derecho|leyes|juridica|juridico|legislacion|penal|politicas|criminalistica|judicial)\b/.test(limpio)) {
    return 'Derecho y Ciencias Jurídicas'
  }

  // 6. Rama Mercadeo, Diseño y Comunicación
  if (/\b(mercadeo|marketing|publicidad|comunicacion|periodismo|diseno|disenador|grafico|audiovisual|multimedia|comercial|ventas|artes|musica|fotografia)\b/.test(limpio)) {
    return 'Mercadeo, Diseño y Comunicación'
  }

  // 7. Rama Salud, Educación y Otras Ramas (encasilla cualquier otro estudio válido sin crear barras sueltas)
  return 'Salud, Educación y Otras Ramas'
}

/**
 * Clasificador general para CUALQUIER pregunta de respuesta abierta anclada al Dashboard.
 * - Si la pregunta es de estudios (#28), agrupa estrictamente en las 7 Ramas de Estudio.
 * - Si es de opiniones/iniciativas (#32 u otras abiertas), encasilla en 6 categorías directas y ejecutivas.
 */
export function clasificarRespuestaAbiertaParaGrafico(
  textoPregunta: string,
  respuestaRaw: string
): string | null {
  const pregNorm = normalizarTexto(textoPregunta)
  const respNorm = normalizarTexto(respuestaRaw)
  if (!respNorm || respNorm.length < 2) return null

  if (
    pregNorm.includes('estudi') ||
    pregNorm.includes('carrera') ||
    pregNorm.includes('profesion') ||
    pregNorm.includes('programa') ||
    pregNorm.includes('formacion')
  ) {
    return clasificarEstudioAbierto(respuestaRaw)
  }

  // 6 Categorías directas y ejecutivas para opiniones abiertas (Pregunta #32 y similares)
  if (/\b(proceso|tramite|burocracia|organizacion|desorden|orden|claridad|planeacion|coordinacion|gestion|estructura|metodo|regla|demora|flujo|operacion|procedimiento)\b/.test(respNorm)) {
    return 'Falta Organización de Procesos'
  }
  if (/\b(jefe|lider|supervisor|coordinador|trato|comunicacion|respeto|escucha|feedback|retroalimentacion|instrucciones|apoyo|empatia|favoritismo|rosca|ambiente|convivencia|companerismo|compañero|acoso|conflicto)\b/.test(respNorm)) {
    return 'Mejora en Liderazgo y Comunicación'
  }
  if (/\b(equipo|computador|pc|internet|herramienta|sistema|software|silla|diadema|infraestructura|oficina|aire|ruido|bano|lento|caida|tecnologia|red)\b/.test(respNorm)) {
    return 'Falta de Equipos y Herramientas'
  }
  if (/\b(carga|estres|presion|metas|sobrecarga|agotamiento|fatiga|cansancio|burnout|exigencia|horario|tiempo|descanso|turno|jornada|flexibilidad|horas|pausa|almuerzo|vacaciones)\b/.test(respNorm)) {
    return 'Carga Laboral, Turnos y Horarios'
  }
  if (/\b(salario|sueldo|pago|remuneracion|bono|incentivo|aument|comision|compensacion|economico|dinero|capacitacion|formacion|induccion|crecimiento|ascenso|oportunidad|carrera|desarrollo|reconocimiento|beneficio|bienestar)\b/.test(respNorm)) {
    return 'Mejora Salarial y Plan Carrera'
  }
  if (/\b(bien|excelente|contento|feliz|gracias|ninguno|ninguna|nada|todo bien|satisfecho|conforme)\b/.test(respNorm)) {
    return 'Conformidad General / Sin Quejas'
  }

  // Cualquier otra opinión abierta se encasilla directamente en "Falta Organización de Procesos"
  // para mantener máximo 6 barras ejecutivas y directas
  return 'Falta Organización de Procesos'
}

/**
 * Obtiene los metadatos (habilidades, uso recomendado, color) de una categoría de estudio (fija o dinámica).
 */
export function obtenerMetadatosCategoriaEstudio(nombreCategoria: string, indexFallback: number = 0) {
  const encontrada = CATALOGO_CATEGORIAS_ESTUDIO.find(c => c.categoria.toLowerCase() === nombreCategoria.toLowerCase())
  if (encontrada) {
    return {
      habilidades: encontrada.habilidades,
      usoRecomendado: encontrada.usoRecomendado,
      color: encontrada.color
    }
  }

  return {
    habilidades: [`Talento en ${nombreCategoria}`, 'Especialización Profesional'],
    usoRecomendado: `Aprovechar el perfil profesional en ${nombreCategoria} para fortalecer proyectos del área.`,
    color: PALETA_DINAMICA[indexFallback % PALETA_DINAMICA.length] || '#0284c7'
  }
}
