<!--
  ============================================================================
  BUSCADOR RÁPIDO GLOBAL SPOTLIGHT (SpotlightModal.vue)
  ============================================================================
  Modal interactivo de búsqueda y navegación rápida (Ctrl+K / ⌘K) que permite
  saltar a secciones del Dashboard, Proyectos, Configuración, Encuesta Activa
  y filtrar encuestas o preguntas en tiempo real.
-->

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import {
  Search,
  LayoutDashboard,
  FolderOpen,
  Settings,
  ClipboardCheck,
  ShieldAlert,
  HelpCircle,
  ArrowRight,
  X,
  Sparkles
} from 'lucide-vue-next'
import { useHighlight } from '@/Almacenes/useHighlight'
import { useEncuestas } from '@/Almacenes/useEncuestas'

const { spotlightAbierto, abrirSpotlight, cerrarSpotlight, navegarYResaltar } = useHighlight()
const { encuestas } = useEncuestas()

const consulta = ref('')
const inputBusquedaRef = ref<HTMLInputElement | null>(null)

interface ItemSpotlight {
  id: string
  titulo: string
  subtitulo: string
  categoria: 'Navegación Rápida' | 'Proyectos y Encuestas' | 'Preguntas del Cuestionario'
  ruta: string
  idDom?: string
  icono: any
}

const accesosRapidos: ItemSpotlight[] = [
  {
    id: 'nav-dashboard',
    titulo: 'Dashboard Ejecutivo de Clima',
    subtitulo: 'Estadísticas generales, gauge de salud, eNPS y participación',
    categoria: 'Navegación Rápida',
    ruta: '/dashboard',
    icono: LayoutDashboard
  },
  {
    id: 'nav-proyectos',
    titulo: 'Gestión de Proyectos y Encuestas',
    subtitulo: 'Editar preguntas, bloques, alertas y publicar cuestionarios',
    categoria: 'Navegación Rápida',
    ruta: '/proyectos',
    icono: FolderOpen
  },
  {
    id: 'nav-encuesta-activa',
    titulo: 'Responder Encuesta Activa',
    subtitulo: 'Abrir interfaz interactiva de evaluación para colaboradores',
    categoria: 'Navegación Rápida',
    ruta: '/responder/enc-001',
    icono: ClipboardCheck
  },
  {
    id: 'nav-configuracion',
    titulo: 'Configuración y Perfil de Cuenta',
    subtitulo: 'Administrar foto de perfil, permisos RBAC y seguridad',
    categoria: 'Navegación Rápida',
    ruta: '/configuracion',
    icono: Settings
  },
  {
    id: 'nav-alertas',
    titulo: 'Centro de Alertas de Convivencia',
    subtitulo: 'Inspeccionar casos críticos y alertas psicosociales detectadas',
    categoria: 'Navegación Rápida',
    ruta: '/dashboard?seccion=alertas',
    idDom: 'seccion-alertas-feed',
    icono: ShieldAlert
  }
]

const resultadosFiltrados = computed<ItemSpotlight[]>(() => {
  const q = consulta.value.trim().toLowerCase()
  const itemsProyectos: ItemSpotlight[] = (encuestas.value || []).map(enc => ({
    id: `enc-${enc.id}`,
    titulo: enc.titulo,
    subtitulo: `Proyecto · ${enc.departamento || 'General'} (${enc.preguntas?.length || 0} preguntas)`,
    categoria: 'Proyectos y Encuestas',
    ruta: '/proyectos',
    icono: FolderOpen
  }))

  const itemsPreguntas: ItemSpotlight[] = []
  ;(encuestas.value || []).forEach(enc => {
    ;(enc.preguntas || []).slice(0, 40).forEach((preg, idx) => {
      itemsPreguntas.push({
        id: `preg-${enc.id}-${preg.id}`,
        titulo: `${idx + 1}. ${preg.texto}`,
        subtitulo: `${preg.categoria || 'Clima'} · ${enc.titulo}`,
        categoria: 'Preguntas del Cuestionario',
        ruta: '/proyectos',
        idDom: `pregunta-${preg.id}`,
        icono: HelpCircle
      })
    })
  })

  const todos = [...accesosRapidos, ...itemsProyectos, ...itemsPreguntas]
  if (!q) {
    return [...accesosRapidos, ...itemsProyectos.slice(0, 3), ...itemsPreguntas.slice(0, 4)]
  }

  return todos
    .filter(
      item =>
        item.titulo.toLowerCase().includes(q) ||
        item.subtitulo.toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
    )
    .slice(0, 15)
})

const seleccionarItem = (item: ItemSpotlight) => {
  consulta.value = ''
  navegarYResaltar(item.ruta, item.idDom)
}

const manejarAtajoTeclado = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (spotlightAbierto.value) {
      cerrarSpotlight()
    } else {
      abrirSpotlight()
    }
  } else if (e.key === 'Escape' && spotlightAbierto.value) {
    cerrarSpotlight()
  }
}

watch(spotlightAbierto, async (abierto) => {
  if (abierto) {
    consulta.value = ''
    await nextTick()
    inputBusquedaRef.value?.focus()
  }
})

onMounted(() => {
  window.addEventListener('keydown', manejarAtajoTeclado)
})

onUnmounted(() => {
  window.removeEventListener('keydown', manejarAtajoTeclado)
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="spotlightAbierto"
        class="fixed inset-0 z-[9999] flex items-start justify-center pt-16 sm:pt-24 p-4 bg-slate-950/75 backdrop-blur-md font-['Poppins',sans-serif]"
        @click.self="cerrarSpotlight"
      >
        <div class="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-left">
          <!-- Barra de entrada -->
          <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50/60 dark:bg-slate-950/50">
            <Search class="w-5 h-5 text-sky-500 shrink-0" />
            <input
              ref="inputBusquedaRef"
              v-model="consulta"
              type="text"
              placeholder="Buscar vistas, encuestas, preguntas o métricas... (Esc para salir)"
              class="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              @click="cerrarSpotlight"
              class="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Cerrar buscador"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <!-- Lista de resultados -->
          <div class="max-h-96 overflow-y-auto p-3 space-y-1.5">
            <div
              v-if="resultadosFiltrados.length === 0"
              class="p-8 text-center text-xs text-slate-400 space-y-1"
            >
              <Sparkles class="w-6 h-6 mx-auto text-slate-400 opacity-50 mb-1" />
              <p>No se encontraron resultados para "{{ consulta }}"</p>
            </div>

            <button
              v-for="item in resultadosFiltrados"
              :key="item.id"
              type="button"
              @click="seleccionarItem(item)"
              class="w-full p-3 rounded-2xl hover:bg-sky-50 dark:hover:bg-slate-800/80 border border-transparent hover:border-sky-200 dark:hover:border-slate-700 flex items-center justify-between gap-3 transition-all cursor-pointer group text-left"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-sky-500 group-hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 transition-colors">
                  <component :is="item.icono" class="w-4 h-4" />
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <p class="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {{ item.titulo }}
                    </p>
                    <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                      {{ item.categoria }}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {{ item.subtitulo }}
                  </p>
                </div>
              </div>
              <ArrowRight class="w-4 h-4 text-slate-400 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>

          <!-- Pie informativo -->
          <div class="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>Navegación rápida Spotlight</span>
            <span>Atajo: Ctrl+K / ⌘K · Esc para cerrar</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
