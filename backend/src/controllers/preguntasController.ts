/**
 * ============================================================================
 * CONTROLADOR DEL CATÁLOGO DE PREGUNTAS (controllers/preguntasController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Ejecuta las operaciones CRUD individuales sobre la tabla `preguntas` en
 *    PostgreSQL (`GET`, `POST`, `PUT`, `DELETE` en `/api/preguntas`),
 *    gestionando sus opciones de respuesta en formato JSONB, obligatoriedad,
 *    secuencia y metadatos de presentación.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `getPreguntas`: Consulta todas las preguntas (o filtra por
 *      `?idEncuesta=...` si se envía en el query string) ordenadas por
 *      `secuencia ASC, created_at ASC`.
 *    - `createPregunta`:
 *      1. Verifica que `texto` y `categoria` estén presentes (HTTP `400` si no).
 *      2. Genera un ID único `p-${timestamp}-${random}` e inserta la fila en
 *         la tabla `preguntas` serializando `opciones` y `metadata` a JSONB.
 *    - `updatePregunta`: Actualiza los campos enviados mediante `COALESCE`
 *      para el `:id` indicado (HTTP `404` si no existe).
 *    - `deletePregunta`: Elimina la pregunta por `:id` y retorna HTTP `404` si
 *      no se encontró.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/routes/preguntasRoutes.ts`.
 *    - Salidas: Lee y modifica la tabla `preguntas` mediante `../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Este controlador acepta tanto `esObligatoria` como `obligatoria` en el
 *      payload para mantener compatibilidad total con distintas vistas del
 *      editor de cuestionarios.
 * ============================================================================
 */

import { Request, Response } from 'express'
import { pool } from '../config/db.js'

/**
 * GET /api/preguntas
 * Consulta todas las preguntas registradas en la base de datos incluyendo esObligatoria y metadata
 */
export async function getPreguntas(req: Request, res: Response): Promise<void> {
  try {
    const { idEncuesta } = req.query

    let query = `
      SELECT 
        id,
        id_encuesta AS "idEncuesta",
        bloque_id AS "bloqueId",
        categoria,
        texto,
        tipo,
        opciones,
        secuencia,
        es_obligatoria AS "esObligatoria",
        metadata
      FROM preguntas
    `
    const params: any[] = []

    if (idEncuesta) {
      query += ' WHERE id_encuesta = $1'
      params.push(idEncuesta)
    }

    query += ' ORDER BY secuencia ASC, created_at ASC'

    const result = await pool.query(query, params)
    res.json(result.rows)
  } catch (error: any) {
    console.error('[preguntasController] Error al obtener preguntas:', error)
    res.status(500).json({ error: 'Error al consultar las preguntas en la base de datos', details: error.message })
  }
}

/**
 * POST /api/preguntas
 * Crea una nueva pregunta en el cuestionario
 */
export async function createPregunta(req: Request, res: Response): Promise<void> {
  try {
    const { idEncuesta, bloqueId, categoria, texto, tipo, opciones, secuencia, esObligatoria, obligatoria, metadata } = req.body

    if (!texto || !categoria) {
      res.status(400).json({ error: 'El texto y la categoría de la pregunta son obligatorios' })
      return
    }

    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`
    const obligatoriaFinal = Boolean(esObligatoria ?? obligatoria ?? true)
    const metaFinal = typeof metadata === 'object' && metadata !== null ? metadata : {}

    const insertResult = await pool.query(`
      INSERT INTO preguntas (id, id_encuesta, bloque_id, categoria, texto, tipo, opciones, secuencia, es_obligatoria, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      id,
      idEncuesta || 'enc-001',
      bloqueId || 'bloque-1',
      categoria,
      texto,
      tipo || 'multiple',
      JSON.stringify(opciones || []),
      secuencia || 1,
      obligatoriaFinal,
      JSON.stringify(metaFinal)
    ])

    res.status(201).json({ message: 'Pregunta creada exitosamente', pregunta: insertResult.rows[0] })
  } catch (error: any) {
    console.error('[preguntasController] Error al crear pregunta:', error)
    res.status(500).json({ error: 'Error al guardar la pregunta', details: error.message })
  }
}

/**
 * PUT /api/preguntas/:id
 * Actualiza una pregunta existente por su ID
 */
export async function updatePregunta(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params
    const { categoria, texto, tipo, opciones, secuencia, esObligatoria, obligatoria, metadata } = req.body

    const obligatoriaParam =
      esObligatoria !== undefined ? Boolean(esObligatoria) : (obligatoria !== undefined ? Boolean(obligatoria) : null)
    const metadataParam =
      metadata !== undefined && typeof metadata === 'object' && metadata !== null ? JSON.stringify(metadata) : null

    const updateResult = await pool.query(`
      UPDATE preguntas
      SET 
        categoria = COALESCE($1, categoria),
        texto = COALESCE($2, texto),
        tipo = COALESCE($3, tipo),
        opciones = COALESCE($4, opciones),
        secuencia = COALESCE($5, secuencia),
        es_obligatoria = COALESCE($6, es_obligatoria),
        metadata = COALESCE($7, metadata),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $8
      RETURNING *
    `, [
      categoria,
      texto,
      tipo,
      opciones ? JSON.stringify(opciones) : null,
      secuencia,
      obligatoriaParam,
      metadataParam,
      id
    ])

    if (updateResult.rows.length === 0) {
      res.status(404).json({ error: 'Pregunta no encontrada' })
      return
    }

    res.json({ message: 'Pregunta actualizada exitosamente', pregunta: updateResult.rows[0] })
  } catch (error: any) {
    console.error('[preguntasController] Error al actualizar pregunta:', error)
    res.status(500).json({ error: 'Error al actualizar la pregunta', details: error.message })
  }
}

/**
 * DELETE /api/preguntas/:id
 * Elimina una pregunta por su ID
 */
export async function deletePregunta(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params
    const deleteResult = await pool.query('DELETE FROM preguntas WHERE id = $1 RETURNING *', [id])

    if (deleteResult.rows.length === 0) {
      res.status(404).json({ error: 'Pregunta no encontrada' })
      return
    }

    res.json({ message: 'Pregunta eliminada exitosamente' })
  } catch (error: any) {
    console.error('[preguntasController] Error al eliminar pregunta:', error)
    res.status(500).json({ error: 'Error al eliminar la pregunta', details: error.message })
  }
}
