/**
 * ============================================================================
 * ENRUTADOR DE RESPUESTAS DE COLABORADORES (backend/src/routes/respuestasRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo `/api/respuestas` para recibir los envíos
 *    anónimos de encuestas por parte de los colaboradores, consultar métricas
 *    rápidas por campaña, listar respuestas completas para auditoría y vaciar
 *    datos de prueba.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `POST /api/respuestas` -> `createRespuesta`: Público (los colaboradores
 *      responden la encuesta de clima sin cuenta ni login); guarda la respuesta
 *      en una transacción SQL atómica.
 *    - `GET /api/respuestas/metricas/:id_encuesta` -> `getMetricasEncuesta`:
 *      Público; devuelve conteo, promedio y alertas de una campaña específica.
 *    - `GET /api/respuestas` -> `getRespuestas`: Protegido con `verificarToken`
 *      para resguardar los metadatos de auditoría (`dispositivoUuid`, ubicación,
 *      equipo PC y comentarios) frente a accesos no autenticados.
 *    - `DELETE /api/respuestas/limpiar` -> `limpiarRespuestas`: Protegido con
 *      `verificarToken` y `exigirRol(['Super Administrador', 'Administrador'])`.
 *    - `DELETE /api/respuestas/:id`: Protegido con JWT y rol administrativo;
 *      elimina una respuesta individual por su `id_respuesta`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/respuestas`;
 *      consumido por `frontend/src/Almacenes/encuestas/servicioRespuestas.ts`.
 *    - Salidas: Invoca a `../controllers/respuestasController.js`, middlewares
 *      de `../middlewares/authMiddleware.js` y `../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - La ruta estática `DELETE /limpiar` debe declararse SIEMPRE antes de la
 *      ruta dinámica `DELETE /:id` para que Express no interprete `"limpiar"`
 *      como un parámetro `:id`.
 * ============================================================================
 */

import { Router } from 'express'
import {
  getRespuestas,
  createRespuesta,
  getMetricasEncuesta,
  limpiarRespuestas
} from '../controllers/respuestasController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

router.get('/', verificarToken, getRespuestas)
router.post('/', createRespuesta)
router.get('/metricas/:id_encuesta', getMetricasEncuesta)
router.delete('/limpiar', verificarToken, exigirRol(['Super Administrador', 'Administrador']), limpiarRespuestas)
router.delete('/:id', verificarToken, exigirRol(['Super Administrador', 'Administrador']), async (req, res) => {
  const { pool } = await import('../config/db.js')
  try {
    await pool.query('DELETE FROM respuestas WHERE id_respuesta = $1', [req.params.id])
    res.json({ ok: true, mensaje: 'Respuesta eliminada' })
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

export default router
