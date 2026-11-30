/**
 * ============================================================================
 * SERVICIO MAPEADOR DE ENCUESTAS Y PREGUNTAS (services/encuestasMapperService.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Transforma y normaliza bidireccionalmente los registros de las tablas
 *    `encuestas` y `preguntas` entre el esquema relacional/JSONB de PostgreSQL
 *    y el contrato de datos TypeScript que consume el Frontend Vue 3.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `formatearFilaPregunta(p, idEncuestaFallback)`:
 *      1. Parsea `p.metadata` y `p.opciones` si vienen como cadena JSON.
 *      2. Restaura el `id` original de la pregunta eliminando el prefijo
 *         compuesto `${idEncuesta}__` utilizado en proyectos clonados.
 *      3. Unifica las banderas `comentariosHabilitados`, `deteccionQuejas` y
 *         `solicitarPorQueSiNegativo`.
 *    - `formatearFilaEncuesta(enc, preguntasAsociadas)`:
 *      1. Extrae los atributos extendidos guardados en `enc.metadata` (fechas
 *         de finalización, bloques, límite de reversión, `estadoFrontend`).
 *      2. Ensambla la encuesta junto con su arreglo ordenado de `preguntas`.
 *    - `construirParametrosInsercionPregunta(idEncuesta, p, indice)`:
 *      1. Si la encuesta no es `'enc-001'`, prefija el ID primario como
 *         `${idEncuesta}__${rawId}` para evitar colisiones de clave primaria en
 *         la tabla `preguntas` al clonar cuestionarios.
 *      2. Empaqueta las propiedades visuales y condicionales en `metadata`.
 *    - `sincronizarPreguntasJsonLocales(preguntas)`:
 *      Actualiza `src/data/preguntas.json` (y copias locales si existen) tras
 *      editar la encuesta base `'enc-001'`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `fs/promises` y `path` (nativos de Node.js): Escritura asíncrona del
 *      archivo semilla `preguntas.json`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `src/controllers/encuestas/consultarEncuestasControlador.ts`
 *      y `src/controllers/encuestas/mutacionEncuestasControlador.ts`.
 *    - Salidas: Produce objetos listos para serializar en JSON hacia el Frontend
 *      y arreglos de parámetros `$1..$10` para `INSERT INTO preguntas`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - La clave primaria de la tabla `preguntas` es global (`id VARCHAR(100)`).
 *      Por eso el prefijo `${idEncuesta}__${rawId}` en `construirParametrosInsercionPregunta`
 *      es esencial para que dos encuestas puedan tener preguntas con el mismo
 *      código lógico (ej. `b1-p1-tiempo-empresa`) sin chocar en PostgreSQL.
 * ============================================================================
 */

import fs from 'fs/promises'
import path from 'path'

export function formatearFilaPregunta(p: any, idEncuestaFallback: string): any {
  const encId = p.idEncuesta || idEncuestaFallback || 'enc-001'
  const meta = typeof p.metadata === 'string' ? JSON.parse(p.metadata) : (p.metadata || {})
  const tieneComentarios =
    meta.comentariosHabilitados === false || meta.deteccionQuejas === false || meta.solicitarPorQueSiNegativo === false
      ? false
      : (meta.comentariosHabilitados === undefined && meta.deteccionQuejas === undefined && meta.solicitarPorQueSiNegativo === undefined)
        ? true
        : Boolean(meta.comentariosHabilitados ?? meta.deteccionQuejas ?? meta.solicitarPorQueSiNegativo)

  const idPreguntaOriginal = meta.idOriginal || (
    typeof p.id === 'string' && p.id.startsWith(`${encId}__`)
      ? p.id.slice(String(encId).length + 2)
      : p.id
  )

  return {
    ...meta,
    id: idPreguntaOriginal,
    idEncuesta: p.idEncuesta,
    secuencia: p.secuencia,
    bloqueId: p.bloqueId,
    categoria: p.categoria,
    texto: p.texto,
    tipo: p.tipo,
    tipoGrafico: meta.tipoGrafico || p.tipoGrafico || 'barras',
    esObligatoria: p.esObligatoria,
    opciones: typeof p.opciones === 'string' ? JSON.parse(p.opciones) : (p.opciones || []),
    comentariosHabilitados: tieneComentarios,
    deteccionQuejas: tieneComentarios,
    solicitarPorQueSiNegativo: tieneComentarios
  }
}

