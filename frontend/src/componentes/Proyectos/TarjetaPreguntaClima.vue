<!--
  ============================================================================
  TARJETA DE PREGUNTA CON CONTROL DE ALERTAS Y MINI-ESTADÍSTICAS (TarjetaPreguntaClima.vue)
  ============================================================================
  • Permite activar o desactivar la ALERTA 🔔 en CUALQUIER opción de respuesta con 1 clic.
  • Muestra opciones de respuesta detalladas y no genéricas.
  • Mini-estadística de respuestas en tiempo real (porcentaje y conteo).
  • Doble clic para abrir el modal de edición avanzada (agregar/quitar opciones, cambiar texto).
-->

<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  Trash2,
  MousePointerClick,
  BarChart3,
  Bell,
  BellOff,
  AlertTriangle,
  Info,
  CheckCircle2,
  Sparkles,
  GitBranch,
  ShieldAlert,
  MessageSquarePlus,
  MessageSquare,
  GripVertical
} from 'lucide-vue-next'
import {
  resolverColorExactoOpcion,
  obtenerColorDegradadoOpcion,
  sintetizarComentariosLocalmente,
  type PreguntaEncuesta,
  type OpcionPregunta
} from '@/ia'
import { useEncuestas } from '@/Almacenes/useEncuestas'
import { useTiposAlertas } from '@/Almacenes/useTiposAlertas'
import { useAnclajeGraficos as useGraficosAnclados } from '@/Almacenes/useAnclajeGraficos'
import GraficosAncladosVisualizador from '@/componentes/Dashboard/Graficos/GraficosAncladosVisualizador.vue'

const props = defineProps<{
  pregunta: PreguntaEncuesta
  indice: number
  puedeEditar: boolean
  idEncuesta?: string
  respuestasPersonalizadas?: any[]
  esArrastrando?: boolean
  esSobrevolando?: boolean
}>()

const emit = defineEmits<{
  (e: 'abrirEditor', indice: number): void
  (e: 'eliminar', indice: number): void
  (e: 'cambio'): void
  (e: 'dragstart', ev: DragEvent): void
  (e: 'dragover', ev: DragEvent): void
  (e: 'drop', ev: DragEvent): void
  (e: 'dragend', ev: DragEvent): void
}>()

const { respuestasAnonimas } = useEncuestas()
const { tiposAlertas, tiposActivos } = useTiposAlertas()
const { graficosAnclados } = useGraficosAnclados()

const tieneGraficaConfigurada = computed(() => {
  if (!props.pregunta) return false
  return graficosAnclados.value.some(g => 
    g.idPregunta === props.pregunta.id || 
    (g.textoPregunta && props.pregunta.texto && g.textoPregunta.trim().toLowerCase() === props.pregunta.texto.trim().toLowerCase())
  )
})

// Estado para mostrar/ocultar panel de estadísticas detalladas
const mostrarStats = ref(false)
const tipoGraficoEfectivo = computed<'barras' | 'pastel'>(() => { const g = graficosAnclados.value.find(item => item.idPregunta === props.pregunta.id || (item.textoPregunta && props.pregunta.texto && item.textoPregunta.trim().toLowerCase() === props.pregunta.texto.trim().toLowerCase())); return (props.pregunta.tipoGrafico === 'pastel' || g?.tipoGrafico === 'pastel') ? 'pastel' : 'barras' })
const tieneComentariosActivos = computed(() => { const p = props.pregunta as any; if (p.comentariosHabilitados === false || p.deteccionQuejas === false || p.solicitarPorQueSiNegativo === false) return false; return Boolean(p.comentariosHabilitados ?? (p.deteccionQuejas || p.solicitarPorQueSiNegativo)) })

