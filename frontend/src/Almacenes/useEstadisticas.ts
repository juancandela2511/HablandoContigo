/**
 * ============================================================================
 * RE-EXPORTADOR UNIFICADO DE ESTADÍSTICAS (src/Almacenes/useEstadisticas.ts)
 * ============================================================================
 *
 * ¿QUÉ ES Y QUÉ HACE?
 * Punto de acceso unificado (fachada) que re-exporta el composable
 * `useDashboardStats` bajo el nombre `useEstadisticas` junto con todas las
 * interfaces TypeScript del dominio analítico (`EstadisticasCompletas`,
 * `DimensionRadial`, `MetricaENPS`, `CeldaMatrizCalor`, etc.).
 *
 * ¿CÓMO FUNCIONA?
 * - Re-exporta los tipos desde `@/shared/types/dashboard.types`.
 * - Asigna `export const useEstadisticas = useDashboardStats` para evitar
 *   duplicación de lógica y garantizar que un único estado singleton alimente
 *   toda la aplicación.
 *
 * DEPENDENCIAS:
 * - `@/shared/types/dashboard.types`
 * - `./useDashboardStats`
 *
 * CONEXIONES CON OTROS MÓDULOS:
 * - Importado por `DashboardView.vue`, `generadorReportes.ts` y los componentes
 *   de visualización estadística en `src/componentes/Dashboard/`.
 *
 * NOTAS PARA DESARROLLADORES:
 * - Si necesitas agregar una nueva métrica o propiedad computada al Dashboard,
 *   impleméntala en `useDashboardStats.ts` y declara su tipo en
 *   `src/shared/types/dashboard.types.ts`.
 */

export type {
  DimensionRadial,
  PuntoComparativa,
  PeriodoComparativa,
  CeldaMatrizCalor,
  MetricaENPS,
  AnalisisConclusiones,
  MetricasParticipacion,
  FalloArea,
  DesglosePuntajeItem,
  DesgloseAntiguedadItem,
  DesgloseDepartamentoItem,
  DesgloseRespuestaDetallada,
  PersonaProblemaDetectada,
  AnalisisPreguntasAbiertas,
  EstadisticasCompletas
} from '@/shared/types/dashboard.types'

import { useDashboardStats, DIMENSIONES_RADIALES_BASE, calcularDimensionesProporcionales } from './useDashboardStats'

export { DIMENSIONES_RADIALES_BASE, calcularDimensionesProporcionales }
export const useEstadisticas = useDashboardStats
export default useDashboardStats
