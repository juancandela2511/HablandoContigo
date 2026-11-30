/**
 * ============================================================================
 * CONTROLADOR DE CONSULTA DE ENCUESTAS Y ALERTAS (consultarEncuestasControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Atiende las consultas de lectura para obtener todas las encuestas con sus
 *    preguntas anidadas (`GET /api/encuestas`), una encuesta específica por su
 *    ID (`GET /api/encuestas/:id`) y el catálogo de tipos de alertas activas
 *    (`GET /api/alertas-config`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `getEncuestas`:
 *      1. Consulta todas las filas de la tabla `encuestas` priorizando `'enc-001'`
 *         en primer lugar.
 *      2. Consulta todas las filas de la tabla `preguntas` ordenadas por
 *         `secuencia ASC` en una sola consulta SQL (evitando el problema N+1).
 *      3. Agrupa las preguntas en memoria por `idEncuesta` aplicando
 *         `formatearFilaPregunta()` y ensambla cada encuesta con
 *         `formatearFilaEncuesta()`.
 *    - `getEncuestaById`: Busca una encuesta por `WHERE id = $1` (HTTP `404`
 *      si no existe), carga sus preguntas ordenadas y las devuelve formateadas.
 *    - `getAlertasConfig`: Devuelve los tipos de alerta activos en
 *      `alertas_config` ordenados por `nivel ASC`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../encuestasController.ts` y consumido en
 *      `src/routes/encuestasRoutes.ts` y `src/index.ts`.
 *    - Salidas: Consulta las tablas `encuestas`, `preguntas` y `alertas_config`
 *      vía `../../config/db.js` y utiliza `../../services/encuestasMapperService.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - `getEncuestas` resuelve todas las encuestas y preguntas en solo 2
 *      queries SQL en lugar de hacer 1 query por encuesta, garantizando baja
 *      latencia incluso con múltiples campañas archivadas.
 * ============================================================================
 */

import type { Request, Response } from 'express'
import { pool } from '../../config/db.js'
import {
  formatearFilaPregunta,
  formatearFilaEncuesta
} from '../../services/encuestasMapperService.js'

export async function getEncuestas(_req: Request, res: Response): Promise<void> {
  try {
    const result = await pool.query(`
      SELECT 
        e.id, e.titulo, e.descripcion, e.departamento,
        e.creado_por AS "creadoPor", e.fecha_creacion AS "fechaCreacion",
        e.estado, e.total_respuestas AS "totalRespuestas",
        e.alertas_registradas AS "alertasRegistradas",
        e.puntaje_promedio AS "puntajePromedio",
        COALESCE(e.metadata, '{}'::jsonb) AS metadata,
        e.created_at AS "createdAt"
      FROM encuestas e
      ORDER BY CASE WHEN e.id = 'enc-001' THEN 0 ELSE 1 END ASC, e.created_at ASC
    `)

    const preguntasRes = await pool.query(`
      SELECT 
        id, id_encuesta AS "idEncuesta", secuencia, bloque_id AS "bloqueId",
        categoria, texto, tipo, opciones, es_obligatoria AS "esObligatoria",
        COALESCE(metadata, '{}'::jsonb) AS metadata
      FROM preguntas
      ORDER BY secuencia ASC, created_at ASC
    `)

    const mapaPreguntas: Record<string, any[]> = {}
    preguntasRes.rows.forEach(p => {
      const encId = p.idEncuesta || 'enc-001'
      if (!mapaPreguntas[encId]) mapaPreguntas[encId] = []
      mapaPreguntas[encId].push(formatearFilaPregunta(p, encId))
    })

    const encuestasConPreguntas = result.rows.map(enc =>
      formatearFilaEncuesta(enc, mapaPreguntas[enc.id] || [])
    )

    res.json(encuestasConPreguntas)
  } catch (error: any) {
    console.error('[encuestas.getEncuestas] Error:', error)
    res.json([])
  }
}

export async function getEncuestaById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params
    const encuestaRes = await pool.query(`
      SELECT 
        id, titulo, descripcion, departamento,
        creado_por AS "creadoPor", fecha_creacion AS "fechaCreacion",
        estado, total_respuestas AS "totalRespuestas",
        alertas_registradas AS "alertasRegistradas",
        puntaje_promedio AS "puntajePromedio",
        COALESCE(metadata, '{}'::jsonb) AS metadata
      FROM encuestas
      WHERE id = $1
    `, [id])

    if (encuestaRes.rows.length === 0) {
      res.status(404).json({ error: `Encuesta con ID '${id}' no encontrada.` })
      return
    }

    const preguntasRes = await pool.query(`
      SELECT 
        id, id_encuesta AS "idEncuesta", secuencia, bloque_id AS "bloqueId",
        categoria, texto, tipo, opciones, es_obligatoria AS "esObligatoria",
        COALESCE(metadata, '{}'::jsonb) AS metadata
      FROM preguntas
      WHERE id_encuesta = $1
      ORDER BY secuencia ASC, created_at ASC
    `, [id])

    const preguntasFormateadas = preguntasRes.rows.map(p => formatearFilaPregunta(p, String(id)))
    res.json(formatearFilaEncuesta(encuestaRes.rows[0], preguntasFormateadas))
  } catch (error: any) {
    console.error('[encuestas.getEncuestaById] Error:', error)
    res.status(500).json({ error: 'Error al consultar la encuesta', details: error.message })
  }
}

export async function getAlertasConfig(_req: Request, res: Response): Promise<void> {
  try {
    const result = await pool.query(`
      SELECT id, nombre, nivel, severidad, icono, color_hex AS "colorHex", activa
      FROM alertas_config
      WHERE activa = TRUE
      ORDER BY nivel ASC
    `)
    res.json(result.rows)
  } catch (error: any) {
    console.error('[encuestas.getAlertasConfig] Error:', error)
    res.json([])
  }
}
