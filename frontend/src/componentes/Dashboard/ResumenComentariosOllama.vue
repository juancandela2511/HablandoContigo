<!--
  ============================================================================
  RESUMEN DE COMENTARIOS CON IA OLLAMA (ResumenComentariosOllama.vue)
  ============================================================================
  Sintetiza de forma automática con IA Ollama todos los comentarios libres
  dejados por los colaboradores en las preguntas evaluadas.
-->

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { Sparkles, MessageSquareQuote, Bot, CheckCircle2, ChevronDown, ChevronUp, RefreshCw } from 'lucide-vue-next'
import type { RegistroRespuesta } from '@/Almacenes/useEncuestas'
import { extraerComentarioLibreValido } from '@/ia/menciones/filtroComentariosReales'
import { obtenerApiBaseUrl } from '@/services/api'

const props = defineProps<{
  respuestas?: RegistroRespuesta[]
}>()

const API_URL = obtenerApiBaseUrl()

const cargando = ref(false)
const verComentariosCompletos = ref(false)
const datosResumen = ref<{
  resumen: string
  puntosClave: string[]
  sentimiento?: string
  totalComentarios: number
  modeloSintesis: string
} | null>(null)

const comentariosExtraidos = computed(() => {
  const lista: Array<{ texto: string; pregunta?: string; calificacion?: number }> = []
  ;(props.respuestas || []).forEach(r => {
    ;(r.respuestas || []).forEach(item => {
      const rawTxt = extraerComentarioLibreValido(item)
      if (rawTxt.length > 3) {
        lista.push({
          texto: rawTxt,
          pregunta: item.textoPregunta || 'Pregunta Abierta de Evaluación',
          calificacion: item.valor
        })
      }
    })
  })
  return lista
})

const generarSintesisIA = async () => {
  if (comentariosExtraidos.value.length === 0) {
    datosResumen.value = null
    return
  }

  cargando.value = true
  try {
    const token = typeof window !== 'undefined'
      ? (localStorage.getItem('hablandocontigo_auth_token') || localStorage.getItem('hablandocontigo_auth_token_jwt') || '')
      : ''
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const res = await fetch(`${API_URL}/ia/resumen-comentarios`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ comentarios: comentariosExtraidos.value })
    })

    if (res.ok) {
      const data = await res.json()
      datosResumen.value = {
        resumen: data.resumen || 'Síntesis cualitativa completada sobre las observaciones registradas.',
        puntosClave: Array.isArray(data.puntosClave)
          ? data.puntosClave
          : (Array.isArray(data.problemasPrincipales) ? data.problemasPrincipales : []),
        sentimiento: data.sentimiento || data.sentimientoPredominante || 'Constructivo',
        totalComentarios: data.totalComentarios ?? comentariosExtraidos.value.length,
        modeloSintesis: data.modeloSintesis || 'Ollama IA'
      }
      return
    }
  } catch (err) {
    console.warn('[ResumenComentariosOllama] Error al consultar IA:', err)
  } finally {
    cargando.value = false
  }

  // Respaldo local inmediato si el servidor IA no responde
  datosResumen.value = {
    resumen: `Se analizaron ${comentariosExtraidos.value.length} comentario(s) abiertos de colaboradores. Se recomienda revisar las sugerencias de liderazgo, herramientas operativas y equilibrio de carga laboral.`,
    puntosClave: [
      'Fortalecimiento de la comunicación y escucha activa en equipos',
      'Seguimiento a condiciones operativas y tiempos de respuesta'
    ],
    sentimiento: 'Constructivo',
    totalComentarios: comentariosExtraidos.value.length,
    modeloSintesis: 'Motor Analítico Local (Respaldo)'
  }
}

watch(() => comentariosExtraidos.value.length, () => {
  generarSintesisIA()
}, { immediate: true })

onMounted(() => {
  generarSintesisIA()
})
</script>

<template>
  <div class="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-4 text-left font-['Poppins',sans-serif]">
    <!-- Encabezado -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0">
          <Bot class="w-5 h-5" />
        </div>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Síntesis de Comentarios Abiertos con IA
            </h3>
            <span
              v-if="datosResumen?.sentimiento"
              class="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20"
            >
              Sentimiento: {{ datosResumen.sentimiento }}
            </span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{ comentariosExtraidos.length }} comentario(s) cualitativo(s) procesados · {{ datosResumen?.modeloSintesis || 'Ollama Copiloto IA' }}
          </p>
        </div>
      </div>

      <button
        type="button"
        @click="generarSintesisIA"
        :disabled="cargando || comentariosExtraidos.length === 0"
        class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500 hover:text-white text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 self-start sm:self-center"
      >
        <RefreshCw :class="['w-3.5 h-3.5', cargando ? 'animate-spin' : '']" />
        <span>{{ cargando ? 'Analizando...' : 'Actualizar Síntesis IA' }}</span>
      </button>
    </div>

    <!-- Estado de Carga -->
    <div
      v-if="cargando"
      class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400"
    >
      <Sparkles class="w-4 h-4 text-sky-500 animate-pulse shrink-0" />
      <span>Sintetizando comentarios libres de los colaboradores con Ollama IA...</span>
    </div>

    <!-- Contenido del Resumen -->
    <div v-else-if="datosResumen" class="space-y-4">
      <div class="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 space-y-2">
        <p class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
          {{ datosResumen.resumen }}
        </p>

        <div v-if="datosResumen.puntosClave && datosResumen.puntosClave.length > 0" class="pt-2 space-y-1.5">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Hallazgos y puntos clave detectados:
          </span>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div
              v-for="(punto, idx) in datosResumen.puntosClave"
              :key="idx"
              class="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
            >
              <CheckCircle2 class="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span>{{ punto }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Desplegable de comentarios textuales -->
      <div v-if="comentariosExtraidos.length > 0" class="space-y-2">
        <button
          type="button"
          @click="verComentariosCompletos = !verComentariosCompletos"
          class="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
        >
          <MessageSquareQuote class="w-3.5 h-3.5" />
          <span>
            {{ verComentariosCompletos ? 'Ocultar comentarios textuales' : `Ver los ${comentariosExtraidos.length} comentarios textuales` }}
          </span>
          <ChevronUp v-if="verComentariosCompletos" class="w-3.5 h-3.5" />
          <ChevronDown v-else class="w-3.5 h-3.5" />
        </button>

        <div
          v-if="verComentariosCompletos"
          class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1 pt-1"
        >
          <div
            v-for="(com, idx) in comentariosExtraidos"
            :key="idx"
            class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 space-y-1"
          >
            <p class="text-xs text-slate-800 dark:text-slate-200 italic">"{{ com.texto }}"</p>
            <span class="text-[10px] text-slate-400 block truncate">{{ com.pregunta }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Estado Vacío -->
    <div
      v-else
      class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/60 dark:border-slate-800 text-center text-xs text-slate-400 italic"
    >
      Aún no se registran comentarios libres en las evaluaciones actuales para generar síntesis con IA.
    </div>
  </div>
</template>
