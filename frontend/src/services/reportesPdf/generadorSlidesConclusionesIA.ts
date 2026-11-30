/**
 * ============================================================================
 * GENERADOR DE DIAPOSITIVAS PDF DE FORTALEZAS Y DEBILIDADES CON OLLAMA
 * (frontend/src/services/reportesPdf/generadorSlidesConclusionesIA.ts)
 * ============================================================================
 * Construye las páginas de análisis detallado del informe PDF especificando:
 * 1. Puntos Fuertes (Fortalezas consolidadas del Clima Laboral).
 * 2. Puntos Débiles (Brechas, focos de riesgo y oportunidades de mejora).
 * 3. Diagnóstico Ejecutivo y Conclusiones detalladas de Ollama IA.
 */

import type { InformeDetalladoPdfIA } from '@/asistenteOllama/tiposAsistente'
import { escaparHtml } from './generadorGraficosSvgPdf'

export function construirSlidesAnalisisDetalladoIA(params: {
  informeIA: InformeDetalladoPdfIA
  empresa: string
  presentador: string
  cargo: string
  fecha: string
  logoUrl: string
  indiceSalud: number
  enps: number
}): string {
  const { informeIA, indiceSalud, enps } = params
  const empresa = escaparHtml(params.empresa)
  const presentador = escaparHtml(params.presentador)
  const cargo = escaparHtml(params.cargo)
  const fecha = escaparHtml(params.fecha)
  const logoUrl = escaparHtml(params.logoUrl)

  const htmlPuntosFuertes = (informeIA.puntosFuertes || []).map(f => `
    <div style="background: #f0fdf4; border-left: 4px solid #10b981; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
        <strong style="font-size: 12px; color: #065f46;">✅ ${escaparHtml(f.titulo)} (${escaparHtml(f.dimension)})</strong>
        <span style="background: #10b981; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 99px;">
          ${Number(f.puntajePorcentaje) || 0}% Favorable
        </span>
      </div>
      <p style="font-size: 10.5px; color: #1e293b; margin: 0 0 4px 0; line-height: 1.45;">
        ${escaparHtml(f.analisisDetallado)}
      </p>
      <div style="font-size: 9.5px; color: #047857; font-weight: 700;">
        Impacto Positivo: ${escaparHtml(f.impactoOrganizacional)}
      </div>
    </div>
  `).join('')

  const htmlPuntosDebiles = (informeIA.puntosDebiles || []).map(d => `
    <div style="background: #fff1f2; border-left: 4px solid #f43f5e; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
        <strong style="font-size: 12px; color: #9f1239;">⚠️ ${escaparHtml(d.titulo)} (${escaparHtml(d.dimension)})</strong>
        <span style="background: #f43f5e; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 99px;">
          ${Number(d.puntajePorcentaje) || 0}% Atención
        </span>
      </div>
      <p style="font-size: 10.5px; color: #1e293b; margin: 0 0 4px 0; line-height: 1.45;">
        ${escaparHtml(d.analisisDetallado)}
      </p>
      <div style="font-size: 9.5px; color: #be123c; font-weight: 700;">
        Riesgo Detectado: ${escaparHtml(d.impactoOrganizacional)}
      </div>
    </div>
  `).join('')

  const htmlRecomendaciones = (informeIA.recomendacionesEstrategicas || []).map((rec, idx) => `
    <li style="margin-bottom: 6px; font-size: 11px; color: #1e293b; line-height: 1.45;">
      <strong style="color: #0284c7;">Acción ${idx + 1}:</strong> ${escaparHtml(rec)}
    </li>
  `).join('')

  const htmlPersonasMencionadas = (informeIA.personasMencionadas && informeIA.personasMencionadas.length > 0)
    ? informeIA.personasMencionadas.map(p => `
        <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 6px 10px; font-size: 10.5px; color: #9f1239;">
          <strong>${escaparHtml(p.nombre)}</strong> (${Number(p.menciones) || 1} mención/es) — ${escaparHtml(p.motivo)}
        </div>
      `).join('')
    : `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 8px 10px; font-size: 10.5px; color: #065f46; font-weight: 600;">
        ✅ Sin señalamientos directos a líderes o colaboradores específicos en los comentarios abiertos.
      </div>`

  const listaComentariosMalos = informeIA.comentariosMalos || []
  const htmlComentariosMalos = listaComentariosMalos.length > 0
    ? listaComentariosMalos.slice(0, 6).map((cm, idx) => `
        <div style="background: #fff1f2; border-left: 3.5px solid #e11d48; border-radius: 8px; padding: 7px 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
            <span style="font-size: 9px; font-weight: 900; color: #be123c; text-transform: uppercase;">
              #${idx + 1} · ${escaparHtml(cm.categoriaFalencia)}
            </span>
            <span style="font-size: 8.5px; color: #64748b; font-weight: 700;">
              ${escaparHtml(String(cm.pregunta || '').substring(0, 52))}
            </span>
          </div>
          <div style="font-size: 10px; color: #1e293b; font-style: italic; line-height: 1.35;">
            "${escaparHtml(String(cm.texto || '').substring(0, 145))}"
          </div>
        </div>
      `).join('')
    : `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px; font-size: 10.5px; color: #065f46; font-weight: 600;">
        ✅ No se registraron comentarios negativos o quejas críticas en la muestra seleccionada.
      </div>`

  const listaFalencias = informeIA.falenciasEmpresa || []
  const htmlFalenciasEmpresa = listaFalencias.length > 0
    ? listaFalencias.slice(0, 4).map(f => {
        const bgBadge = f.gravedad === 'Crítica' ? '#e11d48' : (f.gravedad === 'Alta' ? '#d97706' : '#0284c7')
        return `
          <div style="background: #f8fafc; border: 1px solid #fecdd3; border-left: 4px solid ${bgBadge}; border-radius: 9px; padding: 8px 11px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
              <strong style="font-size: 10.5px; color: #881337;">🚨 ${escaparHtml(f.areaFalencia)}</strong>
              <span style="background: ${bgBadge}; color: #fff; font-size: 8.5px; font-weight: 800; padding: 1.5px 7px; border-radius: 99px;">
                Gravedad ${escaparHtml(f.gravedad)} · ${Number(f.evidenciaComentarios) || 0} evidencia(s)
              </span>
            </div>
            <p style="font-size: 10px; color: #334155; margin: 0; line-height: 1.38;">
              ${escaparHtml(f.descripcion)}
            </p>
          </div>
        `
      }).join('')
    : `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px; font-size: 10.5px; color: #065f46; font-weight: 600;">
        ✅ No se identifican falencias estructurales críticas en los comentarios evaluados.
      </div>`

  const slideSintesisComentariosHtml = `
    <!-- ================================================================== -->
    <!-- DIAPOSITIVA ESPECIAL IA: SÍNTESIS DE COMENTARIOS Y FALENCIAS       -->
    <!-- ================================================================== -->
    <div class="diapositiva-slide fondo-blanco">
      <div class="slide-header-pregunta" style="margin-bottom: 10px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <div class="badge-dim">AUDITORÍA DE COMENTARIOS CRÍTICOS Y FALENCIAS · ${escaparHtml(informeIA.origenMotor)}</div>
          <h2 class="slide-titulo-grande" style="font-size: 20px;">Recopilación de Comentarios Malos y Falencias de la Empresa</h2>
        </div>
        <div style="font-size: 10.5px; font-weight: 800; color: #9f1239; background: #ffe4e6; padding: 4px 12px; border-radius: 99px;">
          ${Number(informeIA.totalComentariosAnalizados) || 0} Comentarios · ${listaComentariosMalos.length} Crítico(s) · Sentimiento: ${escaparHtml(informeIA.sentimientoComentarios || 'Constructivo')}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px; flex: 1; justify-content: flex-start;">
        <div style="background: #f8fafc; border-left: 4px solid #0284c7; border-radius: 10px; padding: 9px 14px;">
          <div style="font-size: 10px; font-weight: 800; color: #0284c7; text-transform: uppercase; margin-bottom: 2px;">
            Síntesis Ejecutiva de Comentarios y Quejas Detectadas por IA
          </div>
          <p style="font-size: 10.8px; color: #1e293b; margin: 0; line-height: 1.45;">
            ${escaparHtml(informeIA.resumenComentariosIA || 'Sin comentarios abiertos registrados en el periodo evaluado.')}
          </p>
        </div>

        <div style="display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 14px; align-items: start;">
          <div>
            <div style="font-size: 10.5px; font-weight: 900; color: #9f1239; text-transform: uppercase; margin-bottom: 6px;">
              🗣️ Recopilación de Comentarios Malos / Quejas (${listaComentariosMalos.length})
            </div>
            <div style="display: flex; flex-direction: column; gap: 5px;">
              ${htmlComentariosMalos}
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 8px;">
            <div>
              <div style="font-size: 10.5px; font-weight: 900; color: #0f172a; text-transform: uppercase; margin-bottom: 6px;">
                🏢 Falencias de la Empresa Detectadas por IA
              </div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                ${htmlFalenciasEmpresa}
              </div>
            </div>

            <div>
              <div style="font-size: 10px; font-weight: 900; color: #0f172a; text-transform: uppercase; margin-bottom: 4px;">
                👤 Personas Mencionadas en Quejas / Convivencia
              </div>
              <div style="display: flex; flex-direction: column; gap: 4px;">
                ${htmlPersonasMencionadas}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="slide-footer-pregunta" style="margin-top: 6px;">
        <div style="font-size: 10px; color: #475569; font-weight: 600;">
          ${fecha} · Ejes temáticos: ${escaparHtml((informeIA.temasComentarios || []).slice(0, 3).join(' · ') || 'Análisis cualitativo general')}
        </div>
        <div class="slide-logo-caja">
          <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
        </div>
      </div>
    </div>
  `

  return `
    ${slideSintesisComentariosHtml}
    <!-- ================================================================== -->
    <!-- DIAPOSITIVA ESPECIAL IA: PUNTOS FUERTES Y PUNTOS DÉBILES           -->
    <!-- ================================================================== -->
    <div class="diapositiva-slide fondo-blanco">
      <div class="slide-header-pregunta" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <div class="badge-dim">ANÁLISIS PROFUNDO CON INTELIGENCIA ARTIFICIAL · ${escaparHtml(informeIA.origenMotor)}</div>
          <h2 class="slide-titulo-grande" style="font-size: 21px;">Diagnóstico de Puntos Fuertes y Puntos Débiles</h2>
        </div>
        <div style="font-size: 11px; font-weight: 800; color: #0284c7; background: #e0f2fe; padding: 4px 12px; border-radius: 99px;">
          Clima Global: ${Number(indiceSalud) || 0}% · eNPS: ${(Number(enps) || 0) > 0 ? '+' : ''}${Number(enps) || 0}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 18px; flex: 1; align-items: start;">
        <!-- Columna Izquierda: Puntos Fuertes -->
        <div>
          <h4 style="font-size: 13px; font-weight: 900; color: #065f46; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.4px;">
            🟢 Puntos Fuertes (Fortalezas Clave)
          </h4>
          ${htmlPuntosFuertes}
        </div>

        <!-- Columna Derecha: Puntos Débiles -->
        <div>
          <h4 style="font-size: 13px; font-weight: 900; color: #9f1239; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.4px;">
            🔴 Puntos Débiles (Brechas y Focos de Mejora)
          </h4>
          ${htmlPuntosDebiles}
        </div>
      </div>

      <div class="slide-footer-pregunta" style="margin-top: 8px;">
        <div style="font-size: 10.5px; color: #475569; font-weight: 600;">
          <b>Síntesis Diagnóstica:</b> ${escaparHtml(informeIA.diagnosticoGlobal)}
        </div>
        <div class="slide-logo-caja">
          <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
        </div>
      </div>
    </div>

    <!-- ================================================================== -->
    <!-- DIAPOSITIVA FINAL: CONCLUSIONES DETALLADAS DE CLIMA LABORAL (IA)   -->
    <!-- ================================================================== -->
    <div class="diapositiva-slide fondo-blanco">
      <div class="slide-header-pregunta" style="margin-bottom: 14px;">
        <div class="badge-dim">CONCLUSIONES EJECUTIVAS Y HOJA DE RUTA · OLLAMA IA</div>
        <h2 class="slide-titulo-grande" style="font-size: 22px;">Conclusiones Detalladas del Clima Laboral</h2>
        <div class="linea-decorativa" style="margin: 6px 0 0 0;"></div>
      </div>

      <div style="display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 22px; flex: 1; align-items: center;">
        <div style="display: flex; flex-direction: column; gap: 10px;">
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px 14px;">
            <div style="font-size: 11px; font-weight: 800; color: #0284c7; text-transform: uppercase; margin-bottom: 4px;">
              1. Evaluación Integral de Resultados
            </div>
            <p style="font-size: 11.5px; color: #1e293b; margin: 0; line-height: 1.5;">
              ${escaparHtml(informeIA.resumenEjecutivo)}
            </p>
          </div>

          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 12px 14px;">
            <div style="font-size: 11px; font-weight: 800; color: #0284c7; text-transform: uppercase; margin-bottom: 4px;">
              2. Plan de Intervención Recomendado por IA
            </div>
            <ul style="margin: 0; padding-left: 16px;">
              ${htmlRecomendaciones}
            </ul>
          </div>

          <p style="font-size: 11.5px; color: #0f172a; margin: 0; font-weight: 600; line-height: 1.45;">
            <b>Conclusión Directiva:</b> ${escaparHtml(informeIA.conclusionDirectiva)}
          </p>
        </div>

        <!-- Bloque de Validación y Firma Ejecutiva -->
        <div style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); color: #ffffff; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; justify-content: space-between; height: 100%;">
          <div>
            <div style="font-size: 10px; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.8px;">
              Dictamen Ejecutivo
            </div>
            <div style="font-size: 32px; font-weight: 900; color: #ffffff; margin: 6px 0;">
              ${Number(indiceSalud) || 0}%
            </div>
            <div style="font-size: 11px; color: #bae6fd; font-weight: 600;">
              Índice Consolidado de Clima Organizacional
            </div>
          </div>

          <div style="border-top: 1px solid rgba(255,255,255,0.2); padding-top: 12px; margin-top: 16px; font-size: 11.5px;">
            <div style="font-weight: 800; color: #ffffff;">${presentador}</div>
            <div style="color: #cbd5e1; font-size: 10.5px;">${cargo}</div>
            <div style="color: #38bdf8; font-weight: 700; font-size: 10.5px; margin-top: 2px;">${empresa}</div>
          </div>
        </div>
      </div>

      <div class="slide-footer-pregunta" style="margin-top: 12px;">
        <div style="font-size: 10.5px; color: #64748b; font-weight: 600;">
          ${fecha} · Informe Analítico Generado con Asistencia de Ollama IA
        </div>
        <div class="slide-logo-caja">
          <img src="${logoUrl}" alt="Logo" class="slide-logo-img" onerror="this.style.display='none'" />
        </div>
      </div>
    </div>
  `
}
