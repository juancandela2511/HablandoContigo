/**
 * ============================================================================
 * CONTROLADOR DEL DASHBOARD EJECUTIVO (controllers/dashboardController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Atiende las peticiones REST de `/api/dashboard/*` para entregar las
 *    métricas consolidadas del proyecto, el análisis de retención/antigüedad
 *    y gestionar la persistencia en PostgreSQL de las metas del Radar
 *    Organizacional y los Gráficos Anclados por campaña (`idEncuesta`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `resolverIdEncuesta(req)`: Determina el ID del proyecto desde
 *      `req.query.idEncuesta`, `req.body.idEncuesta` o usa `'enc-001'`.
 *    - `getDashboardStats`: Llama a `DashboardService.obtenerMetricasProyecto(idEncuesta, departamento)`
 *      y devuelve el objeto `MetricasConsolidadasDashboard`.
 *    - `getDashboardRetencion`: Devuelve la sección `antiguedadYRetencion`.
 *    - `getDashboardRadar` / `saveDashboardRadar` / `restaurarDashboardRadar`:
 *      Lee, guarda (`jsonb_set`) o elimina (`metadata - 'radarConfig'`) la
 *      configuración del radar dentro de la columna `metadata` JSONB de la
 *      tabla `encuestas`.
 *    - `getGraficosAnclados` / `saveGraficoAnclado` / `deleteGraficoAnclado`:
 *      Lee, inserta/actualiza o filtra el arreglo `metadata->'graficosAnclados'`
 *      dentro de la fila de la encuesta correspondiente en `encuestas`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/routes/dashboardRoutes.ts`.
 *    - Salidas: Consume `DashboardService` (`../services/dashboardService.js`)
 *      y ejecuta consultas JSONB sobre la tabla `encuestas` vía `../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Tanto `radarConfig` como `graficosAnclados` se guardan por encuesta
 *      (`WHERE id = $2`), permitiendo que cada proyecto o campaña tenga sus
 *      propios gráficos anclados y metas de radar independientes.
 * ============================================================================
 */

import type { Request, Response } from 'express'
import { DashboardService } from '../services/dashboardService.js'
import { pool } from '../config/db.js'

function resolverIdEncuesta(req: Request): string {
  return String((req.query.idEncuesta as string) || req.body?.idEncuesta || 'enc-001')
}

/**
 * GET /api/dashboard/stats
 * Retorna las métricas consolidadas del proyecto (Clima, eNPS, Antigüedad, Radar, etc.)
 */
export async function getDashboardStats(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const departamento = req.query.departamento ? String(req.query.departamento) : undefined

    const metricas = await DashboardService.obtenerMetricasProyecto(idEncuesta, departamento)
    res.json(metricas)
  } catch (error: any) {
    console.error('[dashboardController.getDashboardStats] Error:', error)
    res.json({ totalRespuestas: 0, saludPromedio: 0, alertasActivas: 0 })
  }
}

/**
 * GET /api/dashboard/retencion
 * Retorna exclusivamente el análisis de permanencia y retención ponderada
 */
export async function getDashboardRetencion(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const metricas = await DashboardService.obtenerMetricasProyecto(idEncuesta)
    res.json(metricas.antiguedadYRetencion)
  } catch (error: any) {
    console.error('[dashboardController.getDashboardRetencion] Error:', error)
    res.status(500).json({ error: 'Error al consultar retención' })
  }
}

/**
 * GET /api/dashboard/radar
 * Retorna la configuración de metas y dimensiones del radar para la encuesta indicada
 */
export async function getDashboardRadar(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const resDb = await pool.query(
      "SELECT COALESCE(metadata->'radarConfig', '{}'::jsonb) as radar FROM encuestas WHERE id = $1",
      [idEncuesta]
    )
    const radar = resDb.rows[0]?.radar || {}
    res.json({
      metaGlobal: radar.metaGlobal || 85,
      dimensiones: radar.dimensiones || []
    })
  } catch (error: any) {
    res.json({ metaGlobal: 85, dimensiones: [] })
  }
}

