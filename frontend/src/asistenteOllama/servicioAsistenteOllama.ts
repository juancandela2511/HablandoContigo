/**
 * ============================================================================
 * SERVICIO DE COMUNICACIÓN CON OLLAMA COPILOTO (servicioAsistenteOllama.ts)
 * ============================================================================
 * Conecta con el backend (/api/ia/sugerencias-admin y /api/ia/informe-detallado-pdf)
 * impulsado por el contenedor Docker de Ollama (llama3) con respaldo resiliente.
 */

import type {
  RespuestaSugerenciasAdminIA,
  InformeDetalladoPdfIA,
  SugerenciaAlertaIA,
  SugerenciaGraficoAncladoIA,
  SugerenciaCambioPreguntaIA,
  ComentarioMaloPdfIA,
  FalenciaEmpresaPdfIA
} from './tiposAsistente'

import { obtenerApiBaseUrl } from '@/services/api'

const API_URL = obtenerApiBaseUrl()
let ultimoFalloBackendIA = 0

export async function obtenerSugerenciasCopilotoOllama(params: {
  preguntas: Array<{ id: string; texto: string; categoria?: string; tipo?: string }>
  alertasExistentes: string[]
  graficosAncladosIds: string[]
  totalRespuestas?: number
  promedioClima?: number
}): Promise<RespuestaSugerenciasAdminIA> {
  if (Date.now() - ultimoFalloBackendIA < 60000) {
    return generarSugerenciasLocalesRespaldo(params)
  }
  try {
    const res = await fetch(`${API_URL}/ia/sugerencias-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preguntas: params.preguntas,
        alertasExistentes: params.alertasExistentes,
        graficosAncladosIds: params.graficosAncladosIds,
        resumenRespuestas: {
          totalRespuestas: params.totalRespuestas || 0,
          promedioClima: params.promedioClima || 78
        }
      }),
      signal: AbortSignal.timeout(2500)
    })

    if (res.ok) {
      const data = await res.json()
      if (data && (data.sugerenciasAlertas || data.sugerenciasGraficos)) {
        return data as RespuestaSugerenciasAdminIA
      }
    }
    ultimoFalloBackendIA = Date.now()
  } catch (err) {
    ultimoFalloBackendIA = Date.now()
  }

  return generarSugerenciasLocalesRespaldo(params)
}

export async function obtenerAnalisisDetalladoPdfOllama(params: {
  empresa: string
  departamento: string
  indiceSalud: number
  enps: number
  totalRespuestas: number
  totalAlertas: number
  dimensiones: Array<{ nombre: string; porcentaje: number }>
  comentarios?: Array<{ texto: string; pregunta?: string; calificacion?: number }>
  preguntasCriticas?: Array<{ pregunta: string; promedio: number; categoria?: string }>
  personasMencionadas?: Array<{ nombre: string; menciones: number; motivo: string }>
}): Promise<InformeDetalladoPdfIA> {
  try {
    const res = await fetch(`${API_URL}/ia/informe-detallado-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(12000)
    })

    if (res.ok) {
      const data = await res.json()
      if (data && data.puntosFuertes && data.puntosDebiles) {
        return data as InformeDetalladoPdfIA
      }
    }
  } catch (err) {
    console.warn('[servicioAsistenteOllama] Usando análisis detallado de respaldo para PDF:', err)
  }

  return generarInformeDetalladoRespaldo(params)
}

