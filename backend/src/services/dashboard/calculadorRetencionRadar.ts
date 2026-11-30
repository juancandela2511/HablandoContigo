/**
 * ============================================================================
 * CALCULADOR DE RETENCIÓN, RADAR Y CONVIVENCIA (calculadorRetencionRadar.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Analiza el detalle JSONB de las respuestas de los colaboradores para
 *    calcular tres dimensiones analíticas del Dashboard:
 *    1) Distribución real de antigüedad e índice de retención.
 *    2) Los 6 ejes del Radar Organizacional comparados contra su meta.
 *    3) Resumen de alertas de convivencia/acoso agrupadas por departamento.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Antigüedad y Retención:
 *      1. Busca en cada envío la respuesta a la pregunta de antigüedad/permanencia.
 *      2. Clasifica la respuesta en 4 cohortes (`menos6m`, `de6ma1a`, `de1aa3a`, `mas3a`).
 *      3. Calcula `indiceRetencion` (ponderando cohortes de mayor permanencia) y
 *         `permanenciaMediaAnos` usando únicamente los registros con antigüedad real.
 *    - Dimensiones del Radar:
 *      1. Agrupa todas las respuestas numéricas (1 a 5) por `categoria`.
 *      2. Evalúa los 6 ejes corporativos (`Liderazgo`, `Carga Laboral`,
 *         `Bienestar`, `Compañerismo`, `Condiciones`, `Comunicación`), convierte
 *         su promedio a porcentaje (0-100%) y etiqueta su estado (`'Óptimo'`,
 *         `'Moderado'` o `'Atención'`) frente a la meta del eje.
 *    - Conflictos de Convivencia:
 *      1. Identifica envíos cuyas `alertasDetectadas` contengan términos de
 *         conflicto/acoso/hostilidad y extrae el área/departamento reportado.
 *      2. Ordena las áreas de mayor a menor número de quejas y asigna el nivel
 *         de riesgo (`'Bajo'`, `'Moderado'` o `'Alto'`).
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - TypeScript nativo (cero dependencias externas).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `DashboardService.obtenerMetricasProyecto` en
 *      `backend/src/services/dashboardService.ts`.
 *    - Salidas: Retorna `ResultadoRetencionYRadar`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Si ningún colaborador ha respondido la pregunta de antigüedad,
 *      `totalConAntiguedad` es `0` y todos los contadores se mantienen en `0`
 *      (nunca se fabrican porcentajes sintéticos).
 * ============================================================================
 */

export interface ResultadoRetencionYRadar {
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
  personasProblemaResumen: {
    totalCasosDetectados: number
    areasConConflicto: Array<{ area: string; cantidadQuejas: number }>
    nivelRiesgoConvivencia: 'Bajo' | 'Moderado' | 'Alto' | 'Crítico'
  }
}

