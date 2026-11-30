/**
 * ============================================================================
 * CONTRATOS Y TIPOS DE MÉTRICAS DEL DASHBOARD (services/dashboard/tiposMetricas.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define la interfaz TypeScript `MetricasConsolidadasDashboard` que
 *    estandariza la estructura exacta del payload JSON devuelto por el endpoint
 *    `GET /api/dashboard/stats`.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Especifica los tipos para:
 *      • Indicadores globales (`idEncuesta`, `totalRespuestas`, `porcentajeClimaLaboral`, `puntajePromedio`).
 *      • Lealtad organizacional `enps` (`score`, `promotores`, `pasivos`, `detractores`, `clasificacion`).
 *      • `antiguedadYRetencion` (`indiceRetencion`, `permanenciaMediaAnos` y `distribucion` en 4 tramos).
 *      • `dimensionesRadar` (arreglo de ejes con `valor`, `meta`, `estado`, `color`, `totalRespuestas`).
 *      • `preguntasMayorMalestar` (Top 3 brechas con `citasDestacadas`).
 *      • `personasProblemaResumen` (casos de conflicto por área y nivel de riesgo).
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - TypeScript puro (sin dependencias en tiempo de ejecución).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: No requiere entradas externas.
 *    - Salidas: Importado por `backend/src/services/dashboardService.ts` y
 *      espejado en el Frontend por `frontend/src/services/dashboardApi.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Si agregas una nueva propiedad a `MetricasConsolidadasDashboard`, recuerda
 *      incluir su valor por defecto en `DashboardService.generarEstadoVacio()`.
 * ============================================================================
 */

export interface MetricasConsolidadasDashboard {
  idEncuesta: string
  totalRespuestas: number
  porcentajeClimaLaboral: number
  puntajePromedio: number
  enps: {
    score: number
    promotores: number
    pasivos: number
    detractores: number
    clasificacion: string
  }
  antiguedadYRetencion: {
    indiceRetencion: number
    permanenciaMediaAnos: number
    distribucion: {
      menos6m: { count: number; porcentaje: number }
      de6ma1a: { count: number; porcentaje: number }
      de1aa3a: { count: number; porcentaje: number }
      mas3a: { count: number; porcentaje: number }
    }
  }
  dimensionesRadar: Array<{
    eje: string
    valor: number
    meta: number
    estado: string
    color: string
    totalRespuestas: number
  }>
  preguntasMayorMalestar: Array<{
    idPregunta: string
    pregunta: string
    categoria: string
    promedio: number
    porcentajeRiesgo: number
    porcentajeFavorable: number
    citasDestacadas: string[]
  }>
  personasProblemaResumen: {
    totalCasosDetectados: number
    areasConConflicto: Array<{ area: string; cantidadQuejas: number }>
    nivelRiesgoConvivencia: 'Bajo' | 'Moderado' | 'Alto' | 'Crítico'
  }
}
