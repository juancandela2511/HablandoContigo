/**
 * ============================================================================
 * CONFIGURACIÓN DEL SERVIDOR Y EMPAQUETADOR VITE 8 (frontend/vite.config.ts)
 * ============================================================================
 *
 * ¿QUÉ ES Y QUÉ HACE?
 * Define la configuración principal del entorno de compilación y servidor de
 * desarrollo Vite 8 para el frontend Vue 3.5 de HablandoContigo.
 *
 * ¿CÓMO FUNCIONA?
 * - Levanta el servidor de desarrollo en el puerto 5173 (`server.port: 5173`).
 * - Configura un proxy inverso para la ruta `/api` hacia `http://127.0.0.1:3001`
 *   con manejo resiliente de errores `ECONNREFUSED` (devuelve un JSON HTTP 503
 *   limpio cuando el backend local está apagado).
 * - Registra los plugins de Vue 3, Vue DevTools (solo fuera de producción) y
 *   Tailwind CSS v4.
 * - Define el alias `@` apuntando a `./src`.
 * - En `build.rollupOptions.output.manualChunks`, separa las librerías pesadas
 *   (`three`, `lucide-vue-next`, `d3-geo`, `vue-router`, `vue`) en chunks
 *   dedicados compatibles con el motor Rolldown de Vite 8.
 *
 * DEPENDENCIAS:
 * - `node:url` (`fileURLToPath`, `URL`)
 * - `vite` (`defineConfig`)
 * - `@vitejs/plugin-vue`
 * - `vite-plugin-vue-devtools`
 * - `@tailwindcss/vite`
 *
 * CONEXIONES CON OTROS MÓDULOS:
 * - Redirige todas las llamadas de `src/services/api.ts` (`/api/*`) hacia el
 *   servidor Express local en el puerto 3001.
 * - Resuelve todas las importaciones `@/...` utilizadas en `src/`.
 *
 * NOTAS PARA DESARROLLADORES:
 * - Al clonar el proyecto, si el backend local corre en un puerto distinto al
 *   3001, actualiza `server.proxy['/api'].target` o define `VITE_API_URL` en `.env`.
 * - En Vite 8 (Rolldown), `manualChunks` debe mantenerse como función `(id: string)`
 *   y nunca como objeto estático.
 */

import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  base: '/',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            if ((err as any).code === 'ECONNREFUSED') {
              console.warn('[vite proxy] Backend fuera de línea en http://127.0.0.1:3001. Inicia el servidor backend con "cd backend && npm run dev" o con Docker.')
            }
            if (res && 'writeHead' in res && !(res as any).headersSent) {
              ;(res as any).writeHead(503, { 'Content-Type': 'application/json' })
              ;(res as any).end(JSON.stringify({ ok: false, error: 'Backend no disponible en el puerto 3001.' }))
            }
          })
        }
      }
    }
  },
  plugins: [
    vue(),
    // DevTools solo en desarrollo — NO en el bundle de producción
    ...(mode !== 'production' ? [vueDevTools()] : []),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  build: {
    // Reducir el umbral de aviso de chunks (por defecto 500 KB)
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Separar librerías pesadas en chunks individuales para caché de largo plazo.
        // Rolldown (Vite 8) requiere manualChunks como función, no como objeto.
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'vendor-three'
          if (id.includes('node_modules/lucide-vue-next')) return 'vendor-lucide'
          if (id.includes('node_modules/d3-geo')) return 'vendor-d3'
          if (id.includes('node_modules/vue-router')) return 'vendor-vue-router'
          if (id.includes('node_modules/vue/')) return 'vendor-vue'
        }
      }
    }
  }
}))