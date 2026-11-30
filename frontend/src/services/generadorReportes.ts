/**
 * ============================================================================
 * GENERADOR DE REPORTES Y PRESENTACIONES EJECUTIVAS (src/services/generadorReportes.ts)
 * ============================================================================
 *
 * ¿QUÉ ES Y QUÉ HACE?
 * Orquesta la generación y exportación de presentaciones ejecutivas en formato
 * PDF (diseño apaisado estilo diapositivas corporativas con gráficos vectoriales
 * SVG) y libros estadísticos en Excel sincronizados en tiempo real con el
 * Dashboard y el Editor de Preguntas.
 *
 * ¿CÓMO FUNCIONA?
 * - `exportarPDFEjecutivo()` recopila las preguntas vigentes de la encuesta,
 *   adapta las respuestas reales con `adaptarRespuestasAGrafico()`, calcula la
 *   fórmula ponderada de antigüedad/retención, integra el informe detallado de
 *   Ollama IA (`construirSlidesAnalisisDetalladoIA`) y abre una ventana de
 *   impresión con hojas de estilo dedicadas (`ESTILOS_PRESENTACION_PDF`).
 * - Re-exporta `exportarExcelEstadistico` y `escaparHtml` para uso directo en
 *   las vistas del Dashboard.
 *
 * DEPENDENCIAS:
 * - Tipos de `@/Almacenes/useEstadisticas`, `@/Almacenes/useEncuestas` y `@/asistenteOllama/tiposAsistente`.
 * - Submódulos en `@/services/reportesPdf/*` y `@/services/adaptadorRespuestasGraficos`.
 *
 * CONEXIONES CON OTROS MÓDULOS:
 * - Invocado desde `DashboardView.vue` y los modales de exportación de informes
 *   ejecutivos con firma digital y logotipo personalizado.
 *
 * NOTAS PARA DESARROLLADORES:
 * - Cualquier dato interpolado en el HTML imprimible debe sanitizarse mediante
 *   `escaparHtml()` para prevenir inyecciones de marcado en los reportes.
 */

import type { EstadisticasCompletas } from '@/Almacenes/useEstadisticas'
import type { Encuesta, RegistroRespuesta } from '@/Almacenes/useEncuestas'
import type { InformeDetalladoPdfIA } from '@/asistenteOllama/tiposAsistente'
import { construirSlidesAnalisisDetalladoIA } from '@/services/reportesPdf/generadorSlidesConclusionesIA'
import { adaptarRespuestasAGrafico } from '@/services/adaptadorRespuestasGraficos'
import { sintetizarComentariosLocalmente } from '@/ia'
import { extraerComentarioLibreValido } from '@/ia/menciones/filtroComentariosReales'
import { ESTILOS_PRESENTACION_PDF } from '@/services/reportesPdf/estilosPresentacionPdf'
import {
  escaparHtml,
  generarBloqueFirma,
  obtenerPreguntasActualesSincronizadas,
  generarGraficoOpcionesRealesHtml
} from '@/services/reportesPdf/generadorGraficosSvgPdf'
import { exportarExcelEstadistico } from '@/services/reportesPdf/generadorExcel'

export interface ParametrosReporte {
  estadisticas: EstadisticasCompletas
  encuestas?: Encuesta[]
  respuestas?: RegistroRespuesta[]
  departamentoSeleccionado?: string
  encuestaSeleccionada?: string
  nombrePresentador?: string
  cargoPresentador?: string
  nombreEmpresa?: string
  fechaPersonalizada?: string
  logoPersonalizadoUrl?: string
  firmaDataUrl?: string
  fechaFirma?: string
  informeDetalladoIA?: InformeDetalladoPdfIA
}

export { exportarExcelEstadistico, escaparHtml }

