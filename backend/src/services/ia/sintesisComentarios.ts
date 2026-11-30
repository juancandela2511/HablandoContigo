/**
 * ============================================================================
 * SÍNTESIS DE COMENTARIOS Y CONCLUSIONES EJECUTIVAS (sintesisComentarios.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Genera diagnósticos ejecutivos para la alta dirección
 *    (`generarConclusionesEjecutivas`) y sintetiza lotes de comentarios libres
 *    de colaboradores (`resumirComentariosOllama`) utilizando Ollama LLM o un
 *    motor heurístico con análisis de polaridad positiva/negativa.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `generarConclusionesEjecutivas(porcentajeClima, enps, totalRespuestas)`:
 *      Evalúa el tramo de salud organizacional (`>= 75%` Saludable, `>= 60%`
 *      Estable con Focos de Riesgo, `< 60%` Crítico) y retorna diagnóstico,
 *      fortalezas, puntos de atención y recomendación directiva.
 *    - `resumirComentariosOllama(comentarios)`:
 *      1. Filtra comentarios vacíos o de menos de 4 caracteres.
 *      2. Toma hasta 40 comentarios con su pregunta asociada y solicita a
 *         Ollama (`consultarOllamaJson`, timeout 9 s) un resumen en JSON con
 *         `resumen` y `puntosClave`.
 *      3. Si Ollama responde, retorna su síntesis etiquetando
 *         `modeloSintesis: "Ollama (<modelo>)"`.
 *      4. Si Ollama no está disponible, clasifica los comentarios en 5 ejes
 *         temáticos (`Ambiente`, `Liderazgo`, `Condiciones`, `Reconocimiento`,
 *         `Comunicación`), cuenta menciones positivas vs. negativas (por
 *         calificación numérica y léxico) y redacta un resumen fiel a la
 *         polaridad real de los comentarios.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `./clienteOllama.js` (`consultarOllamaJson`, `MODELO_DEFECTO`).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `backend/src/services/iaService.ts` y
 *      consumido por `backend/src/controllers/iaController.ts`
 *      (`POST /api/ia/conclusiones` y `POST /api/ia/resumen-comentarios`).
 *    - Salidas: Objeto JSON consumido por `ResumenComentariosOllama.vue` en el
 *      Dashboard del Frontend.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - El motor heurístico compara `mencionesNegativas` vs. `mencionesPositivas`
 *      para que un lote de quejas nunca sea descrito como "favorable" ni un
 *      lote de felicitaciones como "crítico".
 * ============================================================================
 */

import { consultarOllamaJson, MODELO_DEFECTO } from './clienteOllama.js'

export async function generarConclusionesEjecutivas(
  porcentajeClima: number,
  _enps: number,
  totalRespuestas: number
): Promise<{
  diagnostico: string
  principalesFortalezas: string[]
  puntosDeAtencion: string[]
  recomendacionDirectiva: string
}> {
  const estadoSalud = porcentajeClima >= 75
    ? 'Saludable y Favorable'
    : (porcentajeClima >= 60 ? 'Estable con Focos de Riesgo' : 'Crítico')

  return {
    diagnostico: `El diagnóstico organizacional consolida un clima laboral del ${porcentajeClima}% basado en ${totalRespuestas} evaluaciones procesadas. La percepción del equipo se sitúa en un nivel ${estadoSalud}.`,
    principalesFortalezas: [
      'Alto sentido de compañerismo y respeto mutuo en tareas operativas.',
      'Compromiso sostenido de los colaboradores con los objetivos del servicio.'
    ],
    puntosDeAtencion: [
      'Ajuste en la distribución de cargas de trabajo en periodos de alto flujo.',
      'Sistematización de reuniones de retroalimentación 1 a 1 entre líderes y asesores.'
    ],
    recomendacionDirectiva: 'Implementar pausas activas coordinadas y reforzar el canal confidencial de resolución temprana de quejas antes del siguiente corte trimestral.'
  }
}

