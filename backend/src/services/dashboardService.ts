/**
 * ============================================================================
 * SERVICIO CONSOLIDADOR DE MÉTRICAS DEL DASHBOARD (services/dashboardService.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Centraliza la extracción de respuestas reales desde PostgreSQL para un
 *    proyecto (`idEncuesta`) y departamento opcional, orquestando los motores
 *    de cálculo de Clima Laboral, eNPS, Retención/Antigüedad, Radar de 6 ejes,
 *    Alertas de Convivencia y el Top 3 de preguntas con mayor malestar.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Consulta la tabla `respuestas` filtrando por `id_encuesta = $1`
 *      y, si se especifica un `departamento` distinto de `'General'`/`'Todos'`,
 *      filtra con `LIKE` sobre `cuenta_usuario_pc`, `respuestas::text` y `ubicacion::text`.
 *    - Paso 2: Si hay `0` respuestas, devuelve `generarEstadoVacio(idEncuesta)`
 *      con todos los indicadores en `0` (sin inventar datos de relleno).
 *    - Paso 3: Invoca `procesarClimaYEnps(registros)` para obtener el puntaje
 *      promedio (1 a 5), el porcentaje de clima (0 a 100%) y el desglose eNPS.
 *    - Paso 4: Invoca `procesarRetencionYRadar(registros, porcentajeClimaLaboral)`
 *      para calcular antigüedad, los 6 ejes del radar y áreas con conflicto.
 *    - Paso 5: Agrupa las calificaciones reales por `idPregunta`, calcula su
 *      promedio, porcentaje de riesgo y porcentaje favorable, extrae hasta 3
 *      citas reales de comentarios con puntaje `<= 3.0` y selecciona las 3
 *      preguntas con menor promedio (`preguntasMayorMalestar`).
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `../config/db.js` (`pool`): Ejecución de consultas SQL en PostgreSQL.
 *    - `./dashboard/tiposMetricas.js`, `./dashboard/calculadorClimaEnps.js`,
 *      `./dashboard/calculadorRetencionRadar.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/controllers/dashboardController.ts`
 *      (`getDashboardStats` y `getDashboardRetencion`).
 *    - Salidas: Retorna una promesa con `MetricasConsolidadasDashboard`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Este servicio NUNCA devuelve preguntas ni citas hardcodeadas: si nadie
 *      ha respondido o dejado comentarios en preguntas bajas, `citasDestacadas`
 *      y `preguntasMayorMalestar` reflejan únicamente la evidencia real en BD.
 * ============================================================================
 */

import { pool } from '../config/db.js'
import type { MetricasConsolidadasDashboard } from './dashboard/tiposMetricas.js'
import { procesarClimaYEnps } from './dashboard/calculadorClimaEnps.js'
import { procesarRetencionYRadar } from './dashboard/calculadorRetencionRadar.js'

export type { MetricasConsolidadasDashboard }

