/**
 * ============================================================================
 * ENRUTADOR DE ENCUESTAS Y PROYECTOS (backend/src/routes/encuestasRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo `/api/encuestas` para listar todos los
 *    proyectos de encuestas con sus preguntas, consultar un proyecto individual
 *    por su ID, crear o actualizar proyectos completos y eliminar proyectos.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `GET /api/encuestas` -> `getEncuestas`: Público (necesario para que los
 *      colaboradores anónimos carguen la encuesta activa sin iniciar sesión).
 *    - `GET /api/encuestas/:id` -> `getEncuestaById`: Público.
 *    - `POST /api/encuestas` y `PUT /api/encuestas/:id` -> `updateEncuesta`:
 *      Exigen JWT (`verificarToken`) y rol en `['Super Administrador', 'Administrador', 'Supervisor']`.
 *    - `DELETE /api/encuestas/:id` -> `deleteEncuesta`: Exige JWT y rol de
 *      gestión para eliminar un proyecto (excepto `enc-001` que está protegido).
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/encuestas`;
 *      consumido por `frontend/src/Almacenes/encuestas/servicioProyectos.ts`.
 *    - Salidas: Invoca `getEncuestas`, `getEncuestaById`, `updateEncuesta` y
 *      `deleteEncuesta` de `../controllers/encuestasController.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Tanto `POST /` como `PUT /:id` apuntan a `updateEncuesta`, ya que el
 *      controlador ejecuta un `INSERT ... ON CONFLICT (id) DO UPDATE` (Upsert)
 *      transaccional en PostgreSQL.
 * ============================================================================
 */

import { Router } from 'express'
import {
  getEncuestas,
  getEncuestaById,
  updateEncuesta,
  deleteEncuesta
} from '../controllers/encuestasController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

const rolesGestionEncuestas = ['Super Administrador', 'Administrador', 'Supervisor']

router.get('/', getEncuestas)
router.get('/:id', getEncuestaById)
router.post('/', verificarToken, exigirRol(rolesGestionEncuestas), updateEncuesta)
router.put('/:id', verificarToken, exigirRol(rolesGestionEncuestas), updateEncuesta)
router.delete('/:id', verificarToken, exigirRol(rolesGestionEncuestas), deleteEncuesta)

export default router