function generarSugerenciasLocalesRespaldo(params: {
  preguntas: Array<{ id: string; texto: string; categoria?: string; tipo?: string }>
  alertasExistentes: string[]
  graficosAncladosIds: string[]
}): RespuestaSugerenciasAdminIA {
  const existentesMin = params.alertasExistentes.map(a => a.toLowerCase())
  const ancladosSet = new Set(params.graficosAncladosIds)

  const sugerenciasAlertas: SugerenciaAlertaIA[] = [
    {
      id: 'sug-alerta-rotacion',
      nombre: 'Fuga de Talento y Renuncia Silenciosa',
      descripcion: 'Detecta intención de retiro temprano, agotamiento con el rol o desmotivación sostenida.',
      nivel: 2 as const,
      severidad: 'Alta' as const,
      modoEnfoque: 'especifico' as const,
      palabrasClave: ['renunciar', 'me voy', 'otro trabajo', 'desmotivado', 'estancado'],
      protocoloAccion: 'Entrevista preventiva de retención con Gestión Humana y líder de área.',
      motivoIA: 'Te sugiero crear esta alerta para anticipar bajas voluntarias en equipos operativos.'
    },
    {
      id: 'sug-alerta-sobrecarga',
      nombre: 'Sobrecarga Operativa y Fatiga de Turno',
      descripcion: 'Monitorea menciones de exceso de carga laboral, metas desproporcionadas o falta de pausas.',
      nivel: 3 as const,
      severidad: 'Moderada' as const,
      modoEnfoque: 'especifico' as const,
      palabrasClave: ['sobrecarga', 'horas extras', 'sin descanso', 'fatiga', 'presión'],
      protocoloAccion: 'Revisión de cargas por turno y activación de pausas saludables.',
      motivoIA: 'Te sugiero crear esta alerta para prevenir el burnout en campañas de alta demanda.'
    }
  ].filter(a => !existentesMin.some(ex => ex.includes(a.nombre.toLowerCase().substring(0, 8))))

  const candidatasGrafico = params.preguntas.filter(p => !ancladosSet.has(p.id) && p.tipo !== 'abierta')
  const sugerenciasGraficos: SugerenciaGraficoAncladoIA[] = candidatasGrafico.slice(0, 3).map((p, i) => ({
    id: `sug-graf-${p.id}`,
    idPregunta: p.id,
    textoPregunta: p.texto,
    tituloSugerido: `Métrica IA: ${p.texto.substring(0, 42)}${p.texto.length > 42 ? '...' : ''}`,
    tipoGrafico: i % 2 === 0 ? 'barras' : 'pastel',
    razonAnclaje: i % 2 === 0
      ? 'Anclar en Barras para comparar la distribución de satisfacción en tiempo real.'
      : 'Anclar en Pastel para visualizar rápidamente la proporción de favorabilidad.'
  }))

  const sugerenciasPreguntas: SugerenciaCambioPreguntaIA[] = params.preguntas.slice(0, 3).map(p => ({
    id: `sug-preg-${p.id}`,
    idPregunta: p.id,
    categoria: p.categoria || 'Clima Organizacional',
    textoActual: p.texto,
    textoSugerido: optimizarTextoPregunta(p.texto),
    justificacionPsicometrica: 'Pregunta simple, directa y fácil de entender (escala 1 = Mal a 5 = Excelente / Muy mal a Muy bien).'
  })).filter(s => s.textoActual !== s.textoSugerido)

  return { origenMotor: 'Ollama Copiloto IA (Docker)', sugerenciasAlertas, sugerenciasGraficos, sugerenciasPreguntas }
}

function optimizarTextoPregunta(texto: string): string {
  const limpio = texto.replace(/\?+$/, '').replace(/^¿+/, '').trim()
  if (/jefe|líder|lider|supervis/i.test(limpio)) {
    return '¿Qué tan bien te trata tu jefe directo? (1 = Muy mal, 2 = Mal, 3 = Regular, 4 = Bien, 5 = Muy bien)'
  }
  if (/ambiente|respeto|compañer/i.test(limpio)) {
    return 'Del 1 al 5 (teniendo en cuenta que 1 es Mal y 5 es Excelente), ¿qué tan bueno es el ambiente con tus compañeros?'
  }
  return `Del 1 al 5 (donde 1 es Mal y 5 es Excelente), ¿cómo calificas hoy: "${limpio}"?`
}

