/**
 * ============================================================================
 * CONTRATOS Y TIPOS DEL COPILOTO ADMINISTRATIVO OLLAMA (tiposAsistente.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define las interfaces TypeScript que estructuran las respuestas del
 *    Copiloto Administrativo de IA (`/api/ia/sugerencias-admin`) y del
 *    Analizador de Informes Ejecutivos PDF (`/api/ia/informe-detallado-pdf`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `SugerenciaAlertaIA`: Estructura de una alerta psicosocial recomendada
 *      (`nivel` 1 a 4, `severidad`, `palabrasClave`, `protocoloAccion`, `motivoIA`).
 *    - `SugerenciaGraficoAncladoIA`: Estructura de un gráfico sugerido para
 *      anclar en el Dashboard (`idPregunta`, `tituloSugerido`, `tipoGrafico`, `razonAnclaje`).
 *    - `SugerenciaCambioPreguntaIA`: Propuesta de optimización psicométrica de
 *      una pregunta (`textoActual`, `textoSugerido`, `justificacionPsicometrica`).
 *    - `RespuestaSugerenciasAdminIA`: Contenedor de las 3 listas de sugerencias
 *      más `origenMotor`.
 *    - `PuntoAnalisisClima` e `InformeDetalladoPdfIA`: Estructura de fortalezas,
 *      debilidades, diagnóstico y plan de acción para la exportación PDF.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - TypeScript puro (sin dependencias en tiempo de ejecución).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: No requiere entradas externas.
 *    - Salidas: Importado por `./generadorSugerenciasIA.ts`,
 *      `./analizadorInformePdfIA.ts` y espejado en el Frontend por
 *      `frontend/src/asistenteOllama/tiposAsistente.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Mantén estas interfaces sincronizadas con
 *      `frontend/src/asistenteOllama/tiposAsistente.ts` si agregas nuevos campos
 *      a las sugerencias o al reporte PDF.
 * ============================================================================
 */

export interface SugerenciaAlertaIA {
  id: string
  nombre: string
  descripcion: string
  nivel: 1 | 2 | 3 | 4
  severidad: 'Crítica' | 'Alta' | 'Moderada' | 'Baja'
  modoEnfoque: 'especifico' | 'general'
  palabrasClave: string[]
  protocoloAccion: string
  motivoIA: string
}

export interface SugerenciaGraficoAncladoIA {
  id: string
  idPregunta: string
  textoPregunta: string
  tituloSugerido: string
  tipoGrafico: 'barras' | 'pastel'
  razonAnclaje: string
}

export interface SugerenciaCambioPreguntaIA {
  id: string
  idPregunta: string
  categoria: string
  textoActual: string
  textoSugerido: string
  justificacionPsicometrica: string
}

export interface RespuestaSugerenciasAdminIA {
  origenMotor: string
  sugerenciasAlertas: SugerenciaAlertaIA[]
  sugerenciasGraficos: SugerenciaGraficoAncladoIA[]
  sugerenciasPreguntas: SugerenciaCambioPreguntaIA[]
}

export interface PuntoAnalisisClima {
  dimension: string
  puntajePorcentaje: number
  titulo: string
  analisisDetallado: string
  impactoOrganizacional: string
}

export interface ComentarioMaloPdfIA {
  texto: string
  pregunta: string
  categoriaFalencia: string
  calificacion?: number
}

export interface FalenciaEmpresaPdfIA {
  areaFalencia: string
  descripcion: string
  evidenciaComentarios: number
  gravedad: 'Crítica' | 'Alta' | 'Moderada'
}

export interface InformeDetalladoPdfIA {
  origenMotor: string
  resumenEjecutivo: string
  diagnosticoGlobal: string
  resumenComentariosIA?: string
  sentimientoComentarios?: 'Crítico' | 'Constructivo' | 'Favorable' | 'Sin comentarios'
  temasComentarios?: string[]
  totalComentariosAnalizados?: number
  personasMencionadas?: Array<{ nombre: string; menciones: number; motivo: string }>
  comentariosMalos?: ComentarioMaloPdfIA[]
  falenciasEmpresa?: FalenciaEmpresaPdfIA[]
  puntosFuertes: PuntoAnalisisClima[]
  puntosDebiles: PuntoAnalisisClima[]
  recomendacionesEstrategicas: string[]
  conclusionDirectiva: string
}
