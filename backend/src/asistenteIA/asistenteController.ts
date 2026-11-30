/**
 * ============================================================================
 * CONTROLADOR DEL COPILOTO ADMINISTRATIVO OLLAMA (asistenteIA/asistenteController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Expone los controladores HTTP para las dos funciones avanzadas del
 *    Copiloto Administrativo de Inteligencia Artificial:
 *    1) Sugerencias proactivas de alertas, gráficos anclados y mejoras de
 *       preguntas (`POST /api/ia/sugerencias-admin`).
 *    2) Redacción del informe ejecutivo detallado para exportación PDF
 *       (`POST /api/ia/informe-detallado-pdf`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `postSugerenciasAdmin`:
 *      1. Extrae `preguntas`, `alertasExistentes`, `graficosAncladosIds` y
 *         `resumenRespuestas` de `req.body`.
 *      2. Invoca `generarSugerenciasAdminConOllama()` y devuelve el JSON con
 *         `origenMotor`, `sugerenciasAlertas`, `sugerenciasGraficos` y
 *         `sugerenciasPreguntas`.
 *    - `postInformeDetalladoPdf`:
 *      1. Recibe los indicadores globales y dimensiones en `req.body`.
 *      2. Invoca `generarInformeDetalladoPdfConOllama()` y devuelve el análisis
 *         completo de fortalezas, debilidades y plan estratégico para el PDF.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *    - `./generadorSugerenciasIA.js` y `./analizadorInformePdfIA.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/routes/iaRoutes.ts` bajo
 *      `/api/ia/sugerencias-admin` y `/api/ia/informe-detallado-pdf`.
 *    - Salidas: Consumido en el Frontend por
 *      `frontend/src/asistenteOllama/servicioAsistenteOllama.ts` y el generador
 *      de reportes PDF.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Ambos endpoints incluyen en su respuesta el campo `origenMotor` para que
 *      la interfaz de usuario muestre con total transparencia si la respuesta
 *      provino de `Ollama Docker (llama3)` o del `Motor Heurístico Local`.
 * ============================================================================
 */

import type { Request, Response } from 'express'
import { generarSugerenciasAdminConOllama } from './generadorSugerenciasIA.js'
import { generarInformeDetalladoPdfConOllama } from './analizadorInformePdfIA.js'

/**
 * POST /api/ia/sugerencias-admin
 * Genera sugerencias proactivas de alertas, gráficos anclados y preguntas
 */
export async function postSugerenciasAdmin(req: Request, res: Response): Promise<void> {
  try {
    const { preguntas, alertasExistentes, graficosAncladosIds, resumenRespuestas } = req.body || {}
    const resultado = await generarSugerenciasAdminConOllama({
      preguntas,
      alertasExistentes,
      graficosAncladosIds,
      resumenRespuestas
    })
    res.json(resultado)
  } catch (error: any) {
    console.error('[asistenteController.postSugerenciasAdmin] Error:', error)
    res.status(500).json({ error: 'Error al generar sugerencias administrativas con Ollama' })
  }
}

/**
 * POST /api/ia/informe-detallado-pdf
 * Genera análisis profundo de fortalezas, debilidades y conclusiones para el PDF
 */
export async function postInformeDetalladoPdf(req: Request, res: Response): Promise<void> {
  try {
    const resultado = await generarInformeDetalladoPdfConOllama(req.body || {})
    res.json(resultado)
  } catch (error: any) {
    console.error('[asistenteController.postInformeDetalladoPdf] Error:', error)
    res.status(500).json({ error: 'Error al generar análisis detallado para PDF con Ollama' })
  }
}
