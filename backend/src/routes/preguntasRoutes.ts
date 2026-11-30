/**
 * ============================================================================
 * ENRUTADOR DEL CATÁLOGO DE PREGUNTAS (backend/src/routes/preguntasRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo `/api/preguntas` para consultar el catálogo
 *    de preguntas de una encuesta y permitir a los usuarios autorizados crear,
 *    actualizar o eliminar preguntas individuales en PostgreSQL.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `GET /api/preguntas` -> `getPreguntas`: Público; devuelve las preguntas
 *      ordenadas por `secuencia ASC` (filtrables por `?idEncuesta=enc-001`).
 *    - `POST /api/preguntas` -> `createPregunta`: Protegido por `verificarToken`
 *      y `exigirRol(['Super Administrador', 'Administrador', 'Supervisor'])`.
 *    - `PUT /api/preguntas/:id` -> `updatePregunta`: Protegido por JWT y rol
 *      de gestión; actualiza texto, opciones JSONB, secuencia o metadata.
 *    - `DELETE /api/preguntas/:id` -> `deletePregunta`: Protegido por JWT y rol
 *      de gestión; elimina una pregunta por su clave primaria `id`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/preguntas`.
 *    - Salidas: Invoca `getPreguntas`, `createPregunta`, `updatePregunta` y
 *      `deletePregunta` de `../controllers/preguntasController.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Además de este CRUD individual, cuando el administrador guarda una
 *      encuesta completa desde el editor de proyectos, `updateEncuesta` en
 *      `mutacionEncuestasControlador.ts` sincroniza todo el arreglo de preguntas
 *      en una sola transacción SQL.
 * ============================================================================
 */

import { Router } from 'express'
import {
  getPreguntas,
  createPregunta,
  updatePregunta,
  deletePregunta
} from '../controllers/preguntasController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

const rolesGestionPreguntas = ['Super Administrador', 'Administrador', 'Supervisor']

router.get('/', getPreguntas)
router.post('/', verificarToken, exigirRol(rolesGestionPreguntas), createPregunta)
router.put('/:id', verificarToken, exigirRol(rolesGestionPreguntas), updatePregunta)
router.delete('/:id', verificarToken, exigirRol(rolesGestionPreguntas), deletePregunta)

export default router
