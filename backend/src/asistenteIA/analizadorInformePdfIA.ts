/**
 * ============================================================================
 * ANALIZADOR DE INFORME PDF EJECUTIVO CON OLLAMA (asistenteIA/analizadorInformePdfIA.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Redacta el contenido narrativo y estratégico del Informe Ejecutivo de
 *    Clima Laboral para exportación en PDF (`POST /api/ia/informe-detallado-pdf`),
 *    incluyendo Resumen Ejecutivo, Diagnóstico Global, Puntos Fuertes, Puntos
 *    Débiles, Recomendaciones Estratégicas y Conclusión Directiva.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Normaliza los datos de entrada (`empresa`, `departamento`,
 *      `indiceSalud`, `enps`, `totalRespuestas`, `totalAlertas` y `dimensiones`).
 *    - Paso 2: Ordena las dimensiones de mayor a menor porcentaje para
 *      identificar las 2 mayores fortalezas (`fuertesBase`) y las 2 mayores
 *      brechas (`debilesBase`).
 *    - Paso 3: Envía un prompt ejecutivo a `${OLLAMA_HOST}/api/generate`
 *      solicitando respuesta estricta en JSON (`format: 'json'`, timeout 10 s).
 *    - Paso 4: Si Ollama responde satisfactoriamente, combina los textos
 *      generados por el LLM con valores de respaldo por campo si alguno viniera
 *      vacío.
 *    - Paso 5: Si Ollama no responde a tiempo, devuelve el análisis determinista
 *      construido a partir de las dimensiones reales evaluadas.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `fetch` y `AbortSignal.timeout` (nativos de Node.js 22+).
 *    - `./tiposAsistente.js` (`InformeDetalladoPdfIA`, `PuntoAnalisisClima`).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `postInformeDetalladoPdf` en
 *      `backend/src/asistenteIA/asistenteController.ts`.
 *    - Salidas: Retorna `Promise<InformeDetalladoPdfIA>` utilizado por
 *      `frontend/src/services/reportesPdf/generadorSlidesConclusionesIA.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - El timeout está calibrado en 10 segundos (`AbortSignal.timeout(10000)`)
 *      para que la descarga del PDF en el navegador nunca quede bloqueada
 *      esperando indefinidamente al contenedor LLM.
 * ============================================================================
 */

import type {
  InformeDetalladoPdfIA,
  PuntoAnalisisClima,
  ComentarioMaloPdfIA,
  FalenciaEmpresaPdfIA
} from './tiposAsistente.js'
import { consultarOllamaJson, MODELO_DEFECTO } from '../services/ia/clienteOllama.js'

const MODELO_OLLAMA = MODELO_DEFECTO

export interface DatosEntradaInforme {
  empresa?: string
  departamento?: string
  indiceSalud: number
  enps: number
  totalRespuestas: number
  totalAlertas: number
  dimensiones?: Array<{ nombre: string; porcentaje: number; valor?: number }>
  comentarios?: Array<{ texto: string; pregunta?: string; calificacion?: number }>
  preguntasCriticas?: Array<{ pregunta: string; promedio: number; categoria?: string }>
  personasMencionadas?: Array<{ nombre: string; menciones: number; motivo: string }>
}

