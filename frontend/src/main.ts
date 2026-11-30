/**
 * ============================================================================
 * PUNTO DE ENTRADA PRINCIPAL DE LA APLICACIÓN (src/main.ts)
 * ============================================================================
 *
 * ¿QUÉ ES Y QUÉ HACE?
 * Es el archivo de arranque (bootstrap) de la aplicación web Vue 3.5. Instancia
 * la aplicación raíz, sincroniza el tema visual (oscuro o claro) en el elemento
 * `<html>` antes del primer pintado, inyecta el enrutador SPA, configura el
 * manejador global de errores y monta el árbol DOM en `#app`.
 *
 * ¿CÓMO FUNCIONA?
 * 1. Lee el estado reactivo `esOscuro` desde `useTheme()` y aplica la clase
 *    `dark` o `light` en `document.documentElement` para evitar parpadeos (FOUC).
 * 2. Crea la instancia Vue a partir de `App.vue` mediante `createApp(App)`.
 * 3. Registra `aplicacionVue.config.errorHandler` para capturar excepciones de
 *    renderizado o ciclo de vida.
 * 4. Instala `enrutador` (`src/router/index.ts`) y monta la app en `#app`.
 *
 * DEPENDENCIAS:
 * - `vue` (`createApp`)
 * - `./App.vue` (Componente raíz)
 * - `./router` (Instancia de Vue Router 5)
 * - `./Almacenes/useTheme` (Gestor reactivo de modo claro/oscuro)
 * - `./main.css` (Hoja de estilos global con Tailwind CSS 4)
 *
 * CONEXIONES CON OTROS MÓDULOS:
 * - Vinculado con `index.html` (contenedor `<div id="app"></div>`).
 * - Inicializa `App.vue` y toda la jerarquía de rutas definida en `router/index.ts`.
 *
 * NOTAS PARA DESARROLLADORES:
 * - Si necesitas registrar directivas globales o plugins adicionales de Vue,
 *   hazlo antes de la llamada `aplicacionVue.mount('#app')`.
 */

import { createApp } from 'vue'
import App from './App.vue'
import enrutador from './router'
import { useTheme } from './Almacenes/useTheme'
import './main.css'

// ============================================================================
// GESTIÓN DE ERRORES Y ESTADO DE APLICACIÓN
// ============================================================================
// Inicializar el modo oscuro/claro inmediatamente antes de montar
const { esOscuro } = useTheme()
if (esOscuro.value) {
  document.documentElement.classList.add('dark')
  document.documentElement.classList.remove('light')
} else {
  document.documentElement.classList.add('light')
  document.documentElement.classList.remove('dark')
}

const aplicacionVue = createApp(App)

aplicacionVue.config.errorHandler = (err, instance, info) => {
  console.error('[Vue ErrorHandler]:', err, info)
}

aplicacionVue.use(enrutador)
aplicacionVue.mount('#app')
