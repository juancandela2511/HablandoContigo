/**
 * ============================================================================
 * ENRUTADOR DE INTELIGENCIA ARTIFICIAL Y NLP (backend/src/routes/iaRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Centraliza bajo el prefijo `/api/ia` todos los endpoints de procesamiento
 *    de lenguaje natural (NLP), análisis de sentimiento, síntesis de comentarios
 *    con Ollama, sugerencias proactivas del copiloto administrativo y redacción
 *    de informes ejecutivos para exportación PDF.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `POST /api/ia/analizar-respuesta` -> `postAnalizarRespuesta`: Evalúa una
 *      respuesta abierta detectando sentimiento (`Buena`/`Mala`/`Neutra`) y
 *      alertas psicosociales (`acoso`, `depresion`, `renuncia_inminente`, `burnout`).
 *    - `POST /api/ia/conclusiones` -> `postGenerarConclusiones`: Genera un
 *      diagnóstico rápido a partir de `% Clima`, `eNPS` y total de respuestas.
 *    - `POST /api/ia/resumen-comentarios` -> `postResumirComentarios`: Sintetiza
 *      lotes de comentarios libres con Ollama o motor heurístico de polaridad.
 *    - `POST /api/ia/sugerencias-admin` -> `postSugerenciasAdmin`: Recomienda
 *      nuevas alertas, gráficos a anclar y mejoras de redacción en preguntas.
 *    - `POST /api/ia/informe-detallado-pdf` -> `postInformeDetalladoPdf`:
 *      Genera fortalezas, debilidades y plan estratégico para el reporte PDF.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/ia` (con rate
 *      limit de 60 peticiones cada 5 minutos por IP).
 *    - Salidas: Conecta con `../controllers/iaController.js` y con
 *      `../asistenteIA/asistenteController.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Ningún endpoint de `/api/ia` falla con error 500 si el contenedor de
 *      Ollama está apagado: todos los servicios subyacentes conmutan de forma
 *      transparente al motor heurístico local en español.
 * ============================================================================
 */

import { Router } from 'express'
import { postAnalizarRespuesta, postGenerarConclusiones, postResumirComentarios, getEstadoIA } from '../controllers/iaController.js'
import { postSugerenciasAdmin, postInformeDetalladoPdf } from '../asistenteIA/asistenteController.js'

const router = Router()

// GET /api/ia/estado
router.get('/estado', getEstadoIA)

// POST /api/ia/analizar-respuesta
router.post('/analizar-respuesta', postAnalizarRespuesta)

// POST /api/ia/conclusiones
router.post('/conclusiones', postGenerarConclusiones)

// POST /api/ia/resumen-comentarios
router.post('/resumen-comentarios', postResumirComentarios)

// POST /api/ia/sugerencias-admin (Alertas, Gráficos Anclados y Mejora de Preguntas)
router.post('/sugerencias-admin', postSugerenciasAdmin)

// POST /api/ia/informe-detallado-pdf (Fortalezas, Debilidades y Conclusiones PDF)
router.post('/informe-detallado-pdf', postInformeDetalladoPdf)

export default router