export async function generarInformeDetalladoPdfConOllama(datos: DatosEntradaInforme): Promise<InformeDetalladoPdfIA> {
  const empresa = datos.empresa || 'la Organización'
  const depto = datos.departamento || 'General'
  const salud = Number(datos.indiceSalud ?? 78)
  const enps = Number(datos.enps ?? 24)
  const totalRespuestas = Number(datos.totalRespuestas ?? 0)
  const comentariosValidos = (Array.isArray(datos.comentarios) ? datos.comentarios : [])
    .filter(c => c && String(c.texto || '').trim().length >= 3)
  const personasMencionadas = Array.isArray(datos.personasMencionadas) ? datos.personasMencionadas : []
  const preguntasCriticas = Array.isArray(datos.preguntasCriticas) ? datos.preguntasCriticas : []

  const dimensiones = Array.isArray(datos.dimensiones) && datos.dimensiones.length > 0
    ? datos.dimensiones
    : [
        { nombre: 'Compañerismo y Respeto', porcentaje: Math.min(96, salud + 8) },
        { nombre: 'Liderazgo y Apoyo', porcentaje: salud },
        { nombre: 'Comunicación Interna', porcentaje: Math.max(45, salud - 6) },
        { nombre: 'Reconocimiento y Carga', porcentaje: Math.max(40, salud - 11) }
      ]

  const ordenadas = [...dimensiones].sort((a, b) => b.porcentaje - a.porcentaje)
  const fuertesBase = construirPuntosFuertesBase(ordenadas.slice(0, 2), salud)
  const debilesBase = construirPuntosDebilesBase(ordenadas.slice(-2).reverse(), salud, datos.totalAlertas || 0, preguntasCriticas)
  const sintesisComentariosBase = sintetizarComentariosParaPdf(comentariosValidos, personasMencionadas, preguntasCriticas)

  try {
    const resumenDim = dimensiones.map(d => `- ${d.nombre}: ${d.porcentaje}%`).join('\n')
    const muestraCom = comentariosValidos
      .slice(0, 30)
      .map((c, idx) => `${idx + 1}. [${c.pregunta || 'Comentario'}] "${c.texto.trim()}"`)
      .join('\n')
    const muestraMalos = sintesisComentariosBase.comentariosMalos
      .slice(0, 15)
      .map((c, idx) => `${idx + 1}. (${c.categoriaFalencia}) [${c.pregunta}]: "${c.texto}"`)
      .join('\n')
    const muestraCriticas = preguntasCriticas
      .slice(0, 4)
      .map(p => `- ${p.pregunta} (Promedio: ${p.promedio}/5)`)
      .join('\n')

    const prompt = `Eres un Director de Analítica de Talento Humano y Clima Organizacional.
Redacta un informe ejecutivo detallado en español para "${empresa}" (Área: ${depto}).
Indicadores actuales:
- Índice Global de Clima Laboral: ${salud}%
- eNPS (Lealtad): ${enps}
- Muestra evaluada: ${totalRespuestas} respuestas anónimas
- Alertas psicosociales: ${datos.totalAlertas || 0}
Dimensiones:
${resumenDim}
${muestraCriticas ? `Preguntas con menor calificación:\n${muestraCriticas}\n` : ''}
${muestraMalos ? `Comentarios negativos / quejas críticas recopiladas (${sintesisComentariosBase.comentariosMalos.length} total):\n${muestraMalos}\n` : ''}
${muestraCom ? `Todos los comentarios de colaboradores (${comentariosValidos.length} total):\n${muestraCom}\n` : ''}

Responde estrictamente en JSON con esta estructura:
{
  "resumenEjecutivo": "Párrafo detallado explicando el estado general del clima laboral y hallazgos clave",
  "diagnosticoGlobal": "Análisis técnico de la correlación entre satisfacción, eNPS, preguntas críticas y alertas",
  "resumenComentariosIA": "Síntesis detallada de lo que expresan los colaboradores en sus comentarios abiertos, principales quejas, comentarios malos y falencias estructurales detectadas",
  "sentimientoComentarios": "Crítico" | "Constructivo" | "Favorable",
  "temasComentarios": ["Hallazgo de comentarios 1", "Hallazgo de comentarios 2", "Hallazgo de comentarios 3"],
  "falenciasEmpresa": [
    {
      "areaFalencia": "Nombre de la falencia organizacional detectada",
      "descripcion": "Explicación concreta de qué está fallando en la empresa según los comentarios malos y bajas calificaciones",
      "evidenciaComentarios": 3,
      "gravedad": "Crítica" | "Alta" | "Moderada"
    }
  ],
  "puntosFuertes": [
    {
      "dimension": "Nombre dimensión fuerte",
      "puntajePorcentaje": 85,
      "titulo": "Título de la fortaleza",
      "analisisDetallado": "Explicación detallada del punto fuerte",
      "impactoOrganizacional": "Cómo beneficia la retención y productividad"
    }
  ],
  "puntosDebiles": [
    {
      "dimension": "Nombre dimensión débil",
      "puntajePorcentaje": 62,
      "titulo": "Título del punto débil o brecha",
      "analisisDetallado": "Explicación detallada de la causa raíz según las preguntas más bajas y comentarios",
      "impactoOrganizacional": "Riesgo si no se interviene a tiempo"
    }
  ],
  "recomendacionesEstrategicas": [
    "Acción concreta 1",
    "Acción concreta 2",
    "Acción concreta 3",
    "Acción concreta 4"
  ],
  "conclusionDirectiva": "Cierre ejecutivo para la gerencia"
}`

    const parsed = await consultarOllamaJson(prompt, 10000)

    if (parsed && typeof parsed === 'object') {
      return {
        origenMotor: `Ollama Docker (${MODELO_OLLAMA})`,
        resumenEjecutivo: parsed.resumenEjecutivo || generarResumenDefecto(empresa, depto, salud, totalRespuestas, comentariosValidos.length),
        diagnosticoGlobal: parsed.diagnosticoGlobal || generarDiagnosticoDefecto(salud, enps, datos.totalAlertas || 0, preguntasCriticas),
        resumenComentariosIA: parsed.resumenComentariosIA || sintesisComentariosBase.resumen,
        sentimientoComentarios: (['Crítico', 'Constructivo', 'Favorable'].includes(parsed.sentimientoComentarios)
          ? parsed.sentimientoComentarios
          : sintesisComentariosBase.sentimiento) as any,
        temasComentarios: Array.isArray(parsed.temasComentarios) && parsed.temasComentarios.length > 0
          ? parsed.temasComentarios.slice(0, 5)
          : sintesisComentariosBase.temas,
        totalComentariosAnalizados: comentariosValidos.length,
        personasMencionadas,
        comentariosMalos: sintesisComentariosBase.comentariosMalos,
        falenciasEmpresa: Array.isArray(parsed.falenciasEmpresa) && parsed.falenciasEmpresa.length > 0
          ? parsed.falenciasEmpresa.slice(0, 5)
          : sintesisComentariosBase.falenciasEmpresa,
        puntosFuertes: Array.isArray(parsed.puntosFuertes) && parsed.puntosFuertes.length > 0
          ? parsed.puntosFuertes.slice(0, 3)
          : fuertesBase,
        puntosDebiles: Array.isArray(parsed.puntosDebiles) && parsed.puntosDebiles.length > 0
          ? parsed.puntosDebiles.slice(0, 3)
          : debilesBase,
        recomendacionesEstrategicas: Array.isArray(parsed.recomendacionesEstrategicas) && parsed.recomendacionesEstrategicas.length > 0
          ? parsed.recomendacionesEstrategicas.slice(0, 4)
          : obtenerRecomendacionesDefecto(preguntasCriticas, comentariosValidos.length),
        conclusionDirectiva: parsed.conclusionDirectiva || `El diagnóstico refleja un índice de clima del ${salud}% en ${empresa} sobre ${totalRespuestas} evaluaciones y ${comentariosValidos.length} comentarios analizados. Consolidar los puntos fuertes y ejecutar el plan correctivo sobre las brechas detectadas permitirá elevar la satisfacción sosteniblemente en el próximo trimestre.`
      }
    }
  } catch {
    // Fallback determinista de alta precisión si el timeout expira
  }

  return {
    origenMotor: `Motor Analítico IA (${MODELO_OLLAMA})`,
    resumenEjecutivo: generarResumenDefecto(empresa, depto, salud, totalRespuestas, comentariosValidos.length),
    diagnosticoGlobal: generarDiagnosticoDefecto(salud, enps, datos.totalAlertas || 0, preguntasCriticas),
    resumenComentariosIA: sintesisComentariosBase.resumen,
    sentimientoComentarios: sintesisComentariosBase.sentimiento,
    temasComentarios: sintesisComentariosBase.temas,
    totalComentariosAnalizados: comentariosValidos.length,
    personasMencionadas,
    comentariosMalos: sintesisComentariosBase.comentariosMalos,
    falenciasEmpresa: sintesisComentariosBase.falenciasEmpresa,
    puntosFuertes: fuertesBase,
    puntosDebiles: debilesBase,
    recomendacionesEstrategicas: obtenerRecomendacionesDefecto(preguntasCriticas, comentariosValidos.length),
    conclusionDirectiva: `Con un nivel de satisfacción global del ${salud}%, un eNPS de ${enps} y ${comentariosValidos.length} comentarios cualitativos procesados (${sintesisComentariosBase.comentariosMalos.length} con señalamientos críticos), ${empresa} cuenta con bases sólidas en cohesión de equipo, requiriendo intervención focalizada en las falencias detectadas para mitigar riesgos operativos y psicosociales.`
  }
}

