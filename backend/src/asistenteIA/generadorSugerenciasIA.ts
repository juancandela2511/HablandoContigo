/**
 * ============================================================================
 * GENERADOR DE SUGERENCIAS DEL COPILOTO OLLAMA (asistenteIA/generadorSugerenciasIA.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Analiza el cuestionario activo, las alertas ya configuradas y los gráficos
 *    actualmente anclados en el Dashboard para generar recomendaciones
 *    inteligentes en tres frentes:
 *    1) Nuevas alertas psicosociales por crear (`sugerenciasAlertas`).
 *    2) Indicadores clave recomendados para anclar (`sugerenciasGraficos`).
 *    3) Reformulaciones simples y directas de preguntas (`sugerenciasPreguntas`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Construye primero las sugerencias base deterministas
 *      (`alertasFallback`, `graficosFallback`, `preguntasFallback`) filtrando
 *      las alertas y gráficos que el administrador ya tiene creados.
 *    - Paso 2: Arma un prompt estructurado con hasta 8 preguntas del proyecto
 *      y realiza una petición `POST` a `${OLLAMA_HOST}/api/generate` con
 *      `format: 'json'` y timeout de 9 segundos.
 *    - Paso 3: Si Ollama responde un JSON válido, extrae y normaliza
 *      `sugerenciasAlertas`, `graficosRecomendados` y `sugerenciasPreguntas`
 *      provenientes del LLM, retornando `origenMotor: "Ollama Docker (<modelo>)"`.
 *    - Paso 4: Si Ollama no está disponible o expira el timeout, retorna de
 *      inmediato las sugerencias deterministas etiquetando
 *      `origenMotor: "Motor Heurístico Local (Respaldo)"`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `fetch` y `AbortSignal.timeout` (nativos de Node.js 22+).
 *    - `./tiposAsistente.js` (contratos TypeScript de salida).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `postSugerenciasAdmin` en
 *      `backend/src/asistenteIA/asistenteController.ts`.
 *    - Salidas: Retorna `Promise<RespuestaSugerenciasAdminIA>` consumida por el
 *      copiloto administrativo (`CopilotoAdminFlotante.vue` y tarjetas de sugerencias).
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Los tipos de gráfico permitidos en `sugerenciasGraficos` se validan
 *      contra la lista `['barras', 'pastel', 'lineas', 'area', 'radar']` para
 *      evitar errores de renderizado en los componentes gráficos del Frontend.
 * ============================================================================
 */

import type {
  RespuestaSugerenciasAdminIA,
  SugerenciaAlertaIA,
  SugerenciaGraficoAncladoIA,
  SugerenciaCambioPreguntaIA
} from './tiposAsistente.js'
import { consultarOllamaJson, MODELO_DEFECTO } from '../services/ia/clienteOllama.js'

const MODELO_OLLAMA = MODELO_DEFECTO