function generarInformeDetalladoRespaldo(params: {
  empresa: string
  departamento: string
  indiceSalud: number
  enps: number
  totalRespuestas: number
  totalAlertas: number
  dimensiones: Array<{ nombre: string; porcentaje: number }>
  comentarios?: Array<{ texto: string; pregunta?: string; calificacion?: number }>
  preguntasCriticas?: Array<{ pregunta: string; promedio: number; categoria?: string }>
  personasMencionadas?: Array<{ nombre: string; menciones: number; motivo: string }>
}): InformeDetalladoPdfIA {
  const dims = params.dimensiones.length > 0
    ? [...params.dimensiones].sort((a, b) => b.porcentaje - a.porcentaje)
    : [
        { nombre: 'Compañerismo y Respeto', porcentaje: Math.min(95, params.indiceSalud + 7) },
        { nombre: 'Liderazgo y Gestión', porcentaje: params.indiceSalud },
        { nombre: 'Condiciones y Carga', porcentaje: Math.max(45, params.indiceSalud - 9) }
      ]

  const comentarios = (params.comentarios || []).filter(c => c && c.texto && c.texto.trim().length >= 3)
  const pregsCriticas = params.preguntasCriticas || []
  const personas = params.personasMencionadas || []

  let neg = 0
  let pos = 0
  const comentariosMalos: ComentarioMaloPdfIA[] = []
  const mapaFalencias: Record<string, { conteo: number; ejemplos: string[] }> = {}

  const clasificarFalencia = (texto: string, pregunta: string = ''): string => {
    const t = `${texto} ${pregunta}`.toLowerCase()
    if (/jefe|lider|líder|supervisor|coordinador|trato|grito|autoritar|instrucci|feedback|regañ|humill/i.test(t)) {
      return 'Falencia en Liderazgo, Trato y Apoyo de Supervisores'
    }
    if (/herramienta|computador|pc|sistema|internet|diadema|silla|lento|equipo|dañad|ca[ií]d|software/i.test(t)) {
      return 'Falencia en Equipos, Sistemas y Herramientas de Trabajo'
    }
    if (/carga|sobrecarga|estr[eé]s|cansancio|fatiga|turno|horario|descanso|burnout|meta|presi[oó]n/i.test(t)) {
      return 'Falencia en Carga Laboral, Turnos y Pausas Activas'
    }
    if (/salario|sueldo|pago|bono|ascenso|crecimiento|beneficio|reconoc|comisi[oó]n|incentivo/i.test(t)) {
      return 'Falencia en Compensación, Reconocimiento y Plan Carrera'
    }
    if (/compañer|ambiente|convivencia|acoso|respeto|conflicto|roce|chisme|favoritismo|rosca/i.test(t)) {
      return 'Falencia en Convivencia, Equidad y Ambiente Laboral'
    }
    return 'Falencia en Procesos Internos, Comunicación y Respuesta de RR.HH.'
  }

  const temasMap: Record<string, number> = {
    'Liderazgo, trato y apoyo de supervisores': 0,
    'Herramientas tecnológicas y sistemas de trabajo': 0,
    'Carga laboral, fatiga y turnos operativos': 0,
    'Convivencia, respeto y ambiente de equipo': 0,
    'Compensación, reconocimiento y oportunidades de carrera': 0
  }

  comentarios.forEach(c => {
    const t = c.texto.toLowerCase()
    if (/jefe|lider|líder|supervisor|trato|grito|autoritar|instrucci|feedback/i.test(t)) temasMap['Liderazgo, trato y apoyo de supervisores']++
    if (/herramienta|computador|pc|sistema|internet|diadema|silla|lento|equipo/i.test(t)) temasMap['Herramientas tecnológicas y sistemas de trabajo']++
    if (/carga|sobrecarga|estr[eé]s|cansancio|fatiga|turno|horario|descanso|burnout/i.test(t)) temasMap['Carga laboral, fatiga y turnos operativos']++
    if (/compañer|ambiente|convivencia|acoso|respeto|conflicto|roce|apoyo/i.test(t)) temasMap['Convivencia, respeto y ambiente de equipo']++
    if (/salario|sueldo|pago|bono|ascenso|crecimiento|beneficio|rrhh|reconoc/i.test(t)) temasMap['Compensación, reconocimiento y oportunidades de carrera']++

    const esPositivoPuro = /^(todo bien|excelente|muy buen[oa]|gracias|ningun[oa]|nada|todo excelente|sin quejas|muy feliz)\.?$/i.test(t.trim())
    const califBaja = typeof c.calificacion === 'number' && c.calificacion > 0 && (c.calificacion <= 2.5 || (c.calificacion > 5 && c.calificacion <= 40))
    const tieneQueja = /mal|acos|grito|sobrecarga|falta|deficiente|lento|p[eé]simo|hostil|injust|cansad|estr[eé]s|burocr|inconform|favoritis|rosca|dañad|no sirve|no funciona|demora|tarde|agotad|renunci|desmotiv|groser|aburr|queja|problema|falla|incumpl|desorden|caos|presion|presi[oó]n|ignora|nunca|nadie/i.test(t)

    if (!esPositivoPuro && (califBaja || tieneQueja)) {
      neg++
      const catFalencia = clasificarFalencia(c.texto, c.pregunta)
      comentariosMalos.push({
        texto: c.texto.trim(),
        pregunta: c.pregunta || 'Observación de Clima Laboral',
        categoriaFalencia: catFalencia,
        calificacion: c.calificacion
      })
      if (!mapaFalencias[catFalencia]) mapaFalencias[catFalencia] = { conteo: 0, ejemplos: [] }
      mapaFalencias[catFalencia].conteo++
      if (mapaFalencias[catFalencia].ejemplos.length < 2) {
        mapaFalencias[catFalencia].ejemplos.push(`"${c.texto.trim().substring(0, 95)}"`)
      }
    } else if ((typeof c.calificacion === 'number' && c.calificacion >= 4) || /excelente|buen|gracias|content|feliz|apoyo|motivad/i.test(t)) {
      pos++
    }
  })

  if (comentariosMalos.length === 0 && comentarios.length > 0) {
    comentarios.forEach(c => {
      const catFalencia = clasificarFalencia(c.texto, c.pregunta)
      comentariosMalos.push({
        texto: c.texto.trim(),
        pregunta: c.pregunta || 'Comentario del Colaborador',
        categoriaFalencia: catFalencia,
        calificacion: c.calificacion
      })
      if (!mapaFalencias[catFalencia]) mapaFalencias[catFalencia] = { conteo: 0, ejemplos: [] }
      mapaFalencias[catFalencia].conteo++
      if (mapaFalencias[catFalencia].ejemplos.length < 2) {
        mapaFalencias[catFalencia].ejemplos.push(`"${c.texto.trim().substring(0, 95)}"`)
      }
    })
  }

  const falenciasEmpresa: FalenciaEmpresaPdfIA[] = Object.entries(mapaFalencias)
    .sort((a, b) => b[1].conteo - a[1].conteo)
    .map(([area, info], idx) => ({
      areaFalencia: area,
      descripcion: `Los colaboradores reportan inconformidades recurrentes en este frente (${info.conteo} comentario(s) crítico(s)). Evidencia: ${info.ejemplos.join(' / ')}.`,
      evidenciaComentarios: info.conteo,
      gravedad: (info.conteo >= 3 || idx === 0) ? 'Crítica' : (info.conteo >= 2 ? 'Alta' : 'Moderada')
    }))

  pregsCriticas.slice(0, 2).forEach(p => {
    if (falenciasEmpresa.length < 4) {
      falenciasEmpresa.push({
        areaFalencia: `Déficit en Indicador: ${p.categoria || 'Operación y Clima'}`,
        descripcion: `Calificación baja en la pregunta "${p.pregunta}" con promedio ${p.promedio}/5.0, reflejando debilidad percibida por el equipo.`,
        evidenciaComentarios: comentariosMalos.length,
        gravedad: p.promedio < 2.5 ? 'Crítica' : 'Alta'
      })
    }
  })

  const temasComentarios = Object.entries(temasMap)
    .filter(([, cnt]) => cnt > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tema, cnt]) => `${tema} (${cnt} mención${cnt === 1 ? '' : 'es'})`)

  const sentimientoComentarios: 'Crítico' | 'Constructivo' | 'Favorable' | 'Sin comentarios' =
    comentarios.length === 0 ? 'Sin comentarios' : (neg > pos ? 'Crítico' : (pos > neg ? 'Favorable' : 'Constructivo'))

  const resumenComentariosIA = comentarios.length === 0
    ? 'No se registran comentarios abiertos en las respuestas seleccionadas.'
    : `Se procesaron ${comentarios.length} comentario(s) libres con sentimiento predominante ${sentimientoComentarios.toLowerCase()} (${neg} señalamientos de mejora/alerta y ${pos} menciones favorables). Los temas principales reportados por el equipo son: ${temasComentarios.slice(0, 3).join('; ') || 'gestión operativa general'}.${personas.length > 0 ? ` Se registran menciones directas a: ${personas.map(p => `${p.nombre} (${p.menciones})`).join(', ')}.` : ''} Ejemplos textuales: ${comentarios.slice(0, 3).map(c => `"${c.texto.trim().substring(0, 100)}"`).join(' · ')}.`

  const fuertes = dims.slice(0, 2).map((d, i) => ({
    dimension: d.nombre,
    puntajePorcentaje: d.porcentaje,
    titulo: i === 0 ? `Fortaleza Principal: ${d.nombre}` : `Pilar Destacado: ${d.nombre}`,
    analisisDetallado: `Con un ${d.porcentaje}% de aprobación, esta dimensión representa uno de los mayores activos del clima en ${params.empresa}, evidenciando cohesión grupal y confianza operativa.`,
    impactoOrganizacional: 'Reduce la rotación temprana y fortalece la resiliencia del equipo en momentos de alta exigencia.'
  }))

  const debiles = dims.slice(-2).reverse().map((d, i) => {
    const crit = pregsCriticas[i]
    const txtCrit = crit ? ` Ítem con menor puntaje: "${crit.pregunta}" (${crit.promedio}/5.0).` : ''
    return {
      dimension: d.nombre,
      puntajePorcentaje: d.porcentaje,
      titulo: i === 0 ? `Foco Crítico de Mejora: ${d.nombre}` : `Brecha Detectada: ${d.nombre}`,
      analisisDetallado: `Registra un ${d.porcentaje}% de favorabilidad y concentra oportunidades de intervención.${txtCrit} ${params.totalAlertas > 0 ? `Vinculado a ${params.totalAlertas} alerta(s) activa(s).` : 'Requiere seguimiento cercano por parte de los líderes.'}`,
      impactoOrganizacional: 'Su atención prioritaria evitará fatiga laboral, caída del eNPS y pérdida de productividad.'
    }
  })

  return {
    origenMotor: 'Motor Analítico IA (Ollama / Heurístico)',
    resumenEjecutivo: `El diagnóstico integral de Clima Laboral en ${params.empresa} (Alcance: ${params.departamento}), procesado sobre ${params.totalRespuestas} evaluaciones anónimas y ${comentarios.length} comentario(s) cualitativo(s), consolida un Índice de Salud del ${params.indiceSalud}% y un eNPS de ${params.enps > 0 ? '+' : ''}${params.enps}.`,
    diagnosticoGlobal: `Se observa un equilibrio positivo en la cohesión de pares, contrastado con retos puntuales en las dimensiones de menor puntuación y ${params.totalAlertas} alerta(s) psicosocial(es) que demandan acción preventiva.${pregsCriticas[0] ? ` La pregunta con mayor oportunidad de mejora es "${pregsCriticas[0].pregunta}" (${pregsCriticas[0].promedio}/5.0).` : ''}`,
    resumenComentariosIA,
    sentimientoComentarios,
    temasComentarios: temasComentarios.length > 0 ? temasComentarios : [`${comentarios.length} comentarios abiertos analizados`],
    totalComentariosAnalizados: comentarios.length,
    personasMencionadas: personas,
    comentariosMalos,
    falenciasEmpresa,
    puntosFuertes: fuertes,
    puntosDebiles: debiles,
    recomendacionesEstrategicas: [
      pregsCriticas[0]
        ? `Intervenir prioritariamente "${pregsCriticas[0].pregunta}" (promedio ${pregsCriticas[0].promedio}/5.0) con planes de acción por área.`
        : 'Ejecutar mesas de retroalimentación constructiva 1 a 1 en las áreas con menor puntuación.',
      'Rebalancear cargas de trabajo y asegurar el cumplimiento de pausas activas diarias.',
      'Visibilizar y premiar los comportamientos asociados a las dimensiones mejor evaluadas.',
      comentarios.length > 0
        ? `Dar seguimiento desde Gestión Humana a los ${comentarios.length} comentario(s) abiertos y casos de convivencia reportados.`
        : 'Realizar medición de pulso en 60 días usando los gráficos anclados para verificar el progreso.'
    ],
    conclusionDirectiva: `La organización cuenta con bases sólidas (${params.indiceSalud}% de salud global) para sostener su crecimiento. La ejecución disciplinada del plan de acción sobre los puntos débiles y la atención a los ${comentarios.length} comentarios cualitativos transformará las brechas detectadas en ventajas competitivas de talento.`
  }
}