// ─── Toggle Rápido de Comentarios (¿Qué pasó? en menor puntaje) ───────────
const toggleProfundizarTema = () => {
  if (!props.puedeEditar) return
  const estadoActual = Boolean(
    (props.pregunta as any).comentariosHabilitados ??
    (props.pregunta.deteccionQuejas || props.pregunta.solicitarPorQueSiNegativo)
  )
  const nuevoEstado = !tieneComentariosActivos.value
  ;(props.pregunta as any).comentariosHabilitados = nuevoEstado
  props.pregunta.deteccionQuejas = nuevoEstado
  props.pregunta.solicitarPorQueSiNegativo = nuevoEstado; emit('cambio')
}

// ─── Toggle Rápido de Alerta en Cualquier Opción ─────────────────────────────
const toggleAlertaOpcion = (opc: OpcionPregunta) => {
  if (!props.puedeEditar) return
  opc.esAlerta = !opc.esAlerta
  if (opc.esAlerta && !opc.tipoAlertaId) {
    const primera = tiposActivos.value[0] || tiposAlertas.value[0]
    if (primera) {
      opc.tipoAlertaId = primera.id
      opc.nombreAlerta = primera.nombre
      opc.severidadAlerta = primera.severidad
    }
  }
}

const alCambiarTipoAlertaOpcion = (opc: OpcionPregunta) => {
  if (!opc.tipoAlertaId) {
    opc.esAlerta = false
    opc.nombreAlerta = undefined
    opc.severidadAlerta = undefined
    return
  }
  const tipo = tiposAlertas.value.find(t => t.id === opc.tipoAlertaId)
  if (tipo) {
    opc.esAlerta = true
    opc.nombreAlerta = tipo.nombre
    opc.severidadAlerta = tipo.severidad
  }
}

// ─── Cálculo de Estadísticas por Pregunta (Evaluación Perezosa para Rendimiento) ───
const estadisticas = computed(() => {
  if (!mostrarStats.value) {
    return {
      total: 0,
      desgloseOpciones: [],
      tieneRespuestas: false
    }
  }
  const usarArchivadas = Array.isArray(props.respuestasPersonalizadas)
  const todasRespuestas = usarArchivadas ? props.respuestasPersonalizadas! : (respuestasAnonimas.value || [])
  const respuestasPregunta: { valorTexto: string; valorNum: number }[] = []

  todasRespuestas.forEach(registro => {
    if (!usarArchivadas && props.idEncuesta && registro.idEncuesta && registro.idEncuesta !== props.idEncuesta) {
      return
    }

    registro.respuestas?.forEach(item => {
      const matchId = item.idPregunta && (item.idPregunta === props.pregunta.id || item.idPregunta.includes(props.pregunta.id))
      const matchTexto = item.textoPregunta && props.pregunta.texto && item.textoPregunta.trim().toLowerCase() === props.pregunta.texto.trim().toLowerCase()
      
      if (matchId || matchTexto) {
        respuestasPregunta.push({
          valorTexto: typeof item.respuesta === 'string' ? item.respuesta : String(item.respuesta ?? ''),
          valorNum: typeof item.valor === 'number' ? item.valor : Number(item.valor) || 0
        })
      }
    })
  })

  const total = respuestasPregunta.length

  const desgloseOpciones = props.pregunta.opciones.map(opc => {
    const conteo = respuestasPregunta.filter(r => {
      const matchTexto = r.valorTexto.trim().toLowerCase() === opc.texto.trim().toLowerCase()
      const matchValor = r.valorNum === opc.valor && opc.valor > 0
      return matchTexto || matchValor
    }).length

    const porcentaje = total > 0 ? Math.round((conteo / total) * 100) : 0
    return {
      id: opc.id,
      texto: opc.texto,
      valor: opc.valor,
      esAlerta: opc.esAlerta,
      color: opc.color,
      conteo,
      porcentaje
    }
  })

  return {
    total,
    desgloseOpciones,
    tieneRespuestas: total > 0
  }
})

const comentariosAbiertosVisibles = ref(false)

