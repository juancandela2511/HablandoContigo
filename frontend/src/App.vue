<!--
  ============================================================================
  COMPONENTE RAÍZ DE LA APLICACIÓN (src/App.vue)
  ============================================================================

  ¿QUÉ ES Y QUÉ HACE?
  Es el componente raíz contenedor ("Application Shell") de todo el árbol de
  vistas de Vue 3.5. Orquesta las capas globales flotantes (Menú administrativo,
  Toasts, Ventana de Notificaciones, Buscador Spotlight Ctrl+K, Copiloto IA
  Ollama, Modal de Inactividad, Contenedor de Errores e Insignia de Versión) y
  renderiza la vista activa mediante `<router-view />`.

  ¿CÓMO FUNCIONA?
  - Observa `estaAutenticado` desde `useAutenticacion()` para activar o detener
    automáticamente el temporizador de vigilancia de sesión (`useSesionSegura()`).
  - Calcula `ocultarMenuLateral` en función de la ruta activa (`useRoute()`)
    para ocultar el menú administrativo y el Copiloto IA cuando un colaborador
    está respondiendo una encuesta anónima (`/responder/:id` o `/encuesta/:id`).
  - Aplica transiciones suaves de color de fondo para modo claro (`html.light`)
    y modo oscuro (`html.dark`).

  DEPENDENCIAS:
  - `vue` (`computed`, `onMounted`, `onUnmounted`, `watch`)
  - `vue-router` (`useRoute`, `<router-view />`)
  - `@/Almacenes/useAutenticacion` y `@/Almacenes/useSesionSegura`

  CONEXIONES CON OTROS MÓDULOS:
  - `Menu.vue`, `NotificacionesFlotante.vue`, `ToastNotificaciones.vue`,
    `ModalInactividad.vue`, `ContenedorError.vue`, `CopilotoAdminFlotante.vue`,
    `InsigniaVersionApp.vue`, `SpotlightModal.vue`, `src/router/index.ts` y `src/main.ts`.

  NOTAS PARA DESARROLLADORES:
  - Cualquier modal o widget que deba estar disponible en todas las pantallas
    sin desmontarse al cambiar de ruta debe registrarse aquí.
-->

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAutenticacion } from '@/Almacenes/useAutenticacion'
import { useSesionSegura } from '@/Almacenes/useSesionSegura'
import Menu from './componentes/Comunes/Menu.vue'
import NotificacionesFlotante from './componentes/Notificaciones/NotificacionesFlotante.vue'
import ToastNotificaciones from './componentes/Comunes/ToastNotificaciones.vue'
import ModalInactividad from './componentes/Comunes/ModalInactividad.vue'
import ContenedorError from './componentes/Errores/ContenedorError.vue'
import CopilotoAdminFlotante from './componentes/AsistenteOllama/CopilotoAdminFlotante.vue'
import InsigniaVersionApp from './componentes/Comunes/InsigniaVersionApp.vue'
import SpotlightModal from './componentes/Comunes/SpotlightModal.vue'

const rutaActual = useRoute()
const { estaAutenticado } = useAutenticacion()
const { iniciarVigilancia, detenerVigilancia } = useSesionSegura()

onMounted(() => {
  if (estaAutenticado.value) {
    iniciarVigilancia()
  }
})

onUnmounted(() => {
  detenerVigilancia()
})

watch(estaAutenticado, (autenticado) => {
  if (autenticado) {
    iniciarVigilancia()
  } else {
    detenerVigilancia()
  }
})

const ocultarMenuLateral = computed(() => {
  return rutaActual.name === 'ResponderEncuesta' || 
         rutaActual.path.startsWith('/responder') || 
         rutaActual.path.startsWith('/encuesta')
})
</script>

<template>
  <div class="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 relative transition-colors duration-300">
    <!-- Sistema de Toasts globales -->
    <ToastNotificaciones />

    <!-- Menú posicionado en la esquina superior izquierda (Solo administradores autenticados) -->
    <Menu v-if="estaAutenticado && !ocultarMenuLateral" />

    <!-- Sub-ventana Flotante y Arrastrable de Notificaciones (Solo autenticados) -->
    <NotificacionesFlotante v-if="estaAutenticado" />

    <!-- Buscador Rápido Global Spotlight (Ctrl+K / Botón Buscar) -->
    <SpotlightModal />

    <!-- Copiloto y Mini-Notificaciones de Sugerencias Ollama IA (Solo administradores) -->
    <CopilotoAdminFlotante v-if="estaAutenticado && !ocultarMenuLateral" />

    <!-- Modal de inactividad: pregunta si continuar o cerrar sesión -->
    <ModalInactividad v-if="estaAutenticado" />

    <!-- Contenedor Global de Errores y Cumplimiento Legal (Modal o Vista) -->
    <ContenedorError />

    <!-- Contenedor principal de vistas dinámicas -->
    <main class="w-full min-h-screen">
      <router-view />
    </main>

    <!-- Indicador de Versión Flotante en la Esquina Inferior Derecha -->
    <InsigniaVersionApp />
  </div>
</template>


<style>
/* Estilos globales y efectos de iluminación */
html {
  transition: background-color 0.3s ease, color 0.3s ease;
}

html.dark {
  background-color: #0b0f19;
  color: #f8fafc;
}

html.light {
  background-color: #f8fafc;
  color: #0f172a;
}
</style>