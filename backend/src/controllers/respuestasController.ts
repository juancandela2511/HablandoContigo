/**
 * ============================================================================
 * CONTROLADOR BARRIL DE RESPUESTAS (controllers/respuestasController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Archivo barril (barrel module) que unifica y re-exporta los controladores
 *    de lectura de respuestas/métricas y los controladores transaccionales de
 *    registro de envíos y limpieza de datos de prueba.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Re-exporta `getRespuestas` y `getMetricasEncuesta` desde
 *      `./respuestas/consultarRespuestasControlador.js`.
 *    - Re-exporta `createRespuesta` y `limpiarRespuestas` desde
 *      `./respuestas/registroRespuestasControlador.js`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - Submódulos internos en `./respuestas/*.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Importa de `./respuestas/consultarRespuestasControlador.ts` y
 *      `./respuestas/registroRespuestasControlador.ts`.
 *    - Salidas: Consumido por `backend/src/routes/respuestasRoutes.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Mantén las consultas de lectura en `consultarRespuestasControlador.ts`
 *      y las escrituras transaccionales en `registroRespuestasControlador.ts`.
 * ============================================================================
 */

export { getRespuestas, getMetricasEncuesta } from './respuestas/consultarRespuestasControlador.js'
export { createRespuesta, limpiarRespuestas } from './respuestas/registroRespuestasControlador.js'