const respuestasAbiertasPregunta = computed(() => {
  if (!mostrarStats.value) return []
  const usarArchivadas = Array.isArray(props.respuestasPersonalizadas)
  const todasRespuestas = usarArchivadas ? props.respuestasPersonalizadas! : (respuestasAnonimas.value || [])
  const lista: string[] = []
  todasRespuestas.forEach(registro => {
    if (!usarArchivadas && props.idEncuesta && registro.idEncuesta && registro.idEncuesta !== props.idEncuesta) return
    registro.respuestas?.forEach(item => {
      const matchId = item.idPregunta && (item.idPregunta === props.pregunta.id || item.idPregunta.includes(props.pregunta.id))
      const matchTexto = item.textoPregunta && props.pregunta.texto && item.textoPregunta.trim().toLowerCase() === props.pregunta.texto.trim().toLowerCase()
      if (matchId || matchTexto) {
        const c = (item.comentario || (typeof item.respuesta === 'string' ? item.respuesta : '') || '').trim()
        if (c && c.length > 1 && !c.startsWith('No (Pase') && !c.startsWith('Parcialmente') && !lista.includes(c)) {
          lista.push(c)
        }
      }
    })
  })
  return lista
})

const analisisPreguntaAbierta = computed(() => {
  if (!mostrarStats.value) {
    return {
      totalComentarios: 0,
      resumen: 'Sin respuestas registradas todavía para esta pregunta.',
      sentimientoPredominante: 'Sin comentarios' as const,
      problemasPrincipales: [] as string[],
      citasDirectas: [] as string[],
      sentimientoGeneral: 'Neutral',
      temasDetectados: [] as string[],
      resumenGeneral: 'Sin respuestas registradas todavía para esta pregunta.'
    }
  }
  const sintesis = sintetizarComentariosLocalmente(props.pregunta.texto, respuestasAbiertasPregunta.value)
  return {
    ...sintesis,
    sentimientoGeneral: sintesis.sentimientoPredominante,
    temasDetectados: sintesis.problemasPrincipales,
    resumenGeneral: sintesis.resumen
  }
})

const numAlertas = computed(() => {
  return props.pregunta.opciones.filter(o => o.esAlerta).length
})

const handleDblClick = () => {
  if (props.puedeEditar) {
    emit('abrirEditor', props.indice)
  }
}
</script>