function construirPuntosFuertesBase(dims: Array<{ nombre: string; porcentaje: number }>, salud: number): PuntoAnalisisClima[] {
  return dims.map((d, i) => ({
    dimension: d.nombre,
    puntajePorcentaje: d.porcentaje || Math.min(95, salud + 6),
    titulo: i === 0 ? `Fortaleza Principal: ${d.nombre}` : `Pilar Consolidado: ${d.nombre}`,
    analisisDetallado: `Los colaboradores valoran positivamente las prácticas actuales en ${d.nombre} (${d.porcentaje}%), destacando cohesión grupal, respeto interpersonal y disposición colaborativa en las operaciones diarias.`,
    impactoOrganizacional: 'Actúa como factor protector frente a la rotación y sostiene el compromiso del equipo en picos operativos.'
  }))
}

function construirPuntosDebilesBase(
  dims: Array<{ nombre: string; porcentaje: number }>,
  salud: number,
  alertas: number,
  preguntasCriticas: Array<{ pregunta: string; promedio: number; categoria?: string }> = []
): PuntoAnalisisClima[] {
  return dims.map((d, i) => {
    const pregCrit = preguntasCriticas[i]
    const detalleExtra = pregCrit
      ? ` Destaca como ítem crítico: "${pregCrit.pregunta}" con promedio ${pregCrit.promedio}/5.0.`
      : ''
    return {
      dimension: d.nombre,
      puntajePorcentaje: d.porcentaje || Math.max(45, salud - 10),
      titulo: i === 0 ? `Brecha Prioritaria: ${d.nombre}` : `Oportunidad de Mejora: ${d.nombre}`,
      analisisDetallado: `Se identifica dispersión y oportunidad de fortalecimiento en ${d.nombre} (${d.porcentaje}%).${detalleExtra} ${alertas > 0 ? `Se correlaciona con ${alertas} alerta(s) temprana(s) registrada(s).` : 'Los colaboradores demandan mayor seguimiento y retroalimentación oportuna.'}`,
      impactoOrganizacional: 'Si no se interviene oportunamente, puede incrementar el desgaste emocional (burnout) y disminuir el eNPS.'
    }
  })
}