export function procesarRetencionYRadar(registros: any[], porcentajeClima: number): ResultadoRetencionYRadar {
  const total = registros.length
  let yMenos6m = 0
  let y6m1a = 0
  let y1a3a = 0
  let yMas3a = 0

  registros.forEach((r) => {
    let antiguedadEncontrada: string | null = null
    const respuestasArr = typeof r.respuestas === 'string' ? JSON.parse(r.respuestas) : (r.respuestas || [])

    if (Array.isArray(respuestasArr)) {
      const itemAntiguedad = respuestasArr.find((item: any) =>
        /antigüedad|tiempo|permanencia/i.test(item.textoPregunta || item.categoria || item.idPregunta || '')
      )
      if (itemAntiguedad && itemAntiguedad.respuesta) {
        antiguedadEncontrada = String(itemAntiguedad.respuesta).toLowerCase()
      }
    }

    if (antiguedadEncontrada) {
      if (/6 meses a 1|6 a 12/i.test(antiguedadEncontrada)) y6m1a++
      else if (/1 a 3|2 a/i.test(antiguedadEncontrada)) y1a3a++
      else if (/m[aá]s de 3|3 a 5|5 a/i.test(antiguedadEncontrada)) yMas3a++
      else if (/menos|3 a 6|mes/i.test(antiguedadEncontrada)) yMenos6m++
    }
  })

  const totalConAntiguedad = yMenos6m + y6m1a + y1a3a + yMas3a
  const scorePonderado = totalConAntiguedad > 0
    ? ((yMenos6m * 10) + (y6m1a * 20) + (y1a3a * 30) + (yMas3a * 40)) / totalConAntiguedad
    : 0
  const indiceRetencion = Math.min(100, Math.max(0, Math.round((scorePonderado / 40) * 100)))
  const permanenciaMediaAnos = totalConAntiguedad > 0
    ? Number((((yMenos6m * 0.3) + (y6m1a * 0.8) + (y1a3a * 2.0) + (yMas3a * 4.5)) / totalConAntiguedad).toFixed(1))
    : 0

  // 1. Agrupar categorías reales de las respuestas de colaboradores
  const categoriasMap: Record<string, { suma: number; count: number }> = {}
  registros.forEach(r => {
    const respuestasArr = typeof r.respuestas === 'string' ? JSON.parse(r.respuestas) : (r.respuestas || [])
    if (Array.isArray(respuestasArr)) {
      respuestasArr.forEach((item: any) => {
        const cat = (item.categoria || 'General').trim()
        const val = Number(item.valor)
        if (!isNaN(val) && val >= 1 && val <= 5) {
          if (!categoriasMap[cat]) categoriasMap[cat] = { suma: 0, count: 0 }
          categoriasMap[cat].suma += val
          categoriasMap[cat].count++
        }
      })
    }
  })

  // Ejes base del radar con cálculo real basado en respuestas
  const ejesConfig = [
    { eje: 'Liderazgo y Confianza', cat: 'Liderazgo', meta: 85, color: '#0284c7' },
    { eje: 'Carga Laboral y Estrés', cat: 'Carga Laboral', meta: 80, color: '#10b981' },
    { eje: 'Bienestar y Reconocimiento', cat: 'Bienestar', meta: 85, color: '#6366f1' },
    { eje: 'Trabajo en Equipo y Apoyo', cat: 'Compañerismo', meta: 90, color: '#8b5cf6' },
    { eje: 'Clima y Ambiente Físico', cat: 'Condiciones', meta: 85, color: '#0ea5e9' },
    { eje: 'Comunicación Organizacional', cat: 'Comunicación', meta: 85, color: '#f59e0b' }
  ]

  const dimensionesRadar = ejesConfig.map(cfg => {
    const matchCat = Object.keys(categoriasMap).find(k => k.toLowerCase().includes(cfg.cat.toLowerCase()))
    let valorCalculado = porcentajeClima
    if (matchCat && categoriasMap[matchCat].count > 0) {
      const avg = categoriasMap[matchCat].suma / categoriasMap[matchCat].count
      valorCalculado = Math.min(100, Math.max(0, Math.round((avg / 5.0) * 100)))
    }
    const estado = valorCalculado >= cfg.meta ? 'Óptimo' : valorCalculado >= cfg.meta - 15 ? 'Moderado' : 'Atención'
    return {
      eje: cfg.eje,
      valor: valorCalculado,
      meta: cfg.meta,
      estado,
      color: cfg.color,
      totalRespuestas: matchCat ? categoriasMap[matchCat].count : total
    }
  })

  let totalQuejasConflictos = 0
  const conteoAreasConflicto: Record<string, number> = {}

  registros.forEach(r => {
    const alertas = Array.isArray(r.alertasDetectadas) ? r.alertasDetectadas : []
    const tieneConflicto = alertas.some((a: string) => /acoso|maltrato|grito|conflicto|hostil|molestia/i.test(a))
    if (tieneConflicto) {
      totalQuejasConflictos++
      const respuestasArr = typeof r.respuestas === 'string' ? JSON.parse(r.respuestas) : (r.respuestas || [])
      let areaResp = 'General'
      if (Array.isArray(respuestasArr)) {
        const itemArea = respuestasArr.find((item: any) =>
          /departamento|área|area/i.test(item.textoPregunta || item.idPregunta || '')
        )
        if (itemArea && itemArea.respuesta) {
          areaResp = String(itemArea.respuesta).trim()
        }
      }
      conteoAreasConflicto[areaResp] = (conteoAreasConflicto[areaResp] || 0) + 1
    }
  })

  const areasConConflicto = Object.entries(conteoAreasConflicto)
    .map(([area, cantidadQuejas]) => ({ area, cantidadQuejas }))
    .sort((a, b) => b.cantidadQuejas - a.cantidadQuejas)

  return {
    antiguedadYRetencion: {
      indiceRetencion,
      permanenciaMediaAnos,
      distribucion: {
        menos6m: { count: yMenos6m, porcentaje: totalConAntiguedad > 0 ? Math.round((yMenos6m / totalConAntiguedad) * 100) : 0 },
        de6ma1a: { count: y6m1a, porcentaje: totalConAntiguedad > 0 ? Math.round((y6m1a / totalConAntiguedad) * 100) : 0 },
        de1aa3a: { count: y1a3a, porcentaje: totalConAntiguedad > 0 ? Math.round((y1a3a / totalConAntiguedad) * 100) : 0 },
        mas3a: { count: yMas3a, porcentaje: totalConAntiguedad > 0 ? Math.round((yMas3a / totalConAntiguedad) * 100) : 0 }
      }
    },
    dimensionesRadar,
    personasProblemaResumen: {
      totalCasosDetectados: totalQuejasConflictos,
      areasConConflicto,
      nivelRiesgoConvivencia: totalQuejasConflictos > 3 ? 'Alto' : (totalQuejasConflictos > 0 ? 'Moderado' : 'Bajo')
    }
  }
}