export async function generarSugerenciasAdminConOllama(payload: {
  preguntas?: Array<{ id: string; texto: string; categoria?: string; tipo?: string }>
  alertasExistentes?: string[]
  graficosAncladosIds?: string[]
  resumenRespuestas?: { totalRespuestas: number; promedioClima: number }
}): Promise<RespuestaSugerenciasAdminIA> {
  const preguntas = Array.isArray(payload.preguntas) ? payload.preguntas : []
  const alertasActuales = (payload.alertasExistentes || []).map(a => a.toLowerCase())
  const ancladosIds = new Set(payload.graficosAncladosIds || [])

  // 1. Construir base de sugerencias inteligentes deterministas (Respaldo)
  const alertasFallback = construirAlertasSugeridas(alertasActuales)
  const graficosFallback = construirGraficosSugeridos(preguntas, ancladosIds)
  const preguntasFallback = construirMejorasPreguntas(preguntas)

  // 2. Consultar al contenedor Docker de Ollama para enriquecer sugerencias en vivo
  try {
    const muestraPreguntas = preguntas.slice(0, 8).map(p => `[${p.id}] (${p.categoria || 'Clima'}): "${p.texto}"`).join('\n')
    const prompt = `Eres un Consultor Senior en Psicometría Organizacional y Ciencia de Datos.
Analiza estas preguntas de la encuesta de clima laboral:
${muestraPreguntas}

Alertas ya creadas: ${alertasActuales.join(', ') || 'Ninguna'}
Gráficos ya anclados: ${Array.from(ancladosIds).join(', ') || 'Ninguno'}

Genera sugerencias en JSON estricto con esta estructura:
{
  "sugerenciasAlertas": [
    {
      "id": "sug-alerta-1",
      "nombre": "Nombre corto de la alerta sugerida",
      "descripcion": "Descripción clara del riesgo",
      "nivel": 2,
      "severidad": "Alta",
      "modoEnfoque": "especifico",
      "palabrasClave": ["palabra1", "palabra2", "palabra3"],
      "protocoloAccion": "Acción recomendada para RRHH",
      "motivoIA": "Por qué te sugiero crear esta alerta"
    }
  ],
  "sugerenciasPreguntas": [
    {
      "id": "sug-preg-1",
      "idPregunta": "ID exacto de una pregunta de la lista",
      "categoria": "Categoría",
      "textoActual": "Texto original",
      "textoSugerido": "Pregunta ultra simple y directa",
      "justificacionPsicometrica": "Simplifica el lenguaje para que sea muy fácil y rápido de entender y responder con precisión"
    }
  ],
  "graficosRecomendados": [
    {
      "id": "sug-graf-1",
      "idPregunta": "ID exacto de una pregunta de la lista",
      "textoPregunta": "Texto de la pregunta",
      "tituloSugerido": "Título corto del indicador",
      "tipoGrafico": "barras",
      "razonAnclaje": "Razón analítica para anclar este gráfico"
    }
  ]
}`

    const parsed = await consultarOllamaJson(prompt, 9000)

    if (parsed && typeof parsed === 'object') {
      const alertasIA: SugerenciaAlertaIA[] = Array.isArray(parsed.sugerenciasAlertas) && parsed.sugerenciasAlertas.length > 0
        ? parsed.sugerenciasAlertas.slice(0, 2).map((a: any, i: number) => ({
            id: a.id || `ollama-alerta-${Date.now()}-${i}`,
            nombre: a.nombre || alertasFallback[0]?.nombre || 'Riesgo de Rotación Temprana',
            descripcion: a.descripcion || 'Detección temprana de intención de retiro y desmotivación.',
            nivel: (a.nivel >= 1 && a.nivel <= 4 ? a.nivel : 2) as 1 | 2 | 3 | 4,
            severidad: a.severidad || 'Alta',
            modoEnfoque: a.modoEnfoque === 'general' ? 'general' : 'especifico',
            palabrasClave: Array.isArray(a.palabrasClave) ? a.palabrasClave : ['renuncia', 'desmotivación', 'sobrecarga'],
            protocoloAccion: a.protocoloAccion || 'Entrevista de retención y ajuste de carga operativa.',
            motivoIA: a.motivoIA || 'Ollama detectó oportunidad de blindar la retención de talento.'
          }))
        : alertasFallback

      const rawGraficosIA = Array.isArray(parsed.graficosRecomendados) && parsed.graficosRecomendados.length > 0
        ? parsed.graficosRecomendados
        : (Array.isArray(parsed.sugerenciasGraficos) ? parsed.sugerenciasGraficos : [])

      const graficosIA: SugerenciaGraficoAncladoIA[] = rawGraficosIA.length > 0
        ? rawGraficosIA.slice(0, 3).map((g: any, i: number) => ({
            id: g.id || `ollama-graf-${Date.now()}-${i}`,
            idPregunta: g.idPregunta || graficosFallback[i]?.idPregunta || preguntas[i]?.id || 'b2-p3-gusto',
            textoPregunta: g.textoPregunta || graficosFallback[i]?.textoPregunta || preguntas[i]?.texto || 'Indicador de Clima',
            tituloSugerido: g.tituloSugerido || `Indicador IA #${i + 1}`,
            tipoGrafico: (['barras', 'pastel', 'lineas', 'area', 'radar'].includes(g.tipoGrafico) ? g.tipoGrafico : 'barras') as any,
            razonAnclaje: g.razonAnclaje || 'Recomendado por Ollama para monitoreo ejecutivo.'
          }))
        : graficosFallback

      const preguntasIA: SugerenciaCambioPreguntaIA[] = Array.isArray(parsed.sugerenciasPreguntas) && parsed.sugerenciasPreguntas.length > 0
        ? parsed.sugerenciasPreguntas.slice(0, 3).map((p: any, i: number) => ({
            id: p.id || `ollama-preg-${Date.now()}-${i}`,
            idPregunta: p.idPregunta || preguntasFallback[i]?.idPregunta || preguntas[i]?.id || 'b2-p3-gusto',
            categoria: p.categoria || preguntasFallback[i]?.categoria || 'Clima Organizacional',
            textoActual: p.textoActual || preguntasFallback[i]?.textoActual || preguntas[i]?.texto || '',
            textoSugerido: p.textoSugerido || preguntasFallback[i]?.textoSugerido || '',
            justificacionPsicometrica: p.justificacionPsicometrica || 'Optimización psicométrica sugerida por Ollama.'
          })).filter((p: SugerenciaCambioPreguntaIA) => Boolean(p.textoSugerido))
        : preguntasFallback

      return {
        origenMotor: `Ollama Docker (${MODELO_OLLAMA})`,
        sugerenciasAlertas: alertasIA,
        sugerenciasGraficos: graficosIA,
        sugerenciasPreguntas: preguntasIA.length > 0 ? preguntasIA : preguntasFallback
      }
    }
  } catch {
    // Continúa con las sugerencias calibradas de respaldo si el contenedor Ollama no está disponible
  }

  return {
    origenMotor: 'Motor Heurístico Local (Respaldo)',
    sugerenciasAlertas: alertasFallback,
    sugerenciasGraficos: graficosFallback,
    sugerenciasPreguntas: preguntasFallback
  }
}