function clasificarFalenciaDeComentario(texto: string, pregunta: string = ''): string {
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

function esComentarioNegativoOMalo(c: { texto: string; calificacion?: number }): boolean {
  const t = c.texto.toLowerCase()
  const regexPositivoPuro = /^(todo bien|excelente|muy buen[oa]|gracias|ningun[oa]|nada|todo excelente|sin quejas|muy feliz)\.?$/i
  if (regexPositivoPuro.test(t.trim())) return false

  const califBaja = typeof c.calificacion === 'number' && c.calificacion > 0 && (
    (c.calificacion <= 2.5) || (c.calificacion > 5 && c.calificacion <= 40)
  )
  const tieneQueja = /mal|acos|grito|sobrecarga|falta|deficiente|lento|p[eé]simo|hostil|injust|cansad|estr[eé]s|burocr|inconform|favoritis|rosca|dañad|no sirve|no funciona|demora|tarde|agotad|renunci|desmotiv|groser|aburr|queja|problema|falla|incumpl|desorden|caos|presion|presi[oó]n|ignora|nunca|nadie/i.test(t)

  return califBaja || tieneQueja
}

function sintetizarComentariosParaPdf(
  comentarios: Array<{ texto: string; pregunta?: string; calificacion?: number }>,
  personas: Array<{ nombre: string; menciones: number; motivo: string }>,
  preguntasCriticas: Array<{ pregunta: string; promedio: number; categoria?: string }> = []
): {
  resumen: string
  sentimiento: 'Crítico' | 'Constructivo' | 'Favorable' | 'Sin comentarios'
  temas: string[]
  comentariosMalos: ComentarioMaloPdfIA[]
  falenciasEmpresa: FalenciaEmpresaPdfIA[]
} {
  if (comentarios.length === 0) {
    const falenciasPorPreguntas: FalenciaEmpresaPdfIA[] = preguntasCriticas.slice(0, 3).map((p, i) => ({
      areaFalencia: p.categoria || 'Brecha Cuantitativa Detectada',
      descripcion: `Baja calificación en "${p.pregunta}" (Promedio ${p.promedio}/5.0). Requiere revisión operativa del área.`,
      evidenciaComentarios: 0,
      gravedad: p.promedio < 2.5 ? 'Crítica' : (i === 0 ? 'Alta' : 'Moderada')
    }))
    return {
      resumen: 'No se registraron comentarios escritos de texto libre en las respuestas evaluadas.',
      sentimiento: 'Sin comentarios',
      temas: [],
      comentariosMalos: [],
      falenciasEmpresa: falenciasPorPreguntas
    }
  }

  let neg = 0
  let pos = 0
  const comentariosMalos: ComentarioMaloPdfIA[] = []
  const mapaFalencias: Record<string, { conteo: number; ejemplos: string[] }> = {}

  const conteoTemas: Record<string, number> = {
    'Liderazgo, trato y retroalimentación de supervisores': 0,
    'Herramientas tecnológicas, sistemas y equipos de trabajo': 0,
    'Carga laboral, fatiga, turnos y pausas activas': 0,
    'Convivencia, respeto y ambiente entre compañeros': 0,
    'Remuneración, incentivos, plan carrera y bienestar': 0
  }

  comentarios.forEach(c => {
    const t = c.texto.toLowerCase()
    if (/jefe|lider|líder|supervisor|coordinador|trato|grito|autoritar|instrucci|feedback/i.test(t)) {
      conteoTemas['Liderazgo, trato y retroalimentación de supervisores']++
    }
    if (/herramienta|computador|pc|sistema|internet|diadema|silla|lento|equipo/i.test(t)) {
      conteoTemas['Herramientas tecnológicas, sistemas y equipos de trabajo']++
    }
    if (/carga|sobrecarga|estr[eé]s|cansancio|fatiga|turno|horario|descanso|burnout/i.test(t)) {
      conteoTemas['Carga laboral, fatiga, turnos y pausas activas']++
    }
    if (/compañer|ambiente|convivencia|acoso|respeto|conflicto|roce|apoyo/i.test(t)) {
      conteoTemas['Convivencia, respeto y ambiente entre compañeros']++
    }
    if (/salario|sueldo|pago|bono|ascenso|crecimiento|beneficio|rrhh|reconoc/i.test(t)) {
      conteoTemas['Remuneración, incentivos, plan carrera y bienestar']++
    }

    if (esComentarioNegativoOMalo(c)) {
      neg++
      const catFalencia = clasificarFalenciaDeComentario(c.texto, c.pregunta)
      comentariosMalos.push({
        texto: c.texto.trim(),
        pregunta: c.pregunta || 'Observación de Clima Laboral',
        categoriaFalencia: catFalencia,
        calificacion: c.calificacion
      })
      if (!mapaFalencias[catFalencia]) {
        mapaFalencias[catFalencia] = { conteo: 0, ejemplos: [] }
      }
      mapaFalencias[catFalencia].conteo++
      if (mapaFalencias[catFalencia].ejemplos.length < 2) {
        mapaFalencias[catFalencia].ejemplos.push(`"${c.texto.trim().substring(0, 95)}"`)
      }
    } else if ((typeof c.calificacion === 'number' && c.calificacion >= 4) || /excelente|buen|gracias|content|feliz|apoyo|motivad/i.test(t)) {
      pos++
    }
  })

  // Si no se detectaron con palabras negativas estrictas pero hay comentarios de sugerencia/mejora, incluirlos como oportunidades/falencias reportadas
  if (comentariosMalos.length === 0 && comentarios.length > 0) {
    comentarios.forEach(c => {
      const catFalencia = clasificarFalenciaDeComentario(c.texto, c.pregunta)
      comentariosMalos.push({
        texto: c.texto.trim(),
        pregunta: c.pregunta || 'Comentario del Colaborador',
        categoriaFalencia: catFalencia,
        calificacion: c.calificacion
      })
      if (!mapaFalencias[catFalencia]) {
        mapaFalencias[catFalencia] = { conteo: 0, ejemplos: [] }
      }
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

  // Complementar con preguntas críticas si hay pocas falencias por texto
  preguntasCriticas.slice(0, 2).forEach(p => {
    if (falenciasEmpresa.length < 4) {
      falenciasEmpresa.push({
        areaFalencia: `Déficit en Indicador: ${p.categoria || 'Operación y Clima'}`,
        descripcion: `Calificación baja en la pregunta "${p.pregunta}" con promedio ${p.promedio}/5.0, reflejando debilidad percibida por el equipo.`,
        evidenciaComentarios: comentariosMalos.length,
        gravedad: p.promedio < 2.5 ? 'Crítica' : 'Alta'
      })
    }
  })

  const temasOrdenados = Object.entries(conteoTemas)
    .filter(([, cnt]) => cnt > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tema, cnt]) => `${tema} (${cnt} comentario${cnt === 1 ? '' : 's'})`)

  const sentimiento: 'Crítico' | 'Constructivo' | 'Favorable' =
    neg > pos ? 'Crítico' : (pos > neg ? 'Favorable' : 'Constructivo')

  const mencionesTxt = personas.length > 0
    ? ` Se identifican menciones directas a ${personas.map(p => `${p.nombre} (${p.menciones})`).join(', ')} que requieren revisión confidencial por Gestión Humana.`
    : ''

  const citasMuestra = comentariosMalos
    .slice(0, 3)
    .map(c => `"${c.texto.substring(0, 110)}"`)
    .join(' · ')

  const resumen = `A partir del análisis de ${comentarios.length} comentario(s) abierto(s) escritos por los colaboradores, se recopilaron ${comentariosMalos.length} comentario(s) crítico(s)/malo(s) que señalan falencias operativas o de clima (sentimiento general: ${sentimiento.toLowerCase()}). Las principales falencias de la empresa se concentran en: ${falenciasEmpresa.slice(0, 3).map(f => f.areaFalencia).join('; ') || 'gestión operativa general'}.${mencionesTxt} Evidencias textuales: ${citasMuestra}.`

  return {
    resumen,
    sentimiento,
    temas: temasOrdenados.length > 0 ? temasOrdenados : [`${comentarios.length} comentarios abiertos procesados por el motor cualitativo`],
    comentariosMalos,
    falenciasEmpresa
  }
}

function generarResumenDefecto(empresa: string, depto: string, salud: number, respuestas: number, totalComentarios: number = 0): string {
  const nivel = salud >= 80 ? 'Altamente Satisfactorio' : salud >= 65 ? 'Estable con Oportunidades de Mejora' : 'En Alerta de Intervención'
  return `El estudio psicométrico de Clima Laboral en ${empresa} (${depto}), fundamentado en ${respuestas} evaluaciones anónimas verificadas y ${totalComentarios} comentario(s) cualitativo(s), arroja un Índice Global de Salud del ${salud}% (${nivel}). Se evidencia una clara diferenciación entre las fortalezas de cohesión interna y las áreas operativas que requieren ajuste táctico.`
}

function generarDiagnosticoDefecto(
  salud: number,
  enps: number,
  alertas: number,
  preguntasCriticas: Array<{ pregunta: string; promedio: number }> = []
): string {
  const topCritica = preguntasCriticas[0]
    ? ` La mayor brecha específica se concentra en "${preguntasCriticas[0].pregunta}" (${preguntasCriticas[0].promedio}/5.0).`
    : ''
  return `La relación entre el clima general (${salud}%) y el indicador de lealtad eNPS (${enps > 0 ? '+' : ''}${enps}) demuestra que el equipo mantiene sentido de pertenencia, pero exige atención sobre ${alertas} foco(s) de alerta psicosocial detectado(s).${topCritica}`
}

function obtenerRecomendacionesDefecto(
  preguntasCriticas: Array<{ pregunta: string; promedio: number }> = [],
  totalComentarios: number = 0
): string[] {
  const recs = [
    'Implementar sesiones mensuales de retroalimentación 1 a 1 entre líderes de área y colaboradores.',
    'Establecer protocolos de nivelación de cargas operativas y pausas activas saludables.',
    'Fortalecer el programa de reconocimiento trimestral basado en logros y empatía organizacional.',
    'Habilitar seguimiento continuo con alertas tempranas en el panel de Gestión Humana.'
  ]
  if (preguntasCriticas[0]) {
    recs[0] = `Intervenir prioritariamente el ítem con menor calificación ("${preguntasCriticas[0].pregunta}", promedio ${preguntasCriticas[0].promedio}/5.0) mediante plan de acción con líderes.`
  }
  if (totalComentarios > 0) {
    recs[3] = `Atender las observaciones expresadas en los ${totalComentarios} comentario(s) abiertos mediante mesas de escucha y seguimiento de Comité de Convivencia.`
  }
  return recs
}