<template>
  <div
    :id="`pregunta-${pregunta.id}`"
    :draggable="puedeEditar"
    @dragstart="emit('dragstart', $event)"
    @dragover.prevent="emit('dragover', $event)"
    @drop="emit('drop', $event)"
    @dragend="emit('dragend', $event)"
    :class="[
      'group relative p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border transition-all shadow-sm select-none',
      esArrastrando ? 'opacity-40 scale-95 border-dashed border-sky-500 shadow-2xl' : '',
      esSobrevolando ? 'border-2 border-sky-500 ring-4 ring-sky-500/20 bg-sky-50/50 dark:bg-sky-950/40' : '',
      puedeEditar
        ? 'cursor-pointer hover:border-sky-300 dark:hover:border-sky-700 hover:shadow-md'
        : 'cursor-default border-slate-200 dark:border-slate-800'
    ]"
    @dblclick="handleDblClick"
    :title="puedeEditar ? 'Doble clic para editar. Arrastra para reordenar la pregunta.' : 'Modo solo lectura'"
  >
    <!-- Hint de doble clic y arrastre en hover -->
    <div
      v-if="puedeEditar"
      class="hidden group-hover:flex items-center gap-1.5 text-[10px] text-sky-500 dark:text-sky-400 font-semibold absolute top-3.5 right-4 pointer-events-none z-10 bg-white/95 dark:bg-slate-900/95 px-2.5 py-0.5 rounded-full shadow-sm border border-sky-200 dark:border-sky-800"
    >
      <GripVertical class="w-3 h-3 text-sky-500" />
      <span>Arrastra para reordenar · Doble clic para editar</span>
    </div>

    <!-- ── Header de la Tarjeta ── -->
    <div class="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
      <div class="flex items-center gap-2 flex-1 min-w-0">
        <!-- Arrastrar / Drag Handle Icon -->
        <div
          v-if="puedeEditar"
          class="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-sky-500 transition-colors shrink-0"
          title="Arrastra para cambiar el orden de la pregunta"
        >
          <GripVertical class="w-4 h-4" />
        </div>

        <!-- Número de pregunta consecutivo global -->
        <span class="w-7 h-7 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-mono text-xs font-black flex items-center justify-center flex-shrink-0 border border-sky-200 dark:border-sky-800 shadow-2xs">
          {{ indice + 1 }}
        </span>
        <input
          v-if="puedeEditar"
          v-model="pregunta.categoria"
          type="text"
          placeholder="Categoría..."
          class="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs font-bold text-sky-600 dark:text-sky-400 border border-slate-200 dark:border-slate-800 outline-none w-full max-w-xs"
          @dblclick.stop
        />
        <span
          v-else
          class="text-xs font-bold text-sky-600 dark:text-sky-400 truncate"
        >
          {{ pregunta.categoria }}
        </span>
      </div>

      <div class="flex items-center gap-1.5 flex-shrink-0">
        <!-- Badge de tipo de pregunta -->
        <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase font-semibold">
          {{ pregunta.tipo }}
        </span>

        <!-- Botón / Badge Toggle Profundizar en el Tema (Solo Ícono) -->
        <button
          type="button"
          @click.stop="toggleProfundizarTema"
          :class="[
            'p-1.5 rounded-xl flex items-center justify-center border transition-all cursor-pointer select-none',
            tieneComentariosActivos
              ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:text-sky-500 hover:border-sky-300'
          ]"
          :title="tieneComentariosActivos ? 'Pregunta Interactiva Activa (Profundizar)' : 'Haz clic para hacer interactiva'"
        >
          <MessageSquarePlus class="w-3.5 h-3.5" />
        </button>

        <!-- Badge de total de alertas activas en esta pregunta (Solo Ícono) -->
        <span
          v-if="numAlertas > 0"
          class="p-1.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-200 dark:border-rose-900/50"
          :title="`Alertas activas: ${numAlertas}`"
        >
          <Bell class="w-3.5 h-3.5" />
        </span>

        <!-- Botón Ver Estadísticas de la Pregunta (Solo Ícono) -->
        <button
          type="button"
          @click.stop="mostrarStats = !mostrarStats"
          :class="[
            'p-1.5 rounded-xl border flex items-center justify-center transition-all cursor-pointer',
            mostrarStats
              ? 'bg-sky-500 text-white border-sky-600 shadow-sm'
              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-sky-600'
          ]"
          :title="mostrarStats ? 'Ocultar estadísticas' : 'Ver estadísticas de respuestas'"
        >
          <BarChart3 class="w-3.5 h-3.5" />
        </button>

        <!-- Botón Eliminar Pregunta -->
        <button
          v-if="puedeEditar"
          type="button"
          @click.stop="emit('eliminar', indice)"
          class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          title="Eliminar pregunta"
        >
          <Trash2 class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- ── Texto de la Pregunta ── -->
    <div class="pt-1">
      <input
        v-if="puedeEditar"
        v-model="pregunta.texto"
        type="text"
        placeholder="Escribe la pregunta..."
        class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500"
        @dblclick.stop
      />
      <p
        v-else
        class="text-xs font-semibold text-slate-900 dark:text-white leading-relaxed px-1"
      >
        {{ pregunta.texto }}
      </p>
    </div>

    <!-- ── LLAMADO DE ATENCIÓN: SI LA PREGUNTA NO TIENE GRÁFICA CREADA EN EL DASHBOARD ── -->
    <div
      v-if="!tieneGraficaConfigurada"
      class="mt-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
    >
      <div class="flex items-center gap-2">
        <AlertTriangle class="w-4 h-4 text-amber-500 shrink-0" />
        <span class="text-[11px] font-medium">
          <strong>Atención:</strong> Esta pregunta no tiene gráfica en el Dashboard. Ningún dato de ejemplo se creará solo.
        </span>
      </div>
      <button
        v-if="puedeEditar"
        type="button"
        @click.stop="handleDblClick"
        class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold transition-all cursor-pointer shrink-0 shadow-xs active:scale-95"
      >
        Crear Gráfica
      </button>
    </div>

    <!-- ── Opciones de Respuesta con Control Directo de Alertas ── -->
    <div v-if="pregunta.tipo !== 'texto' && pregunta.opciones && pregunta.opciones.length > 0" class="space-y-1.5 pt-1">
      <div class="flex items-center justify-between text-[10px] text-slate-400 font-bold px-1">
       
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
        <div
          v-for="(opc, oIdx) in pregunta.opciones"
          :key="opc.id"
          :class="[
            'px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 transition-all',
            opc.esAlerta
              ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-300 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 font-semibold'
              : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          ]"
          @dblclick.stop="puedeEditar ? $emit('abrirEditor', indice) : null"
        >
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <!-- Selector de Color / Punto (Círculo Perfecto con Color Real) -->
            <label
              v-if="puedeEditar"
              @click.stop
              class="relative flex items-center justify-center cursor-pointer shrink-0"
              title="Clic para cambiar el color de este punto"
            >
              <span
                class="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/20 shadow-xs transition-transform hover:scale-125 shrink-0 block"
                :style="{ backgroundColor: opc.color || resolverColorExactoOpcion(opc, oIdx, pregunta.opciones.length) }"
              ></span>
              <input
                type="color"
                :value="opc.color || resolverColorExactoOpcion(opc, oIdx, pregunta.opciones.length)"
                @input="opc.color = ($event.target as HTMLInputElement).value"
                class="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
              />
            </label>
            <span
              v-else
              class="w-3.5 h-3.5 rounded-full shrink-0 border border-black/20 dark:border-white/20 block"
              :style="{ backgroundColor: opc.color || resolverColorExactoOpcion(opc, oIdx, pregunta.opciones.length) }"
            ></span>

            <span class="truncate">{{ opc.texto }}</span>
            <span class="text-[10px] font-mono font-extrabold text-slate-400 shrink-0">({{ opc.valor ?? 0 }}p)</span>
            <span
              v-if="opc.esAlerta && opc.nombreAlerta"
              class="hidden sm:inline-flex text-[9px] px-1.5 py-0.2 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 font-bold truncate max-w-[130px] border border-rose-300 dark:border-rose-800"
              :title="`Asociada a: ${opc.nombreAlerta}`"
            >
              {{ opc.nombreAlerta }}
            </span>
          </div>

          <!-- ── Botón Toggle y Selector de Tipo de Alerta ── -->
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <!-- Selector de Tipo de Alerta si esAlerta está activo -->
            <select
              v-if="puedeEditar && opc.esAlerta"
              v-model="opc.tipoAlertaId"
              @change="alCambiarTipoAlertaOpcion(opc)"
              @click.stop
              class="text-[9px] px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold focus:outline-none cursor-pointer max-w-[140px] truncate"
              title="Cambiar tipo de alerta asignado a esta respuesta"
            >
              <option
                v-for="tipo in tiposAlertas"
                :key="tipo.id"
                :value="tipo.id"
              >
                {{ tipo.nombre }}
              </option>
            </select>

            <button
              v-if="puedeEditar"
              type="button"
              @click.stop="toggleAlertaOpcion(opc)"
              :class="[
                'px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer select-none',
                opc.esAlerta
                  ? 'bg-rose-500 text-white shadow-sm hover:bg-rose-600 ring-2 ring-rose-400/30'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50'
              ]"
              :title="opc.esAlerta ? `Alerta vinculada a: ${opc.nombreAlerta || 'General'}. Clic para desactivar.` : 'Clic para activar alerta en esta respuesta'"
            >
              <Bell v-if="opc.esAlerta" class="w-3 h-3 text-white" />
              <BellOff v-else class="w-3 h-3" />
              <span>{{ opc.esAlerta ? 'ALERTA' : '+ Alerta' }}</span>
            </button>

            <!-- Solo lectura de alerta si no puede editar -->
            <span
              v-else-if="opc.esAlerta"
              class="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-black flex items-center gap-0.5"
            >
              <Bell class="w-2.5 h-2.5" /> {{ opc.nombreAlerta || 'ALERTA' }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- ── NOTA TEXTO ABIERTO CON CONTROL DE ALERTA ── -->
    <div
      v-else-if="pregunta.tipo === 'texto'"
      class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800 text-[11px] flex items-center justify-between gap-2"
    >
      <div class="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 italic">
        <Info class="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
        <span>Respuesta abierta (campo de texto libre).</span>
      </div>

      <!-- Toggle Alerta para Texto Abierto -->
      <button
        v-if="puedeEditar"
        type="button"
        @click.stop="pregunta.esSensibleAcoso = !pregunta.esSensibleAcoso"
        :class="[
          'px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold flex items-center gap-1 transition-all cursor-pointer select-none',
          pregunta.esSensibleAcoso
            ? 'bg-rose-500 text-white shadow-sm hover:bg-rose-600 ring-2 ring-rose-400/30'
            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50'
        ]"
        :title="pregunta.esSensibleAcoso ? 'Alerta activa en texto: la IA analizará si hay acoso, estrés o quejas graves' : 'Clic para activar supervisión de alertas con IA en este texto'"
      >
        <Bell v-if="pregunta.esSensibleAcoso" class="w-3 h-3 text-white" />
        <BellOff v-else class="w-3 h-3" />
        <span>{{ pregunta.esSensibleAcoso ? 'ALERTA IA ACTIVA' : '+ Alerta IA' }}</span>
      </button>

      <span
        v-else-if="pregunta.esSensibleAcoso"
        class="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-black flex items-center gap-0.5"
      >
        <Bell class="w-2.5 h-2.5" /> ALERTA IA
      </span>
    </div>

    <!-- ── PANEL DE ESTADÍSTICAS POR PREGUNTA (COLLAPSIBLE) ── -->
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 max-h-0"
      enter-to-class="opacity-100 max-h-96"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 max-h-96"
      leave-to-class="opacity-0 max-h-0"
    >
      <div
        v-if="mostrarStats"
        class="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3 overflow-hidden"
        @dblclick.stop
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <BarChart3 class="w-3.5 h-3.5 text-sky-500" />
            <span class="text-xs font-bold text-slate-800 dark:text-slate-200">
              Estadísticas en Tiempo Real
            </span>
          </div>
          <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            Total respuestas: {{ estadisticas.total }}
          </span>
        </div>

        <!-- Caso 1: Preguntas de Selección Múltiple con Barras de Distribución -->
        <div v-if="estadisticas.tieneRespuestas && pregunta.tipo !== 'texto'" class="space-y-2">
          <GraficosAncladosVisualizador
            v-if="tipoGraficoEfectivo === 'pastel'"
            tipoGrafico="pastel"
            :segmentos="estadisticas.desgloseOpciones.map((o, idx) => ({ etiqueta: o.texto, valor: o.conteo, porcentaje: o.porcentaje, color: o.color || resolverColorExactoOpcion(o, idx, estadisticas.desgloseOpciones.length) }))"
            :totalMuestras="estadisticas.total"
          />
          <div
            v-for="opc in estadisticas.desgloseOpciones"
            v-show="tipoGraficoEfectivo !== 'pastel'"
            :key="opc.id"
            class="space-y-1"
          >
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[70%]">
                {{ opc.texto }}
              </span>
              <span class="font-mono font-bold text-[10px]" :class="opc.esAlerta && opc.conteo > 0 ? 'text-rose-500' : 'text-slate-600 dark:text-slate-400'">
                {{ opc.conteo }} ({{ opc.porcentaje }}%)
              </span>
            </div>
            
            <!-- Barra de progreso -->
            <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="opc.esAlerta ? 'bg-rose-500' : 'bg-gradient-to-r from-sky-500 to-indigo-500'"
                :style="{ width: `${opc.porcentaje}%` }"
              />
            </div>
          </div>
        </div>

        <!-- Caso 2: Preguntas Abiertas / Texto Libre con Análisis Cualitativo y Citas -->
        <div
          v-else-if="pregunta.tipo === 'texto' && respuestasAbiertasPregunta.length > 0"
          class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-3"
        >
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <Sparkles class="w-4 h-4 text-sky-500" />
              <span class="text-xs font-black text-slate-900 dark:text-white">
                Análisis Cualitativo de Comentarios
              </span>
              <span
                :class="[
                  'text-[9px] px-2 py-0.5 rounded-full font-mono font-bold',
                  analisisPreguntaAbierta.sentimientoPredominante === 'Crítico'
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40'
                    : analisisPreguntaAbierta.sentimientoPredominante === 'Favorable'
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                ]"
              >
                {{ analisisPreguntaAbierta.sentimientoPredominante }}
              </span>
            </div>

            <!-- Botón Examinar Respuestas Abiertas -->
            <button
              type="button"
              @click.stop="comentariosAbiertosVisibles = !comentariosAbiertosVisibles"
              class="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 hover:bg-sky-500 hover:text-white text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow-2xs"
            >
              <MessageSquare class="w-3 h-3 text-sky-500" />
              <span>{{ comentariosAbiertosVisibles ? 'Ocultar comentarios' : `Examinar comentarios (${respuestasAbiertasPregunta.length})` }}</span>
            </button>
          </div>

          <!-- Síntesis específica de lo que pasa en los comentarios -->
          <p class="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed font-medium bg-white/70 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
            {{ analisisPreguntaAbierta.resumen }}
          </p>

          <!-- Problem tags -->
          <div
            v-if="analisisPreguntaAbierta.problemasPrincipales && analisisPreguntaAbierta.problemasPrincipales.length > 0"
            class="flex flex-wrap gap-1.5"
          >
            <span
              v-for="(prob, pIdx) in analisisPreguntaAbierta.problemasPrincipales"
              :key="pIdx"
              class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] text-slate-600 dark:text-slate-400 font-semibold flex items-center gap-1"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
              {{ prob }}
            </span>
          </div>

          <!-- Comentarios textuales revelados bajo demanda -->
          <div v-if="comentariosAbiertosVisibles" class="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 animate-fade-in">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <MessageSquare class="w-3 h-3 text-sky-500" /> Respuestas textuales recibidas:
            </span>
            <div class="space-y-1 max-h-48 overflow-y-auto pr-1">
              <p
                v-for="(com, cIdx) in respuestasAbiertasPregunta"
                :key="cIdx"
                class="text-[11px] text-slate-800 dark:text-slate-200 italic pl-2.5 border-l-2 border-sky-400 dark:border-sky-500 py-1 bg-white/60 dark:bg-slate-900/40 rounded-r-lg"
              >
                "{{ com }}"
              </p>
            </div>
          </div>
        </div>

        <!-- Sin respuestas registradas -->
        <div
          v-else
          class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/60 dark:border-slate-800 text-center text-xs text-slate-400"
        >
          {{ pregunta.tipo === 'texto' ? 'Aún no se han registrado respuestas de texto para esta pregunta abierta en la base de datos PostgreSQL.' : 'Aún no se han registrado respuestas anónimas para esta pregunta en la base de datos PostgreSQL.' }}
        </div>
      </div>
    </Transition>

  </div>
</template>
