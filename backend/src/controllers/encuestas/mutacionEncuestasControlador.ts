/**
 * ============================================================================
 * CONTROLADOR DE EDICIÓN Y ELIMINACIÓN DE ENCUESTAS (mutacionEncuestasControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Gestiona la persistencia transaccional de proyectos de encuestas
 *    (`POST /api/encuestas` y `PUT /api/encuestas/:id`) junto con todo su
 *    catálogo de preguntas, y la eliminación segura de proyectos secundarios
 *    (`DELETE /api/encuestas/:id`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `updateEncuesta`:
 *      1. Toma una conexión dedicada del pool (`pool.connect()`) e inicia una
 *         transacción SQL (`BEGIN`).
 *      2. Normaliza el estado (`'Finalizada'` del Frontend se almacena como
 *         `'Cerrada'` en SQL y se preserva en `metadata.estadoFrontend`).
 *      3. Ejecuta un `INSERT INTO encuestas ... ON CONFLICT (id) DO UPDATE`
 *         guardando los bloques y metadatos en la columna JSONB `metadata`.
 *      4. Si el body incluye el arreglo `preguntas`, reemplaza las preguntas de
 *         esa encuesta usando `construirParametrosInsercionPregunta()`.
 *      5. Confirma la transacción (`COMMIT`) y, si es `'enc-001'`, sincroniza
 *         el archivo `preguntas.json` fuera de la transacción para no retener
 *         locks en PostgreSQL. En caso de fallo ejecuta `ROLLBACK`.
 *    - `deleteEncuesta`:
 *      1. Bloquea cualquier intento de borrar la encuesta troncal `'enc-001'`.
 *      2. Elimina las preguntas asociadas y la encuesta dentro de un bloque
 *         transaccional `BEGIN` / `COMMIT`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../encuestasController.ts` y montado en
 *      `src/routes/encuestasRoutes.ts`.
 *    - Salidas: Escribe en las tablas `encuestas` y `preguntas` mediante
 *      `../../config/db.js` y utiliza `../../services/encuestasMapperService.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - El uso de `client.release()` en el bloque `finally` es obligatorio en
 *      ambas funciones para devolver la conexión al pool incluso si ocurre una
 *      excepción SQL.
 * ============================================================================
 */

import type { Request, Response } from 'express'
import { pool } from '../../config/db.js'
import {
  construirParametrosInsercionPregunta,
  sincronizarPreguntasJsonLocales
} from '../../services/encuestasMapperService.js'

export async function updateEncuesta(req: Request, res: Response): Promise<void> {
  const client = await pool.connect()
  try {
    const id = String(req.params.id || req.body?.id || 'enc-001')
    const { titulo, descripcion, departamento, estado, bloques, metadata, preguntas } = req.body
    const autorRegistro = req.usuario?.nombre || req.body?.creadoPor || 'Administrador'

    await client.query('BEGIN')

    const estadoFrontend = estado || metadata?.estadoFrontend || 'Activa'
    const estadoSql = estadoFrontend === 'Finalizada'
      ? 'Cerrada'
      : (['Activa', 'Borrador', 'Cerrada', 'Archivada'].includes(estadoFrontend) ? estadoFrontend : 'Activa')

    const encMetadata = {
      ...(typeof metadata === 'object' && metadata !== null ? metadata : {}),
      estadoFrontend,
      bloques: Array.isArray(bloques) ? bloques : (metadata?.bloques || [])
    }

    await client.query(`
      INSERT INTO encuestas (
        id, titulo, descripcion, departamento, estado,
        total_respuestas, alertas_registradas, puntaje_promedio,
        fecha_creacion, creado_por, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, TO_CHAR(CURRENT_TIMESTAMP, 'DD Mon YYYY')), $10, $11)
      ON CONFLICT (id) DO UPDATE
      SET 
        titulo = COALESCE(EXCLUDED.titulo, encuestas.titulo),
        descripcion = COALESCE(EXCLUDED.descripcion, encuestas.descripcion),
        departamento = COALESCE(EXCLUDED.departamento, encuestas.departamento),
        estado = EXCLUDED.estado,
        total_respuestas = COALESCE(EXCLUDED.total_respuestas, encuestas.total_respuestas),
        alertas_registradas = COALESCE(EXCLUDED.alertas_registradas, encuestas.alertas_registradas),
        puntaje_promedio = COALESCE(EXCLUDED.puntaje_promedio, encuestas.puntaje_promedio),
        metadata = EXCLUDED.metadata,
        updated_at = CURRENT_TIMESTAMP
    `, [
      id,
      titulo || 'Proyecto Clima Laboral',
      descripcion || '',
      departamento || 'General',
      estadoSql,
      Number(encMetadata.totalRespuestas ?? 0),
      Number(encMetadata.alertasRegistradas ?? 0),
      Number(encMetadata.puntajePromedio ?? 5.0),
      encMetadata.fechaCreacion || null,
      autorRegistro,
      JSON.stringify(encMetadata)
    ])

    const tienePreguntas = Array.isArray(preguntas) && preguntas.length > 0

    if (tienePreguntas) {
      await client.query('DELETE FROM preguntas WHERE id_encuesta = $1', [id])
      for (let i = 0; i < preguntas.length; i++) {
        const params = construirParametrosInsercionPregunta(id, preguntas[i], i)
        await client.query(`
          INSERT INTO preguntas (
            id, id_encuesta, secuencia, bloque_id, categoria, texto, tipo, opciones, es_obligatoria, metadata
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO UPDATE SET
            id_encuesta = EXCLUDED.id_encuesta,
            secuencia = EXCLUDED.secuencia,
            bloque_id = EXCLUDED.bloque_id,
            categoria = EXCLUDED.categoria,
            texto = EXCLUDED.texto,
            tipo = EXCLUDED.tipo,
            opciones = EXCLUDED.opciones,
            es_obligatoria = EXCLUDED.es_obligatoria,
            metadata = EXCLUDED.metadata
        `, params)
      }
    }

    await client.query('COMMIT')

    // Sincronizar archivo JSON local fuera de la transacción SQL para no retener bloqueos de BD
    if (tienePreguntas && id === 'enc-001') {
      await sincronizarPreguntasJsonLocales(preguntas)
    }

    res.json({ ok: true, mensaje: 'Encuesta y preguntas guardadas correctamente en la base de datos.' })
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[encuestas.updateEncuesta] Error:', error)
    res.status(500).json({ error: 'Error al persistir la edición de la encuesta', details: error.message })
  } finally {
    client.release()
  }
}

export async function deleteEncuesta(req: Request, res: Response): Promise<void> {
  const { id } = req.params
  if (id === 'enc-001') {
    res.status(400).json({ error: 'No se puede eliminar la encuesta principal enc-001.' })
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM preguntas WHERE id_encuesta = $1', [id])
    await client.query('DELETE FROM encuestas WHERE id = $1', [id])
    await client.query('COMMIT')
    res.json({ ok: true, mensaje: `Proyecto ${id} eliminado correctamente.` })
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('[encuestas.deleteEncuesta] Error:', error)
    res.status(500).json({ error: 'Error al eliminar el proyecto', details: error.message })
  } finally {
    client.release()
  }
}
