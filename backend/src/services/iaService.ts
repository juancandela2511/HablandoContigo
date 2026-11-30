/**
 * ============================================================================
 * SERVICIO FACHADA DE INTELIGENCIA ARTIFICIAL Y NLP (services/iaService.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Expone la clase estática `IAService` como fachada única (Facade Pattern)
 *    para verificar el estado del motor Ollama, analizar respuestas de texto
 *    abierto, redactar conclusiones ejecutivas y resumir comentarios libres.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `IAService.verificarEstadoOllama()` -> delega a `verificarEstadoOllama()`
 *      en `./ia/clienteOllama.js`.
 *    - `IAService.analizarTextoAbierto(textoPregunta, respuestaTexto)` -> delega
 *      a `analizarTextoAbierto()` en `./ia/analizadorTextoAbierto.js`.
 *    - `IAService.generarConclusionesEjecutivas(porcentajeClima, enps, totalRespuestas)`
 *      -> delega a `generarConclusionesEjecutivas()` en `./ia/sintesisComentarios.js`.
 *    - `IAService.resumirComentariosOllama(comentarios)` -> delega a
 *      `resumirComentariosOllama()` en `./ia/sintesisComentarios.js`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - Submódulos internos de IA: `./ia/clienteOllama.js`,
 *      `./ia/analizadorTextoAbierto.js` y `./ia/sintesisComentarios.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/controllers/iaController.ts`.
 *    - Salidas: Re-exporta el tipo `AnalisisSentimientoRespuesta` y retorna los
 *      resultados estructurados de los submódulos de `./ia/`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Si deseas añadir una nueva capacidad de NLP general, crea la función en
 *      `src/services/ia/` y expónla como método estático aquí en `IAService`.
 * ============================================================================
 */

import { verificarEstadoOllama } from './ia/clienteOllama.js'
import {
  analizarTextoAbierto,
  type AnalisisSentimientoRespuesta
} from './ia/analizadorTextoAbierto.js'
import {
  generarConclusionesEjecutivas,
  resumirComentariosOllama
} from './ia/sintesisComentarios.js'

export type { AnalisisSentimientoRespuesta }

export class IAService {
  /**
   * Verifica la conectividad con Ollama en el servidor
   */
  static verificarEstadoOllama(): Promise<boolean> {
    return verificarEstadoOllama()
  }

  /**
   * Analiza una respuesta de texto abierto detectando sentimiento y posibles alertas
   */
  static analizarTextoAbierto(
    textoPregunta: string,
    respuestaTexto: string
  ): Promise<AnalisisSentimientoRespuesta> {
    return analizarTextoAbierto(textoPregunta, respuestaTexto)
  }

  /**
   * Genera conclusiones ejecutivas para directivos sobre el clima global
   */
  static generarConclusionesEjecutivas(
    porcentajeClima: number,
    enps: number,
    totalRespuestas: number
  ) {
    return generarConclusionesEjecutivas(porcentajeClima, enps, totalRespuestas)
  }

  /**
   * Resume y sintetiza los comentarios libres dejados por los colaboradores
   */
  static resumirComentariosOllama(
    comentarios: Array<{ texto: string; pregunta?: string; calificacion?: number }>
  ) {
    return resumirComentariosOllama(comentarios)
  }
}
