/**
 * ============================================================================
 * CONTROLADOR BARRIL DE ENCUESTAS (backend/src/controllers/encuestasController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Archivo barril (barrel module) que agrupa y re-exporta los controladores
 *    de lectura de encuestas/alertas y los controladores transaccionales de
 *    creación, actualización y eliminación de proyectos de encuestas.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Re-exporta `getEncuestas`, `getEncuestaById` y `getAlertasConfig` desde
 *      `./encuestas/consultarEncuestasControlador.js`.
 *    - Re-exporta `updateEncuesta` y `deleteEncuesta` desde
 *      `./encuestas/mutacionEncuestasControlador.js`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - Submódulos internos en `./encuestas/*.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Importa de `./encuestas/consultarEncuestasControlador.ts` y
 *      `./encuestas/mutacionEncuestasControlador.ts`.
 *    - Salidas: Consumido por `backend/src/routes/encuestasRoutes.ts` y por
 *      `backend/src/index.ts` (para `GET /api/alertas-config`).
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Si necesitas modificar cómo se formatea una encuesta hacia el Frontend,
 *      revisa también `backend/src/services/encuestasMapperService.ts`.
 * ============================================================================
 */

export {
  getEncuestas,
  getEncuestaById,
  getAlertasConfig
} from './encuestas/consultarEncuestasControlador.js'

export {
  updateEncuesta,
  deleteEncuesta
} from './encuestas/mutacionEncuestasControlador.js'