function construirAlertasSugeridas(alertasActuales: string[]): SugerenciaAlertaIA[] {
  const catalogo: SugerenciaAlertaIA[] = [
    {
      id: 'sug-alerta-rotacion',
      nombre: 'Fuga de Talento y Renuncia Silenciosa',
      descripcion: 'Detecta expresiones de desvinculación emocional, búsqueda de otro empleo o intención de retiro.',
      nivel: 2,
      severidad: 'Alta',
      modoEnfoque: 'especifico',
      palabrasClave: ['renunciar', 'me voy', 'otro trabajo', 'desmotivado', 'estancado', 'sin futuro'],
      protocoloAccion: 'Activar sesión de escucha 1 a 1 con Gestión Humana y revisar plan de carrera.',
      motivoIA: 'Te sugiero crear esta alerta para anticipar bajas voluntarias antes de que ocurran.'
    },
    {
      id: 'sug-alerta-sobrecarga',
      nombre: 'Sobrecarga Operativa y Desconexión Laboral',
      descripcion: 'Identifica fatiga por exceso de metas, turnos extendidos o falta de pausas activas.',
      nivel: 3,
      severidad: 'Moderada',
      modoEnfoque: 'especifico',
      palabrasClave: ['sobrecarga', 'horas extras', 'sin descanso', 'fatiga', 'presión', 'metas imposibles'],
      protocoloAccion: 'Equilibrar asignación de turnos y programar pausas activas en la operación.',
      motivoIA: 'Te sugiero esta alerta para prevenir el síndrome de Burnout en campañas de alto flujo.'
    }
  ]

  return catalogo.filter(c => !alertasActuales.some(actual => actual.includes(c.nombre.toLowerCase().substring(0, 8))))
}

function construirGraficosSugeridos(
  preguntas: Array<{ id: string; texto: string; categoria?: string; tipo?: string }>,
  ancladosIds: Set<string>
): SugerenciaGraficoAncladoIA[] {
  const candidatas = preguntas.filter(p => !ancladosIds.has(p.id) && p.tipo !== 'abierta' && p.tipo !== 'texto')
  return candidatas.slice(0, 3).map((p, idx) => ({
    id: `sug-graf-${p.id}`,
    idPregunta: p.id,
    textoPregunta: p.texto,
    tituloSugerido: `Indicador IA: ${p.texto.substring(0, 42)}${p.texto.length > 42 ? '...' : ''}`,
    tipoGrafico: idx % 2 === 0 ? 'barras' : 'pastel',
    razonAnclaje: idx % 2 === 0
      ? 'Gráfico de barras ideal para comparar distribución de respuestas del 1 al 5.'
      : 'Gráfico circular recomendado para visualizar proporción de favorabilidad rápida.'
  }))
}

function construirMejorasPreguntas(
  preguntas: Array<{ id: string; texto: string; categoria?: string }>
): SugerenciaCambioPreguntaIA[] {
  const sugerencias: SugerenciaCambioPreguntaIA[] = []
  for (const p of preguntas) {
    if (sugerencias.length >= 3) break
    const texto = (p.texto || '').trim()
    if (!texto) continue

    const textoSimple = generarFormulacionSimpleDirecta(texto)
    if (textoSimple !== texto) {
      sugerencias.push({
        id: `sug-preg-${p.id}`,
        idPregunta: p.id,
        categoria: p.categoria || 'Clima Organizacional',
        textoActual: texto,
        textoSugerido: textoSimple,
        justificacionPsicometrica: 'Pregunta simple, directa y asertiva (escala 1 = Mal a 5 = Excelente / Muy mal a Muy bien) para facilitar la respuesta.'
      })
    }
  }
  return sugerencias
}

function generarFormulacionSimpleDirecta(textoOriginal: string): string {
  const limpio = textoOriginal.replace(/\?+$/, '').replace(/^¿+/, '').trim()
  if (/jefe|líder|lider|supervis/i.test(limpio)) {
    return '¿Qué tan bien te trata y apoya tu jefe directo? (1 = Muy mal, 2 = Mal, 3 = Regular, 4 = Bien, 5 = Muy bien / Excelente)'
  }
  if (/ambiente|respeto|convivencia|compañer/i.test(limpio)) {
    return 'Del 1 al 5 (teniendo en cuenta que 1 es Mal y 5 es Excelente), ¿qué tan bueno es el trato y respeto entre tus compañeros?'
  }
  if (/herramienta|espacio|condicion|silla|puesto/i.test(limpio)) {
    return 'Del 1 al 5 (donde 1 es Mal y 5 es Excelente), ¿qué tan cómodas y buenas son tus herramientas de trabajo?'
  }
  return `Del 1 al 5 (teniendo en cuenta que 1 es Mal y 5 es Excelente), ¿qué tan satisfecho estás con: "${limpio}"?`
}
