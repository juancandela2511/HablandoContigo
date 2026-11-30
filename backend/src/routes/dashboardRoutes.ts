/**
 * ============================================================================
 * ENRUTADOR DEL DASHBOARD EJECUTIVO (backend/src/routes/dashboardRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Expone los endpoints REST bajo `/api/dashboard` para consultar métricas
 *    consolidadas de clima laboral, eNPS, retención por antigüedad, ejes del
 *    radar organizacional y gráficos anclados por proyecto (`idEncuesta`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Consultas de lectura (`GET`):
 *      • `GET /api/dashboard/stats` -> `getDashboardStats`: Resumen integral.
 *      • `GET /api/dashboard/retencion` -> `getDashboardRetencion`: Permanencia.
 *      • `GET /api/dashboard/radar` -> `getDashboardRadar`: Metas y ejes radar.
 *      • `GET /api/dashboard/graficos-anclados` -> `getGraficosAnclados`.
 *    - Operaciones de escritura (`POST` / `DELETE`), protegidas con
 *      `verificarToken` y `exigirRol(['Super Administrador', 'Administrador', 'Analista RRHH'])`:
 *      • `POST /api/dashboard/radar` -> `saveDashboardRadar`.
 *      • `POST /api/dashboard/radar/restaurar` -> `restaurarDashboardRadar`.
 *      • `POST /api/dashboard/graficos-anclados` -> `saveGraficoAnclado`.
 *      • `DELETE /api/dashboard/graficos-anclados/:id` -> `deleteGraficoAnclado`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/dashboard`;
 *      consumido por `frontend/src/services/dashboardApi.ts` y
 *      `frontend/src/Almacenes/useAnclajeGraficos.ts`.
 *    - Salidas: Invoca a `../controllers/dashboardController.js` y middlewares
 *      de `../middlewares/authMiddleware.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Todos los endpoints aceptan `?idEncuesta=enc-XXX` por query string o en
 *      el body JSON (por defecto operan sobre `'enc-001'`).
 * ============================================================================
 */

import { Router } from 'express'
import {
  getDashboardStats,
  getDashboardRetencion,
  getDashboardRadar,
  saveDashboardRadar,
  restaurarDashboardRadar,
  getGraficosAnclados,
  saveGraficoAnclado,
  deleteGraficoAnclado
} from '../controllers/dashboardController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

const rolesEdicionDashboard = ['Super Administrador', 'Administrador', 'Analista RRHH']

// GET /api/dashboard/stats?idEncuesta=enc-001&departamento=Operaciones
router.get('/stats', getDashboardStats)

// GET /api/dashboard/retencion?idEncuesta=enc-001
router.get('/retencion', getDashboardRetencion)

// Radar
router.get('/radar', getDashboardRadar)
router.post('/radar', verificarToken, exigirRol(rolesEdicionDashboard), saveDashboardRadar)
router.post('/radar/restaurar', verificarToken, exigirRol(rolesEdicionDashboard), restaurarDashboardRadar)

// Gráficos Anclados
router.get('/graficos-anclados', getGraficosAnclados)
router.post('/graficos-anclados', verificarToken, exigirRol(rolesEdicionDashboard), saveGraficoAnclado)
router.delete('/graficos-anclados/:id', verificarToken, exigirRol(rolesEdicionDashboard), deleteGraficoAnclado)

export default router