export class DashboardService {
  /**
   * Genera el resumen consolidado de métricas para una encuesta
   */
  static async obtenerMetricasProyecto(
    idEncuesta: string = 'enc-001',
    departamento?: string
  ): Promise<MetricasConsolidadasDashboard> {
    let consultaSql = `
      SELECT 
        id_respuesta AS "idRespuesta",
        id_encuesta AS "idEncuesta",
        puntaje_general AS "puntajeGeneral",
        alertas_detectadas AS "alertasDetectadas",
        categorias_alerta AS "categoriasAlerta",
        respuestas,
        created_at AS "createdAt"
      FROM respuestas
      WHERE (id_encuesta = $1 OR ($1 = 'enc-001' AND (id_encuesta IS NULL OR id_encuesta = 'enc-001')))`

    const parametros: any[] = [idEncuesta]

    if (departamento && departamento !== 'General' && departamento !== 'Todos') {
      parametros.push(`%${departamento.toLowerCase()}%`)
      consultaSql += ` AND (
        LOWER(cuenta_usuario_pc) LIKE $${parametros.length} OR
        LOWER(respuestas::text) LIKE $${parametros.length} OR
        LOWER(ubicacion::text) LIKE $${parametros.length}
      )`
    }

    consultaSql += ' ORDER BY created_at DESC'

    const respuestaDb = await pool.query(consultaSql, parametros)
    const registros = respuestaDb.rows || []
    const total = registros.length

    if (total === 0) {
      return this.generarEstadoVacio(idEncuesta)
    }

    // 1. Cálculos de clima laboral y eNPS
    const { puntajePromedio, porcentajeClimaLaboral, enps } = procesarClimaYEnps(registros)

    // 2. Cálculos de retención, radar y alertas de convivencia
    const { antiguedadYRetencion, dimensionesRadar, personasProblemaResumen } =
      procesarRetencionYRadar(registros, porcentajeClimaLaboral)

    // 3. Cálculo dinámico de preguntas con mayor malestar organizacional (basado únicamente en respuestas reales)
    const estadisticasPreguntas: Record<string, {
      idPregunta: string
      pregunta: string
      categoria: string
      suma: number
      conteo: number
      riesgos: number
      favorables: number
      citas: string[]
    }> = {}

    registros.forEach(r => {
      const items = Array.isArray(r.respuestas)
        ? r.respuestas
        : (typeof r.respuestas === 'string' ? JSON.parse(r.respuestas || '[]') : [])

      if (Array.isArray(items)) {
        items.forEach((item: any) => {
          const idP = item.idPregunta || item.id || 'p-gen'
          const val = Number(item.valor)
          if (!isNaN(val) && val >= 1 && val <= 5) {
            if (!estadisticasPreguntas[idP]) {
              estadisticasPreguntas[idP] = {
                idPregunta: idP,
                pregunta: item.textoPregunta || item.texto || 'Pregunta de evaluación',
                categoria: item.categoria || 'Clima General',
                suma: 0,
                conteo: 0,
                riesgos: 0,
                favorables: 0,
                citas: []
              }
            }
            estadisticasPreguntas[idP].suma += val
            estadisticasPreguntas[idP].conteo++
            if (val <= 2.5 || item.esAlerta) estadisticasPreguntas[idP].riesgos++
            if (val >= 4.0) estadisticasPreguntas[idP].favorables++

            const comentarioLimpio = String(item.comentario || '').trim()
            if (comentarioLimpio.length > 5 && val <= 3.0 && estadisticasPreguntas[idP].citas.length < 3) {
              estadisticasPreguntas[idP].citas.push(comentarioLimpio)
            }
          }
        })
      }
    })

    const listaPreguntasCalculadas = Object.values(estadisticasPreguntas)
      .filter(p => p.conteo > 0)
      .map(p => {
        const prom = Number((p.suma / p.conteo).toFixed(1))
        return {
          idPregunta: p.idPregunta,
          pregunta: p.pregunta,
          categoria: p.categoria,
          promedio: prom,
          porcentajeRiesgo: Math.round((p.riesgos / p.conteo) * 100),
          porcentajeFavorable: Math.round((p.favorables / p.conteo) * 100),
          citasDestacadas: p.citas
        }
      })
      .sort((a, b) => a.promedio - b.promedio)

    const preguntasMayorMalestar = listaPreguntasCalculadas.slice(0, 3)

    return {
      idEncuesta,
      totalRespuestas: total,
      porcentajeClimaLaboral,
      puntajePromedio,
      enps,
      antiguedadYRetencion,
      dimensionesRadar,
      preguntasMayorMalestar,
      personasProblemaResumen
    }
  }

  private static generarEstadoVacio(idEncuesta: string): MetricasConsolidadasDashboard {
    return {
      idEncuesta,
      totalRespuestas: 0,
      porcentajeClimaLaboral: 0,
      puntajePromedio: 0,
      enps: { score: 0, promotores: 0, pasivos: 0, detractores: 0, clasificacion: 'Sin Respuestas' },
      antiguedadYRetencion: {
        indiceRetencion: 0,
        permanenciaMediaAnos: 0,
        distribucion: {
          menos6m: { count: 0, porcentaje: 0 },
          de6ma1a: { count: 0, porcentaje: 0 },
          de1aa3a: { count: 0, porcentaje: 0 },
          mas3a: { count: 0, porcentaje: 0 }
        }
      },
      dimensionesRadar: [],
      preguntasMayorMalestar: [],
      personasProblemaResumen: {
        totalCasosDetectados: 0,
        areasConConflicto: [],
        nivelRiesgoConvivencia: 'Bajo'
      }
    }
  }
}