export async function resumirComentariosOllama(
  comentarios: Array<string | { texto: string; pregunta?: string; calificacion?: number }>
): Promise<{
  resumen: string
  puntosClave: string[]
  problemasPrincipales: string[]
  sentimientoPredominante: 'Favorable' | 'Constructivo' | 'Crítico' | 'Sin comentarios'
  totalComentarios: number
  modeloSintesis: string
}> {
  const normalizados = (Array.isArray(comentarios) ? comentarios : []).map(c => {
    if (typeof c === 'string') {
      return { texto: c.trim(), pregunta: 'General', calificacion: undefined }
    }
    return {
      texto: String(c?.texto || '').trim(),
      pregunta: c?.pregunta || 'General',
      calificacion: typeof c?.calificacion === 'number' ? c.calificacion : undefined
    }
  })

  const validos = normalizados.filter(c => c.texto.length >= 3)
  if (validos.length === 0) {
    return {
      resumen: 'No se registran comentarios en las preguntas evaluadas en este momento.',
      puntosClave: [],
      problemasPrincipales: [],
      sentimientoPredominante: 'Sin comentarios',
      totalComentarios: 0,
      modeloSintesis: 'Ninguno'
    }
  }

  const comentariosTexto = validos
    .slice(0, 40)
    .map((c, i) => `${i + 1}. [Pregunta: ${c.pregunta || 'General'}] "${c.texto}"`)
    .join('\n')

  const prompt = `Eres un analista experto en Clima Laboral y Gestión del Talento Humano.
Sintetiza de forma clara, profesional y objetiva los siguientes comentarios registrados por colaboradores en la encuesta de clima laboral:
${comentariosTexto}

Responde estrictamente en formato JSON con la siguiente estructura:
{
  "resumen": "Resumen ejecutivo en 1 o 2 párrafos sobre lo que expresan los colaboradores en sus comentarios.",
  "sentimientoPredominante": "Crítico" | "Constructivo" | "Favorable",
  "puntosClave": [
    "Punto clave 1...",
    "Punto clave 2...",
    "Punto clave 3..."
  ]
}`

  const parsed = await consultarOllamaJson(prompt, 9000)
  if (parsed && typeof parsed === 'object' && parsed.resumen) {
    const puntos = Array.isArray(parsed.puntosClave)
      ? parsed.puntosClave
      : (Array.isArray(parsed.problemasPrincipales) ? parsed.problemasPrincipales : [])
    const sent = (['Crítico', 'Constructivo', 'Favorable'].includes(parsed.sentimientoPredominante)
      ? parsed.sentimientoPredominante
      : 'Constructivo') as 'Favorable' | 'Constructivo' | 'Crítico'
    return {
      resumen: parsed.resumen,
      puntosClave: puntos,
      problemasPrincipales: puntos,
      sentimientoPredominante: sent,
      totalComentarios: validos.length,
      modeloSintesis: `Ollama (${MODELO_DEFECTO})`
    }
  }

  // Motor Heurístico Resiliente para Resumen de Comentarios con análisis de polaridad
  const temas: Record<string, number> = {
    'Ambiente y compañerismo': 0,
    'Liderazgo y apoyo directivo': 0,
    'Condiciones de trabajo y herramientas': 0,
    'Reconocimiento y motivación': 0,
    'Comunicación y claridad': 0
  }

  let mencionesNegativas = 0
  let mencionesPositivas = 0

  validos.forEach(c => {
    const t = c.texto.toLowerCase()
    if (/equipo|compañer|ambiente|convivencia|apoyo/i.test(t)) temas['Ambiente y compañerismo']++
    if (/jefe|lider|líder|director|coordinad|trato|supervis/i.test(t)) temas['Liderazgo y apoyo directivo']++
    if (/herramienta|computad|sistema|silla|luz|descanso|carga|estr[eé]s/i.test(t)) temas['Condiciones de trabajo y herramientas']++
    if (/gracias|content|reconoc|motivad|felic|salario|beneficio/i.test(t)) temas['Reconocimiento y motivación']++
    if (/comunica|meta|claridad|escucha|instrucci/i.test(t)) temas['Comunicación y claridad']++

    const esNegativo =
      (typeof c.calificacion === 'number' && c.calificacion <= 2.5) ||
      /mal|falta|sobrecarga|estr[eé]s|cansancio|injust|tarde|deficiente|acoso|grito|conflicto|problema|mejorar|lento|pesim|pésim|hostil/i.test(t)
    const esPositivo =
      (typeof c.calificacion === 'number' && c.calificacion >= 4) ||
      /excelente|buen|gracias|content|apoyo|feliz|agradec|bien|genial/i.test(t)

    if (esNegativo) mencionesNegativas++
    if (esPositivo) mencionesPositivas++
  })

  const destacados = Object.entries(temas)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tema, count]) => `${tema} (${count} mención${count > 1 ? 'es' : ''})`)

  let tonoGeneral = 'una percepción equilibrada con oportunidades de mejora operativa'
  let sentimientoPredominante: 'Favorable' | 'Constructivo' | 'Crítico' = 'Constructivo'
  if (mencionesNegativas > mencionesPositivas) {
    tonoGeneral = 'inquietudes prioritarias y oportunidades críticas de intervención'
    sentimientoPredominante = 'Crítico'
  } else if (mencionesPositivas > mencionesNegativas) {
    tonoGeneral = 'una valoración predominantemente favorable hacia las dinámicas del equipo'
    sentimientoPredominante = 'Favorable'
  }

  const puntosResult = destacados.length > 0 ? destacados.slice(0, 4) : [
    `Total de comentarios procesados: ${validos.length}.`,
    `Menciones con enfoque de mejora o alerta: ${mencionesNegativas}.`,
    `Menciones con reconocimiento positivo: ${mencionesPositivas}.`
  ]

  return {
    resumen: `Se analizaron ${validos.length} comentario(s) registrados por los colaboradores, evidenciando ${tonoGeneral}. Los temas más recurrentes se concentran en ${destacados.slice(0, 2).join(' y ') || 'la gestión cotidiana del entorno laboral'}.`,
    puntosClave: puntosResult,
    problemasPrincipales: puntosResult,
    sentimientoPredominante,
    totalComentarios: validos.length,
    modeloSintesis: 'Motor Heurístico Local (Respaldo)'
  }
}
