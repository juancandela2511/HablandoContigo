/**
 * ============================================================================
 * CLIENTE HTTP RESILIENTE PARA OLLAMA LLM (services/ia/clienteOllama.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Gestiona la autodetección de la URL activa del servidor Ollama (ya sea en
 *    contenedor Docker `http://ollama:11434`, puerto expuesto `11435` o
 *    instalación local `11434`) y ejecuta peticiones de inferencia LLM forzando
 *    salida en formato JSON con tiempos límite (`AbortSignal.timeout`) seguros.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `resolverHostOllama()`:
 *      1. Si ya existe un `hostActivoOllama` en caché, verifica en 1 segundo
 *         (`GET /api/tags`) que siga respondiendo.
 *      2. Si no hay caché o falló, recorre en orden `hostsCandidatos`
 *         (`process.env.OLLAMA_HOST`, `OLLAMA_BASE_URL`, `127.0.0.1:11435`,
 *         `localhost:11434`, etc.) con timeout de 1.5 s hasta encontrar uno activo.
 *    - `verificarEstadoOllama()`: Retorna `true` si algún host Ollama responde.
 *    - `consultarOllamaJson(prompt, timeoutMs)`:
 *      1. Resuelve el host activo; si ninguno responde, retorna `null` de
 *         inmediato sin bloquear el hilo.
 *      2. Envía `POST /api/generate` con `{ model: MODELO_DEFECTO, prompt, stream: false, format: 'json' }`.
 *      3. Parsea `data.response` como JSON y lo devuelve; si hay timeout o
 *         error de parseo, retorna `null` para activar el motor heurístico.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `fetch` y `AbortSignal.timeout` (APIs nativas de Node.js 22+).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Lee `process.env.OLLAMA_HOST`, `process.env.OLLAMA_BASE_URL` y
 *      `process.env.OLLAMA_MODEL` (por defecto `'llama3'`).
 *    - Salidas: Consumido por `./analizadorTextoAbierto.ts`,
 *      `./sintesisComentarios.ts` y `../iaService.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Cuando el contenedor de Ollama aún no tiene descargado el modelo `llama3`,
 *      `/api/generate` puede devolver error 404; en ese caso `consultarOllamaJson`
 *      devuelve `null` limpiamente. Para descargar el modelo ejecuta:
 *      `docker exec -it hablandocontigo_ollama ollama pull llama3`.
 * ============================================================================
 */

let hostActivoOllama: string | null = null

const hostsCandidatos = [
  process.env.OLLAMA_HOST,
  process.env.OLLAMA_BASE_URL,
  'http://127.0.0.1:11435',
  'http://localhost:11435',
  'http://127.0.0.1:11434',
  'http://localhost:11434'
].filter(Boolean).map(h => (h as string).replace(/\/+$/, ''))

export const MODELO_DEFECTO = process.env.OLLAMA_MODEL || 'llama3'

/**
 * Obtiene la URL activa de Ollama probando candidatos
 */
export async function resolverHostOllama(): Promise<string | null> {
  if (hostActivoOllama) {
    try {
      const ping = await fetch(`${hostActivoOllama}/api/tags`, { signal: AbortSignal.timeout(1000) })
      if (ping.ok) return hostActivoOllama
    } catch {}
    hostActivoOllama = null
  }

  for (const host of hostsCandidatos) {
    try {
      const respuesta = await fetch(`${host}/api/tags`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(1500)
      })
      if (respuesta.ok) {
        hostActivoOllama = host
        return host
      }
    } catch {}
  }
  return null
}

/**
 * Verifica la conectividad con Ollama en el servidor
 */
export async function verificarEstadoOllama(): Promise<boolean> {
  const host = await resolverHostOllama()
  return Boolean(host)
}

/**
 * Realiza una consulta JSON a Ollama con timeout de seguridad
 */
export async function consultarOllamaJson(prompt: string, timeoutMs: number = 7000): Promise<any | null> {
  const host = await resolverHostOllama()
  if (!host) return null

  try {
    const respuesta = await fetch(`${host}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODELO_DEFECTO,
        prompt,
        stream: false,
        format: 'json'
      }),
      signal: AbortSignal.timeout(timeoutMs)
    })

    if (respuesta.ok) {
      const data: any = await respuesta.json()
      return JSON.parse(data.response)
    }
  } catch {
    console.warn('[ClienteOllama] Consulta fallida o timeout; activando motor heurístico')
  }
  return null
}
