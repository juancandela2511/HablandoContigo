/**
 * ============================================================================
 * ENRUTADOR DE HISTÓRICO DE PERIODOS (backend/src/routes/historicoRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo `/api/historico-periodos` para consultar,
 *    archivar y revertir cierres oficiales de periodos anuales o campañas de
 *    clima laboral en la tabla `historico_periodos`.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `GET /api/historico-periodos` -> `getHistoricoPeriodos`: Devuelve la
 *      lista de cierres históricos ordenados por año descendente.
 *    - `POST /api/historico-periodos` -> `createHistoricoPeriodo`: Protegido
 *      con `verificarToken` y `exigirRol(['Super Administrador', 'Administrador'])`;
 *      registra una nueva instantánea de cierre de campaña.
 *    - `DELETE /api/historico-periodos/:id` -> `deleteHistoricoPeriodo`:
 *      Protegido con `verificarToken` y rol administrativo; elimina un cierre
 *      específico cuando se revierte la finalización de un proyecto.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/historico-periodos`;
 *      consumido por `frontend/src/Almacenes/historico/persistenciaHistorico.ts`.
 *    - Salidas: Invoca a `../controllers/historicoController.js` y middlewares
 *      de `../middlewares/authMiddleware.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Al eliminar un registro histórico (`DELETE /:id`), envía siempre el `id`
 *      del registro histórico (`hist-...`), nunca el `id_encuesta`.
 * ============================================================================
 */

import { Router } from 'express'
import {
  getHistoricoPeriodos,
  createHistoricoPeriodo,
  deleteHistoricoPeriodo
} from '../controllers/historicoController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

const rolesAdminHistorico = ['Super Administrador', 'Administrador']

router.get('/', getHistoricoPeriodos)
router.post('/', verificarToken, exigirRol(rolesAdminHistorico), createHistoricoPeriodo)
router.delete('/:id', verificarToken, exigirRol(rolesAdminHistorico), deleteHistoricoPeriodo)

export default router
