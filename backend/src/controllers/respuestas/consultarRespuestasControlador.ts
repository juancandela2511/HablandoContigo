/**
 * ============================================================================
 * CONTROLADOR DE CONSULTA DE RESPUESTAS Y MÉTRICAS (consultarRespuestasControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Atiende la lectura autenticada de todas las respuestas enviadas por los
 *    colaboradores (`GET /api/respuestas`) y el cálculo rápido de indicadores
 *    globales por encuesta (`GET /api/respuestas/metricas/:id_encuesta`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `getRespuestas`:
 *      1. Construye la consulta SQL sobre la tabla `respuestas` proyectando
 *         columnas en camelCase (`idRespuesta`, `idEncuesta`, `dispositivoUuid`,
 *         `puntajeGeneral`, `alertasDetectadas`, `respuestas`, etc.).
 *      2. Si se recibe `?idEncuesta=...`, filtra con `WHERE id_encuesta = $1`.
 *      3. Ordena por `created_at DESC` (usando el índice compuesto
 *         `idx_respuestas_encuesta_created`) y convierte `puntajeGeneral` y
 *         `duracionSegundos` a `Number`.
 *    - `getMetricasEncuesta`:
 *      1. Verifica que la encuesta `:id_encuesta` exista en `encuestas`.
 *      2. Calcula en tiempo real `COUNT(*)`, `AVG(puntaje_general)` y el total
 *         de envíos con alertas (`jsonb_array_length(alertas_detectadas) > 0`).
 *      3. Retorna totales, promedio y `porcentajeSatisfaccion` en escala 0-100%.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../respuestasController.ts` y montado en
 *      `src/routes/respuestasRoutes.ts`.
 *    - Salidas: Consulta las tablas `respuestas` y `encuestas` mediante
 *      `../../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - `GET /api/respuestas` está protegido por `verificarToken` en
 *      `respuestasRoutes.ts` porque incluye metadatos de auditoría del equipo.
 * ============================================================================
 */

import { Request, Response } from 'express'
import { pool } from '../../config/db.js'

/**
 * GET /api/respuestas
 * Lista todas las respuestas recibidas
 */
export async function getRespuestas(req: Request, res: Response): Promise<void> {
  try {
    const { idEncuesta } = req.query

    let query = `
      SELECT 
        id_respuesta AS "idRespuesta",
        id_encuesta AS "idEncuesta",
        titulo_encuesta AS "tituloEncuesta",
        dispositivo_uuid AS "dispositivoUuid",
        nombre_equipo_pc AS "nombreEquipoPc",
        cuenta_usuario_pc AS "cuentaUsuarioPc",
        ubicacion,
        fecha,
        hora,
        duracion_segundos AS "duracionSegundos",
        timestamp_iso AS "timestampIso",
        puntaje_general AS "puntajeGeneral",
        alertas_detectadas AS "alertasDetectadas",
        categorias_alerta AS "categoriasAlerta",
        respuestas,
        created_at AS "createdAt"
      FROM respuestas
    `
    const params: any[] = []

    if (idEncuesta) {
      query += ' WHERE id_encuesta = $1'
      params.push(idEncuesta)
    }

    query += ' ORDER BY created_at DESC'

    const result = await pool.query(query, params)
    const mapped = result.rows.map(row => ({
      ...row,
      puntajeGeneral: Number(row.puntajeGeneral || 0),
      duracionSegundos: Number(row.duracionSegundos || 0)
    }))
    res.json(mapped)
  } catch (error: any) {
    console.error('[respuestas.getRespuestas] Error:', error)
    res.json([])
  }
}

/**
 * GET /api/respuestas/metricas/:id_encuesta
 * Retorna las métricas globales calculadas (promedio, total recibidas, alertas detectadas)
 */
export async function getMetricasEncuesta(req: Request, res: Response): Promise<void> {
  try {
    const { id_encuesta } = req.params

    const metricasRes = await pool.query(`
      SELECT 
        id,
        titulo,
        total_respuestas AS "totalRespuestas",
        alertas_registradas AS "alertasRegistradas",
        puntaje_promedio AS "puntajePromedio",
        estado
      FROM encuestas
      WHERE id = $1
    `, [id_encuesta])

    if (metricasRes.rows.length === 0) {
      res.status(404).json({ error: `Encuesta '${id_encuesta}' no encontrada.` })
      return
    }

    const statsQuery = await pool.query(`
      SELECT 
        COUNT(*) AS "totalRegistros",
        COALESCE(ROUND(AVG(puntaje_general), 2), 0.0) AS "promedioExacto",
        COUNT(CASE WHEN jsonb_array_length(alertas_detectadas) > 0 THEN 1 END) AS "totalConAlerta"
      FROM respuestas
      WHERE id_encuesta = $1
    `, [id_encuesta])

    const data = metricasRes.rows[0]
    const stats = statsQuery.rows[0]

    res.json({
      ok: true,
      idEncuesta: id_encuesta,
      titulo: data.titulo,
      totalRespuestas: Number(stats.totalRegistros || data.totalRespuestas),
      alertasDetectadas: Number(stats.totalConAlerta || data.alertasRegistradas),
      puntajePromedio: Number(stats.promedioExacto || data.puntajePromedio),
      porcentajeSatisfaccion: Number(((stats.promedioExacto / 5.0) * 100).toFixed(1))
    })
  } catch (error: any) {
    console.error('[respuestas.getMetricasEncuesta] Error:', error)
    res.status(500).json({ error: 'Error al consultar métricas', details: error.message })
  }
}