/**
 * POST /api/dashboard/radar
 * Guarda la configuración de metas y dimensiones del radar para la encuesta indicada
 */
export async function saveDashboardRadar(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const { metaGlobal, dimensiones } = req.body
    await pool.query(
      "UPDATE encuestas SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{radarConfig}', $1::jsonb, true) WHERE id = $2",
      [JSON.stringify({ metaGlobal: metaGlobal || 85, dimensiones: dimensiones || [] }), idEncuesta]
    )
    res.json({ ok: true, mensaje: 'Configuración del radar guardada.' })
  } catch (error: any) {
    console.error('[dashboardController.saveDashboardRadar] Error:', error)
    res.status(500).json({ error: 'Error al guardar configuración del radar' })
  }
}

/**
 * POST /api/dashboard/radar/restaurar
 */
export async function restaurarDashboardRadar(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    await pool.query(
      "UPDATE encuestas SET metadata = metadata - 'radarConfig' WHERE id = $1",
      [idEncuesta]
    )
    res.json({ ok: true, mensaje: 'Configuración del radar restaurada.' })
  } catch (error: any) {
    res.json({ ok: true })
  }
}

/**
 * GET /api/dashboard/graficos-anclados
 */
export async function getGraficosAnclados(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const resDb = await pool.query(
      "SELECT COALESCE(metadata->'graficosAnclados', '[]'::jsonb) as graficos FROM encuestas WHERE id = $1",
      [idEncuesta]
    )
    const graficos = resDb.rows[0]?.graficos || []
    res.json(Array.isArray(graficos) ? graficos : [])
  } catch (error: any) {
    res.json([])
  }
}

/**
 * POST /api/dashboard/graficos-anclados
 */
export async function saveGraficoAnclado(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const nuevo = req.body
    const resDb = await pool.query(
      "SELECT COALESCE(metadata->'graficosAnclados', '[]'::jsonb) as graficos FROM encuestas WHERE id = $1",
      [idEncuesta]
    )
    let lista = resDb.rows[0]?.graficos || []
    if (!Array.isArray(lista)) lista = []

    const idx = lista.findIndex((g: any) => g.id === nuevo.id || (g.idPregunta && g.idPregunta === nuevo.idPregunta && g.tipoGrafico === nuevo.tipoGrafico))
    if (idx !== -1) {
      lista[idx] = nuevo
    } else {
      lista.push(nuevo)
    }

    await pool.query(
      "UPDATE encuestas SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{graficosAnclados}', $1::jsonb, true) WHERE id = $2",
      [JSON.stringify(lista), idEncuesta]
    )
    res.json({ ok: true, mensaje: 'Gráfico anclado guardado.' })
  } catch (error: any) {
    res.status(500).json({ error: 'Error al guardar gráfico anclado' })
  }
}

/**
 * DELETE /api/dashboard/graficos-anclados/:id
 */
export async function deleteGraficoAnclado(req: Request, res: Response): Promise<void> {
  try {
    const idEncuesta = resolverIdEncuesta(req)
    const { id } = req.params
    const resDb = await pool.query(
      "SELECT COALESCE(metadata->'graficosAnclados', '[]'::jsonb) as graficos FROM encuestas WHERE id = $1",
      [idEncuesta]
    )
    let lista = resDb.rows[0]?.graficos || []
    if (Array.isArray(lista)) {
      lista = lista.filter((g: any) => g.id !== id)
      await pool.query(
        "UPDATE encuestas SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{graficosAnclados}', $1::jsonb, true) WHERE id = $2",
        [JSON.stringify(lista), idEncuesta]
      )
    }
    res.json({ ok: true, mensaje: 'Gráfico desanclado.' })
  } catch (error: any) {
    res.json({ ok: true })
  }
}