export function formatearFilaEncuesta(enc: any, preguntasAsociadas: any[]): any {
  const encMeta = typeof enc.metadata === 'string' ? JSON.parse(enc.metadata) : (enc.metadata || {})
  const estadoRestaurado = encMeta.estadoFrontend || (enc.estado === 'Cerrada' ? 'Finalizada' : enc.estado) || 'Activa'

  return {
    ...enc,
    estado: estadoRestaurado,
    fechaCreacion: encMeta.fechaCreacion || enc.fechaCreacion,
    fechaFinalizacion: encMeta.fechaFinalizacion ?? undefined,
    fechaFinalizacionISO: encMeta.fechaFinalizacionISO ?? undefined,
    limiteReversionISO: encMeta.limiteReversionISO ?? undefined,
    porcentajeClimaFinal: encMeta.porcentajeClimaFinal ?? undefined,
    anioCierre: encMeta.anioCierre ?? undefined,
    idProyectoOrigen: encMeta.idProyectoOrigen ?? undefined,
    respuestasArchivadas: encMeta.respuestasArchivadas ?? undefined,
    totalRespuestas: encMeta.totalRespuestas ?? enc.totalRespuestas ?? 0,
    alertasRegistradas: encMeta.alertasRegistradas ?? enc.alertasRegistradas ?? 0,
    puntajePromedio: Number(encMeta.puntajePromedio ?? enc.puntajePromedio ?? 0),
    bloques: encMeta.bloques || [],
    totalPreguntas: preguntasAsociadas.length,
    preguntas: preguntasAsociadas
  }
}

export function construirParametrosInsercionPregunta(idEncuesta: string, p: any, indice: number): any[] {
  const rawId = p.id || `preg-${indice + 1}`
  const pkId = idEncuesta === 'enc-001'
    ? rawId
    : (String(rawId).startsWith(`${idEncuesta}__`) ? String(rawId) : `${idEncuesta}__${rawId}`)

  const tieneComentarios =
    p.comentariosHabilitados === false || p.deteccionQuejas === false || p.solicitarPorQueSiNegativo === false
      ? false
      : Boolean(p.comentariosHabilitados ?? p.deteccionQuejas ?? p.solicitarPorQueSiNegativo ?? false)

  const pregMeta = {
    idOriginal: rawId,
    comentariosHabilitados: tieneComentarios,
    deteccionQuejas: tieneComentarios,
    solicitarPorQueSiNegativo: tieneComentarios,
    tipoGrafico: p.tipoGrafico || undefined,
    modoPresentacion: p.modoPresentacion || undefined,
    maxAnos: p.maxAnos || undefined,
    imagen: p.imagen || undefined,
    imagenRompecabezas: p.imagenRompecabezas || undefined,
    esCondicional: Boolean(p.esCondicional ?? false),
    disparadorPor: p.disparadorPor || undefined,
    valoresDisparo: p.valoresDisparo || undefined,
    accionCondicion: p.accionCondicion || undefined,
    saltarHastaId: p.saltarHastaId || undefined,
    activarSaltoCondicional: p.activarSaltoCondicional || undefined
  }

  return [
    pkId,
    idEncuesta,
    indice + 1,
    p.bloqueId || `bloque-${Math.floor(indice / 5) + 1}`,
    p.categoria || 'General',
    p.texto || '',
    p.tipo || 'multiple',
    JSON.stringify(p.opciones || []),
    Boolean(p.esObligatoria ?? true),
    JSON.stringify(pregMeta)
  ]
}

export async function sincronizarPreguntasJsonLocales(preguntas: any[]): Promise<void> {
  try {
    const jsonContent = JSON.stringify(preguntas, null, 2)
    const rutasPosibles = [
      path.resolve(process.cwd(), '../frontend/src/database/preguntas.json'),
      path.resolve(process.cwd(), '../Frontend/src/database/preguntas.json'),
      path.resolve(process.cwd(), '../frontend/src/Config/preguntas.json'),
      path.resolve(process.cwd(), '../Frontend/src/Config/preguntas.json'),
      path.resolve(process.cwd(), 'src/data/preguntas.json')
    ]
    for (const r of rutasPosibles) {
      await fs.writeFile(r, jsonContent, 'utf-8').catch(() => {})
    }
  } catch {
    // Entornos Docker o standalone pueden no tener carpeta Frontend adyacente
  }
}
