/**
 * ============================================================================
 * CONTROLADOR DE INTELIGENCIA ARTIFICIAL Y NLP (controllers/iaController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Expone los controladores HTTP para analizar respuestas de texto abierto,
 *    generar conclusiones ejecutivas de clima laboral y sintetizar comentarios
 *    libres de colaboradores mediante el motor híbrido Ollama + Heurístico.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `postAnalizarRespuesta` (`POST /api/ia/analizar-respuesta`):
 *      1. Valida que el body contenga `respuestaTexto` (HTTP `400` si falta).
 *      2. Invoca `IAService.analizarTextoAbierto(textoPregunta, respuestaTexto)`
 *         y retorna la clasificación, puntaje, palabras clave y alerta detectada.
 *    - `postGenerarConclusiones` (`POST /api/ia/conclusiones`):
 *      1. Recibe `porcentajeClima`, `enps` y `totalRespuestas`.
 *      2. Invoca `IAService.generarConclusionesEjecutivas()` y devuelve
 *         diagnóstico, fortalezas, puntos de atención y recomendación directiva.
 *    - `postResumirComentarios` (`POST /api/ia/resumen-comentarios`):
 *      1. Extrae el arreglo `comentarios` del body.
 *      2. Llama a `IAService.resumirComentariosOllama(lista)` y retorna el
 *         resumen ejecutivo, los puntos clave y el nombre del motor utilizado.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/routes/iaRoutes.ts`.
 *    - Salidas: Delega la lógica de negocio a `../services/iaService.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Para las rutas del copiloto administrativo (`/sugerencias-admin` e
 *      `/informe-detallado-pdf`), revisa `src/asistenteIA/asistenteController.ts`.
 * ============================================================================
 */

import type { Request, Response } from 'express'
import { IAService } from '../services/iaService.js'
import { MODELO_DEFECTO } from '../services/ia/clienteOllama.js'

/**
 * GET /api/ia/estado
 * Verifica la disponibilidad del motor Ollama y retorna el modelo configurado
 */
export async function getEstadoIA(_req: Request, res: Response): Promise<void> {
  try {
    const conectado = await IAService.verificarEstadoOllama()
    res.json({
      ok: true,
      conectado,
      modelos: [MODELO_DEFECTO],
      motor: conectado ? `Ollama (${MODELO_DEFECTO})` : 'Motor Heurístico Local (Respaldo)'
    })
  } catch {
    res.json({
      ok: true,
      conectado: false,
      modelos: [MODELO_DEFECTO],
      motor: 'Motor Heurístico Local (Respaldo)'
    })
  }
}

/**
 * POST /api/ia/analizar-respuesta
 * Analiza texto libre detectando sentimiento y alertas psicosociales
 */
export async function postAnalizarRespuesta(req: Request, res: Response): Promise<void> {
  try {
    const { textoPregunta, respuestaTexto } = req.body
    if (!respuestaTexto) {
      res.status(400).json({ error: 'Se requiere el campo respuestaTexto' })
      return
    }

    const resultado = await IAService.analizarTextoAbierto(
      textoPregunta || 'Comentario de encuesta',
      respuestaTexto
    )

    res.json(resultado)
  } catch (error: any) {
    console.error('[iaController.postAnalizarRespuesta] Error:', error)
    res.status(500).json({ error: 'Error en el servicio de IA' })
  }
}

/**
 * POST /api/ia/conclusiones
 * Genera conclusiones ejecutivas a partir de los indicadores actuales
 */
export async function postGenerarConclusiones(req: Request, res: Response): Promise<void> {
  try {
    const { porcentajeClima, enps, totalRespuestas } = req.body

    const conclusiones = await IAService.generarConclusionesEjecutivas(
      Number(porcentajeClima || 75),
      Number(enps || 20),
      Number(totalRespuestas || 30)
    )

    res.json(conclusiones)
  } catch (error: any) {
    console.error('[iaController.postGenerarConclusiones] Error:', error)
    res.status(500).json({ error: 'Error al generar conclusiones con IA' })
  }
}

/**
 * POST /api/ia/resumen-comentarios
 * Resume y sintetiza los comentarios libres dejados por los colaboradores con Ollama
 */
export async function postResumirComentarios(req: Request, res: Response): Promise<void> {
  try {
    const { comentarios } = req.body
    const lista = Array.isArray(comentarios) ? comentarios : []

    const resultado = await IAService.resumirComentariosOllama(lista)
    res.json(resultado)
  } catch (error: any) {
    console.error('[iaController.postResumirComentarios] Error:', error)
    res.status(500).json({ error: 'Error al resumir comentarios con IA Ollama' })
  }
}
