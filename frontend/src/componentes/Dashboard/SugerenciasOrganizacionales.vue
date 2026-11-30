<!--
  ============================================================================
  ANÁLISIS DE PUNTOS DE LA EMPRESA & SUGERENCIAS (SugerenciasOrganizacionales.vue)
  ============================================================================
  Muestra los puntos clave de la empresa (Económico, Tecnología, Infraestructura,
  Cultura) con diseño limpio y directo, simulador de reducción de burnout y
  acceso directo a ModalVincularPreguntasSugerencias.vue.
-->

<script setup lang="ts">
import { ref, computed } from 'vue'
import { Lightbulb, Link2, Cpu, Building2, DollarSign, Smile, Sparkles, TrendingDown } from 'lucide-vue-next'
import { useSugerenciasOrganizacionales } from '@/Almacenes/useSugerenciasOrganizacionales'
import ModalVincularPreguntasSugerencias from './ModalVincularPreguntasSugerencias.vue'

const { sugerenciasConMetricas, totalPreguntasVinculadas } = useSugerenciasOrganizacionales()
const mostrarModalVinculacion = ref(false)

const mapaIconosSugerencias: Record<string, any> = {
  Cpu,
  Building2,
  DollarSign,
  Smile,
  Lightbulb
}

const reduccionBurnoutEstimada = computed(() => {
  const vinculadas = totalPreguntasVinculadas.value
  const conDatos = sugerenciasConMetricas.value.filter(s => s.cantidad > 0).length
  return Math.min(42, Math.max(12, vinculadas * 3 + conDatos * 5))
})
</script>

<template>
  <div class="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-5 text-left font-['Poppins',sans-serif] h-full flex flex-col justify-between">
    <div class="space-y-4">
      <!-- Encabezado y botón de vinculación -->
      <div class="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <Lightbulb class="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
              Sugerencias Organizacionales
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Focos estratégicos y planes de acción vinculados
            </p>
          </div>
        </div>

        <button
          type="button"
          @click="mostrarModalVinculacion = true"
          class="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
          title="Vincular preguntas a sugerencias"
        >
          <Link2 class="w-3.5 h-3.5" />
          <span>Vincular ({{ totalPreguntasVinculadas }})</span>
        </button>
      </div>

      <!-- Tarjetas de dimensiones organizacionales -->
      <div class="space-y-3">
        <div
          v-for="item in sugerenciasConMetricas"
          :key="item.id"
          class="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2 transition-all hover:border-slate-300 dark:hover:border-slate-700"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <div
                class="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                :style="{ backgroundColor: `${item.color}18`, color: item.color }"
              >
                <component :is="mapaIconosSugerencias[item.icono] || Lightbulb" class="w-4 h-4" />
              </div>
              <span class="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {{ item.categoria }}
              </span>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <span class="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {{ item.cantidad }} menciones
              </span>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-mono font-black"
                :style="{ backgroundColor: `${item.color}20`, color: item.color }"
              >
                {{ item.porcentaje }}%
              </span>
            </div>
          </div>

          <!-- Barra de impacto -->
          <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              class="h-full rounded-full transition-all duration-500"
              :style="{ width: `${Math.max(item.porcentaje, item.cantidad > 0 ? 6 : 0)}%`, backgroundColor: item.color }"
            />
          </div>

          <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
            <strong class="text-slate-800 dark:text-slate-200">Plan sugerido:</strong> {{ item.accionSugerida }}
          </p>
        </div>
      </div>
    </div>

    <!-- Simulador de Reducción de Burnout -->
    <div class="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-sky-500/10 border border-emerald-500/20 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <TrendingDown class="w-4 h-4" />
        </div>
        <div>
          <p class="text-[11px] font-bold text-slate-900 dark:text-white flex items-center gap-1">
            <span>Proyección de Mitigación de Fatiga</span>
            <Sparkles class="w-3 h-3 text-amber-500" />
          </p>
          <p class="text-[10px] text-slate-500 dark:text-slate-400">
            Impacto estimado al ejecutar los planes activos
          </p>
        </div>
      </div>
      <span class="text-base font-black font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
        -{{ reduccionBurnoutEstimada }}%
      </span>
    </div>

    <!-- Modal para vincular preguntas -->
    <ModalVincularPreguntasSugerencias
      :abierto="mostrarModalVinculacion"
      @cerrar="mostrarModalVinculacion = false"
    />
  </div>
</template>
