<!--
  Propósito: capturar una firma manuscrita (dibujada en canvas) o subir una firma
  digital (imagen PNG/JPG/WebP/SVG) antes de autorizar una exportación.
  Conexiones: `ModalExportarInforme.vue` abre el modal y recibe la imagen en Base64
  mediante el evento `confirmar`; no realiza llamadas remotas.
-->
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Check, Eraser, PenTool, Upload, X, Image as ImageIcon } from 'lucide-vue-next'

const props = defineProps<{ abierto: boolean }>()
const emit = defineEmits<{
  (evento: 'cerrar'): void
  (evento: 'confirmar', firmaDataUrl: string): void
}>()

const modoFirma = ref<'dibujar' | 'subir'>('dibujar')
const canvasRef = ref<HTMLCanvasElement | null>(null)
const inputArchivoRef = ref<HTMLInputElement | null>(null)

const dibujando = ref(false)
const tieneTrazo = ref(false)
const firmaSubidaUrl = ref<string>('')
const nombreArchivoSubido = ref<string>('')
const errorSubida = ref<string>('')

const firmaLista = computed(() => {
  return modoFirma.value === 'dibujar' ? tieneTrazo.value : Boolean(firmaSubidaUrl.value)
})

function prepararCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  const ratio = window.devicePixelRatio || 1
  canvas.width = rect.width * ratio
  canvas.height = rect.height * ratio
  const contexto = canvas.getContext('2d')
  if (!contexto) return
  contexto.scale(ratio, ratio)
  contexto.lineWidth = 2.2
  contexto.lineCap = 'round'
  contexto.lineJoin = 'round'
  contexto.strokeStyle = '#0f172a'
  contexto.fillStyle = '#ffffff'
  contexto.fillRect(0, 0, rect.width, rect.height)
}

function punto(evento: PointerEvent) {
  const canvas = canvasRef.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  return { x: evento.clientX - rect.left, y: evento.clientY - rect.top }
}

function comenzar(evento: PointerEvent) {
  const canvas = canvasRef.value
  const contexto = canvas?.getContext('2d')
  const posicion = punto(evento)
  if (!contexto || !posicion) return
  canvas?.setPointerCapture(evento.pointerId)
  contexto.beginPath()
  contexto.moveTo(posicion.x, posicion.y)
  dibujando.value = true
  tieneTrazo.value = true
}

function dibujar(evento: PointerEvent) {
  if (!dibujando.value) return
  const contexto = canvasRef.value?.getContext('2d')
  const posicion = punto(evento)
  if (!contexto || !posicion) return
  contexto.lineTo(posicion.x, posicion.y)
  contexto.stroke()
}

function terminar() {
  dibujando.value = false
}

function limpiar() {
  if (modoFirma.value === 'dibujar') {
    prepararCanvas()
    tieneTrazo.value = false
  } else {
    firmaSubidaUrl.value = ''
    nombreArchivoSubido.value = ''
    errorSubida.value = ''
    if (inputArchivoRef.value) inputArchivoRef.value.value = ''
  }
}

function cambiarModo(nuevoModo: 'dibujar' | 'subir') {
  modoFirma.value = nuevoModo
  errorSubida.value = ''
  if (nuevoModo === 'dibujar') {
    nextTick(() => {
      if (!tieneTrazo.value) prepararCanvas()
    })
  }
}

function procesarArchivoFirma(archivo: File | null | undefined) {
  errorSubida.value = ''
  if (!archivo) return
  if (!archivo.type.startsWith('image/')) {
    errorSubida.value = 'Selecciona una imagen válida (PNG, JPG, WebP o SVG).'
    return
  }
  if (archivo.size > 5 * 1024 * 1024) {
    errorSubida.value = 'La imagen de la firma no debe superar 5 MB.'
    return
  }
  const lector = new FileReader()
  lector.onload = () => {
    const resultado = typeof lector.result === 'string' ? lector.result : ''
    if (resultado) {
      firmaSubidaUrl.value = resultado
      nombreArchivoSubido.value = archivo.name
    }
  }
  lector.onerror = () => {
    errorSubida.value = 'No se pudo leer el archivo seleccionado.'
  }
  lector.readAsDataURL(archivo)
}

function alSeleccionarArchivo(evento: Event) {
  const input = evento.target as HTMLInputElement
  procesarArchivoFirma(input.files?.[0])
}

function alSoltarArchivo(evento: DragEvent) {
  const archivo = evento.dataTransfer?.files?.[0]
  procesarArchivoFirma(archivo)
}