export function exportarPDFEjecutivo(params: ParametrosReporte): void {
  const { estadisticas, encuestas = [], respuestas = [] } = params
  const fechaHoy = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
    .replace(/^\w/, c => c.toUpperCase())
  const fecha = escaparHtml(params.fechaPersonalizada || fechaHoy)
  const empresa = escaparHtml(params.nombreEmpresa || 'Sin empresa especificada')
  const presentador = escaparHtml(params.nombrePresentador || 'Sin presentador especificado')
  const cargoLimpio = (!params.cargoPresentador || /super\s*admin/i.test(params.cargoPresentador))
    ? 'RRHH'
    : params.cargoPresentador
  const cargo = escaparHtml(cargoLimpio)
  const logoUrl = escaparHtml(params.logoPersonalizadoUrl || '')

  const preguntasActuales = obtenerPreguntasActualesSincronizadas(encuestas, estadisticas)

  const slidesPreguntasHtml = preguntasActuales.map((p, idx) => {
    const adaptacion = adaptarRespuestasAGrafico(p.id, p.texto, respuestas, preguntasActuales)
    const opcionMayor = [...adaptacion.segmentos].sort((a, b) => b.valor - a.valor)[0]

    // Extraer comentarios libres escritos específicamente en esta pregunta para resumirlos en el PDF
    const comentariosDePregunta: string[] = []
    respuestas.forEach(reg => {
      ;(reg.respuestas || []).forEach(item => {
        const matchId = item.idPregunta === p.id
        const matchTxt = item.textoPregunta && p.texto && item.textoPregunta.trim().toLowerCase() === p.texto.trim().toLowerCase()
        if (matchId || matchTxt) {
          const com = extraerComentarioLibreValido(item)
          if (com && com.length >= 3 && !comentariosDePregunta.includes(com)) {
            comentariosDePregunta.push(com)
          }
        }
      })
    })

    const sintesisPreg = comentariosDePregunta.length > 0
      ? sintetizarComentariosLocalmente(p.texto, comentariosDePregunta)
      : null

    const textoResumenComentariosPregunta = sintesisPreg && sintesisPreg.totalComentarios > 0
      ? `<br/><span style="color: #0369a1;"><b>Síntesis IA de Comentarios (${sintesisPreg.totalComentarios}):</b> ${escaparHtml(sintesisPreg.resumen)}</span>`
      : ''

    const textoAnalisis = adaptacion.totalMuestras > 0 && opcionMayor
      ? `De un total de <b>${adaptacion.totalMuestras} respuesta(s)</b> registradas en el Dashboard para esta pregunta, la opción con mayor elección es <b>"${escaparHtml(opcionMayor.etiqueta)}"</b> con <b>${opcionMayor.valor} voto(s) (${opcionMayor.porcentaje}%)</b>.${textoResumenComentariosPregunta}`
      : `Pregunta activa en el cuestionario actual con ${adaptacion.segmentos.length} opciones configuradas. Pendiente de recibir respuestas.`

    return `
      <div class="diapositiva-slide fondo-blanco">
        <div class="slide-header-pregunta">
          <div class="badge-dim">${escaparHtml(p.categoria || 'Diagnóstico de Clima')} · ${p.tipo === 'texto' ? 'Pregunta Abierta (Agrupación Dinámica IA)' : 'Opciones de la Pregunta'}</div>
          <h3 class="slide-titulo-pregunta">${idx + 1}. ${escaparHtml(p.texto)}</h3>
        </div>
        <div class="slide-cuerpo-pai">
          ${generarGraficoOpcionesRealesHtml(adaptacion.segmentos, adaptacion.totalMuestras)}
        </div>
        <div class="slide-footer-pregunta">
          <p class="slide-analisis-texto">${textoAnalisis}</p>
          <div class="slide-logo-caja">
            <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
          </div>
        </div>
      </div>
    `
  }).join('')

  const slideConclusionHtml = params.informeDetalladoIA
    ? construirSlidesAnalisisDetalladoIA({
        informeIA: params.informeDetalladoIA,
        empresa: params.nombreEmpresa || 'Sin empresa especificada',
        presentador: params.nombrePresentador || 'Sin presentador especificado',
        cargo: cargoLimpio,
        fecha: params.fechaPersonalizada || fechaHoy,
        logoUrl: params.logoPersonalizadoUrl || '',
        indiceSalud: estadisticas.analisisConclusionesIA.indiceGeneralSalud,
        enps: estadisticas.enps.score
      })
    : `
    <div class="diapositiva-slide fondo-blanco">
      <div class="slide-header-pregunta" style="margin-bottom: 24px;">
        <h2 class="slide-titulo-grande">Conclusión</h2>
        <div class="linea-decorativa" style="margin: 6px 0 0 0;"></div>
      </div>
      <div class="cuerpo-conclusion">
        <div class="conclusion-texto-caja">
          <p class="conclusion-parrafo">${escaparHtml(estadisticas.analisisConclusionesIA.diagnosticoEjecutivo)}</p>
          <div class="firma-evaluador">
            <div class="firma-linea"></div>
            <strong>${presentador}</strong>
            <span>${cargo}</span>
            <span style="color: #0284c7; font-weight: 600;">${empresa}</span>
          </div>
        </div>
      </div>
      <div class="slide-footer-pregunta" style="margin-top: 20px;">
        <div style="font-size: 11px; color: #64748b; font-weight: 600;">${fecha} · Informe Sincronizado con el Dashboard</div>
        <div class="slide-logo-caja">
          <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
        </div>
      </div>
    </div>
  `

  const contenidoHtml = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="utf-8">
      <title>Resultados Clima Laboral - ${empresa}</title>
      <style>${ESTILOS_PRESENTACION_PDF}</style>
    </head>
    <body>
      <button class="boton-imprimir-flotante" onclick="window.print()">🖨️ Imprimir / Guardar Presentación en PDF</button>
      <div class="diapositiva-slide portada-bg">
        <div>
          <div class="portada-empresa">${empresa}</div>
          <h1 class="portada-titulo-grande">RESULTADOS<br />CLIMA<br />LABORAL</h1>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: flex-end;">
          <div class="portada-datos">
            <div class="portada-fecha">${fecha}</div>
            <div class="portada-presentador">${presentador}</div>
            <div class="portada-cargo">${cargo}</div>
          </div>
          <div class="portada-logo-caja">
            <img src="${logoUrl}" alt="Logo" class="portada-logo-img" onerror="this.style.display='none'" />
          </div>
        </div>
      </div>

      <div class="diapositiva-slide fondo-blanco">
        <div class="slide-header-pregunta" style="margin-bottom: 20px;">
          <h2 class="slide-titulo-grande">Resumen General del Dashboard</h2>
          <div class="linea-decorativa" style="margin: 6px 0 0 0;"></div>
        </div>
        <div style="flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 16px; line-height: 1.65; font-size: 13px; color: #334155;">
          <p style="margin: 0;">Este informe imprime directamente las preguntas actualizadas, las opciones configuradas en cada pregunta y los resultados en vivo del Dashboard de <b>${empresa}</b>.</p>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 10px 0;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center;">
              <div style="font-size: 24px; font-weight: 900; color: #0284c7;">${Number(estadisticas.participacion.totalRespondieron) || 0}</div>
              <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Colaboradores Evaluados</div>
            </div>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center;">
              <div style="font-size: 24px; font-weight: 900; color: #10b981;">${preguntasActuales.length}</div>
              <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Preguntas Actuales Impresas</div>
            </div>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center;">
              <div style="font-size: 24px; font-weight: 900; color: #f59e0b;">${Number(estadisticas.analisisConclusionesIA.indiceGeneralSalud) || 0}%</div>
              <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">Salud Global de Clima</div>
            </div>
          </div>
        </div>
        <div class="slide-footer-pregunta">
          <div style="font-size: 11px; color: #64748b; font-weight: 500;">Sincronizado en tiempo real con el Dashboard y Editor de Preguntas</div>
          <div class="slide-logo-caja">
            <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
          </div>
        </div>
      </div>

      ${slidesPreguntasHtml}
      ${slideConclusionHtml}
      ${generarBloqueFirma(params)}
    </body>
    </html>
  `

  const ventana = window.open('', '_blank')
  if (ventana) {
    ventana.document.write(contenidoHtml)
    ventana.document.close()
    setTimeout(() => {
      ventana.focus()
      ventana.print()
    }, 600)
  }
}