function confirmar() {
  try {
    if (modoFirma.value === 'dibujar') {
      const canvas = canvasRef.value
      if (!canvas || !tieneTrazo.value) return
      emit('confirmar', canvas.toDataURL('image/png'))
    } else {
      if (!firmaSubidaUrl.value) return
      emit('confirmar', firmaSubidaUrl.value)
    }
  } catch (error) {
    console.warn('[FirmaInformeModal] No se pudo serializar la firma:', error)
  }
}

watch(() => props.abierto, async abierto => {
  if (!abierto) return
  modoFirma.value = 'dibujar'
  tieneTrazo.value = false
  firmaSubidaUrl.value = ''
  nombreArchivoSubido.value = ''
  errorSubida.value = ''
  await nextTick()
  prepararCanvas()
})
</script>

<template>
  <div v-if="abierto" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" @click.self="emit('cerrar')">
    <section class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
      <header class="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">Firma del informe</h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dibuja tu firma manuscrita o sube tu firma digital (PNG/JPG) para incorporarla al documento exportado.
          </p>
        </div>
        <button
          type="button"
          title="Cerrar"
          class="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          @click="emit('cerrar')"
        >
          <X class="h-4 w-4" />
        </button>
      </header>

      <!-- Selector de modo: Dibujar vs Subir Digital -->
      <div class="mb-4 grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
        <button
          type="button"
          @click="cambiarModo('dibujar')"
          :class="[
            'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
            modoFirma === 'dibujar'
              ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          ]"
        >
          <PenTool class="w-3.5 h-3.5" />
          <span>Dibujar firma</span>
        </button>
        <button
          type="button"
          @click="cambiarModo('subir')"
          :class="[
            'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
            modoFirma === 'subir'
              ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          ]"
        >
          <Upload class="w-3.5 h-3.5" />
          <span>Subir firma digital</span>
        </button>
      </div>

      <!-- MODO 1: DIBUJAR EN CANVAS -->
      <div v-show="modoFirma === 'dibujar'" class="space-y-2">
        <canvas
          ref="canvasRef"
          class="h-44 w-full touch-none rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white cursor-crosshair"
          @pointerdown="comenzar"
          @pointermove="dibujar"
          @pointerup="terminar"
          @pointerleave="terminar"
        />
        <p class="text-[11px] text-slate-400 text-center">
          Usa el mouse o el dedo para trazar tu firma dentro del recuadro blanco.
        </p>
      </div>

      <!-- MODO 2: SUBIR FIRMA DIGITAL -->
      <div v-show="modoFirma === 'subir'" class="space-y-2">
        <input
          ref="inputArchivoRef"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          class="hidden"
          @change="alSeleccionarArchivo"
        />

        <div
          v-if="!firmaSubidaUrl"
          @click="inputArchivoRef?.click()"
          @dragover.prevent
          @drop.prevent="alSoltarArchivo"
          class="h-44 w-full rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-sky-500 transition-colors flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer"
        >
          <div class="w-10 h-10 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Upload class="w-5 h-5" />
          </div>
          <div class="text-xs font-bold text-slate-700 dark:text-slate-200">
            Haz clic o arrastra aquí tu firma digital
          </div>
          <div class="text-[11px] text-slate-400">
            Formatos recomendados: PNG con fondo transparente, JPG, WebP o SVG (máx. 5 MB)
          </div>
        </div>

        <div
          v-else
          class="h-44 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 flex flex-col items-center justify-center gap-2 relative"
        >
          <img
            :src="firmaSubidaUrl"
            alt="Vista previa de firma digital"
            class="max-h-28 max-w-full object-contain"
          />
          <div class="flex items-center gap-2 text-[11px] text-slate-500">
            <ImageIcon class="w-3.5 h-3.5 text-emerald-500" />
            <span class="truncate max-w-[260px] font-medium">{{ nombreArchivoSubido }}</span>
            <button
              type="button"
              class="text-sky-600 hover:underline font-bold cursor-pointer"
              @click="inputArchivoRef?.click()"
            >
              Cambiar
            </button>
          </div>
        </div>

        <p v-if="errorSubida" class="text-xs text-rose-500 font-semibold">
          {{ errorSubida }}
        </p>
      </div>

      <footer class="mt-5 flex justify-end gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          @click="limpiar"
        >
          <Eraser class="h-4 w-4" />
          <span>Limpiar</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
          :disabled="!firmaLista"
          @click="confirmar"
        >
          <Check class="h-4 w-4" />
          <span>Continuar</span>
        </button>
      </footer>
    </section>
  </div>
</template>
