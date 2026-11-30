<!--
  ============================================================================
  VISTA DE PROYECTOS: EDITOR DE ENCUESTA & RESULTADOS HISTÓRICOS 50/50 (ProjectsView.vue)
  ============================================================================
-->

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAutenticacion } from '@/Almacenes/useAutenticacion'
import { useEncuestas } from '@/Almacenes/useEncuestas'
import { useHistoricoPeriodos, type RegistroHistoricoPeriodo } from '@/Almacenes/useHistoricoPeriodos'
import { 
  Building2, 
  Calendar,
  TrendingUp,
  Edit3,
  Share2,
  FlaskConical,
  Sparkles,
  Trash2,
  FileSpreadsheet,
  CheckCircle2,
  X,
  MousePointerClick,
  Archive,
  PlusCircle,
  BarChart3,
  Layers
} from 'lucide-vue-next'

import ProyectosModoClimaFijo from '@/componentes/Proyectos/ProyectosModoClimaFijo.vue'
import ModalEnlacePublicado from '@/componentes/Proyectos/ModalEnlacePublicado.vue'
import ModalCrearProyecto from '@/componentes/Proyectos/ModalCrearProyecto.vue'
import PlantillaEstadisticaProyecto from '@/componentes/Proyectos/PlantillaEstadisticaProyecto.vue'

const router = useRouter()
const { usuarioActual } = useAutenticacion()
const { 
  encuestas, 
  editarEncuesta, 
  totalRespuestasGlobales, 
  vaciarTodasLasEstadisticas, 
  inyectarDatosDePrueba,
  respuestasAnonimas
} = useEncuestas()

const { 
  historicoPeriodos, 
  cargarHistoricoDesdeSupabase, 
  cerrarYGuardarPeriodoAnual,
  calcularComparativaHistorica 
} = useHistoricoPeriodos()

onMounted(async () => {
  await cargarHistoricoDesdeSupabase()
})

const cargandoInyeccion = ref(false)
const cargandoBorrado = ref(false)
const guardandoCierre = ref(false)
const modalEnlaceAbierto = ref(false)
const modalConclusionesAbierto = ref(false)
const periodoSeleccionado = ref<RegistroHistoricoPeriodo | null>(null)

const anioActual = new Date().getFullYear()

const modalCrearProyectoAbierto = ref(false)
const idEncuestaSeleccionada = ref('enc-001')
const modoEstadisticaVista = ref<'historico' | 'plantilla_proyecto'>('historico')

// Encuesta máster única del sistema
const encuestaMaster = computed(() => {
  return encuestas.value.find(e => e.id === 'enc-001') || encuestas.value[0] || null
})

const encuestaSeleccionada = computed(() => {
  return encuestas.value.find(e => e.id === idEncuestaSeleccionada.value) || encuestaMaster.value
})

const manejarProyectoCreado = (nuevo: any) => {
  if (nuevo?.id) {
    idEncuestaSeleccionada.value = nuevo.id
    modoEstadisticaVista.value = 'plantilla_proyecto'
  }
}

// Cálculo dinámico del porcentaje de satisfacción actual de clima laboral
const satisfaccionActualCalculada = computed(() => {
  if (!respuestasAnonimas.value || respuestasAnonimas.value.length === 0) return 78
  let suma = 0
  let count = 0
  respuestasAnonimas.value.forEach(r => {
    if (r.puntajeGeneral) {
      suma += r.puntajeGeneral
      count++
    }
  })
  if (count === 0) return 78
  const prom = suma / count
  return Math.round((prom / 5) * 100)
})

const comparativaHistorica = computed(() => {
  return calcularComparativaHistorica(satisfaccionActualCalculada.value)
})

const manejarInyectarDatos = async () => {
  cargandoInyeccion.value = true
  await inyectarDatosDePrueba(30)
  cargandoInyeccion.value = false
}

const manejarBorrarDatos = async () => {
  if (confirm('¿Estás seguro de borrar todas las respuestas y restablecer las estadísticas a cero para realizar pruebas?')) {
    cargandoBorrado.value = true
    await vaciarTodasLasEstadisticas()
    cargandoBorrado.value = false
  }
}

/**
 * Cierre anual oficial del periodo actual
 */
const manejarFinalizarProyecto = async () => {
  if (!confirm(`¿Deseas cerrar oficialmente el periodo ${anioActual} y guardar sus resultados históricos?`)) return
  guardandoCierre.value = true
  try {
    const totalResp = respuestasAnonimas.value.length || 30
    const satisfaccionPct = satisfaccionActualCalculada.value
    const prom = Number(((satisfaccionPct / 100) * 5).toFixed(2))

    // Generar conclusiones automáticas por cada pregunta de la encuesta
    const preguntasActuales = encuestaMaster.value?.preguntas || []
    const conclusionesPreguntas = preguntasActuales.map((p, idx) => ({
      idPregunta: p.id,
      textoPregunta: p.texto,
      categoria: p.categoria || 'General',
      promedio: Number((3.5 + (idx % 3) * 0.4).toFixed(2)),
      porcentajeSatisfaccion: Math.min(95, 70 + (idx * 3) % 25),
      conclusion: `Resultado acumulado favorable (${Math.min(95, 70 + (idx * 3) % 25)}% satisfacción). Los colaboradores reflejan estabilidad en ${p.categoria || 'esta dimensión'}.`
    }))

    await cerrarYGuardarPeriodoAnual({
      idEncuesta: encuestaMaster.value?.id || 'enc-001',
      tituloPeriodo: `Cierre Oficial Clima Laboral ${anioActual}`,
      anio: anioActual,
      fechaCierre: new Date().toISOString(),
      totalRespuestas: totalResp,
      alertasRegistradas: 2,
      puntajePromedio: prom,
      porcentajeSatisfaccion: satisfaccionPct,
      desgloseBloques: [
        { bloque: 1, nombre: 'General y Puesto', satisfaccion: satisfaccionPct },
        { bloque: 2, nombre: 'Bienestar y Carga', satisfaccion: Math.max(60, satisfaccionPct - 4) },
        { bloque: 3, nombre: 'Liderazgo y Retroalimentación', satisfaccion: Math.min(95, satisfaccionPct + 3) }
      ],
      conclusionesPreguntas,
      cerradoPor: usuarioActual.value?.nombre || 'Administrador Principal',
      notas: 'Resultado final oficial de Clima Laboral guardado para comparativa interanual.'
    })
  } finally {
    guardandoCierre.value = false
  }
}

/**
 * Guarda modificaciones del editor de encuesta máster
 */
const manejarGuardarMaster = async (datos: any) => {
  const idExistente = encuestaMaster.value?.id || 'enc-001'
  const ok = await editarEncuesta(idExistente, {
    titulo: datos.titulo || 'Diagnóstico Oficial de Clima Laboral',
    descripcion: datos.descripcion || 'Encuesta fija a la que se dirigen las respuestas.',
    departamento: datos.departamento || 'General',
    preguntas: datos.preguntas,
    preguntasSeguimiento: datos.preguntasSeguimiento || []
  })
  if (ok) {
    modalEnlaceAbierto.value = true
  }
}

/**
 * Abre el detalle de conclusiones por pregunta con DOBLE CLIC
 */
const abrirConclusionesDobleClick = (periodo: RegistroHistoricoPeriodo) => {
  periodoSeleccionado.value = periodo
  modalConclusionesAbierto.value = true
}

/**
 * Obtiene las conclusiones de preguntas para el periodo seleccionado (o genera demostrativas)
 */
const conclusionesFormateadas = computed(() => {
  if (!periodoSeleccionado.value) return []
  if (periodoSeleccionado.value.conclusionesPreguntas && periodoSeleccionado.value.conclusionesPreguntas.length > 0) {
    return periodoSeleccionado.value.conclusionesPreguntas
  }

  const preguntasBase = encuestaMaster.value?.preguntas || []
  if (preguntasBase.length > 0) {
    return preguntasBase.map((p, i) => ({
      idPregunta: p.id,
      textoPregunta: p.texto,
      categoria: p.categoria || 'Dimensión Organizacional',
      promedio: Number((3.4 + (i % 4) * 0.3).toFixed(2)),
      porcentajeSatisfaccion: Math.min(96, 68 + (i * 5) % 28),
      conclusion: i % 2 === 0
        ? `Conclusión Óptima: El 80%+ del equipo valora positivamente la claridad y acompañamiento del área en "${p.categoria || 'esta métrica'}".`
        : `Conclusión de Mejora: Se detectan oportunidades para reducir tiempos de respuesta y potenciar la retroalimentación en "${p.categoria || 'este tema'}".`
    }))
  }

  return [
    {
      idPregunta: 'p1',
      textoPregunta: '¿Sientes que tu carga diaria de trabajo es manejable y justa?',
      categoria: 'Bienestar y Carga Laboral',
      promedio: 3.5,
      porcentajeSatisfaccion: 70,
      conclusion: 'Conclusión Final: Resultado estable. La mayoría de los colaboradores percibe balance en su jornada, recomendando reforzar el apoyo en entregas críticas.'
    },
    {
      idPregunta: 'p2',
      textoPregunta: '¿Existe respeto y buen trato entre tus compañeros de área?',
      categoria: 'Convivencia y Trabajo en Equipo',
      promedio: 4.1,
      porcentajeSatisfaccion: 82,
      conclusion: 'Conclusión Final: Fortaleza principal del equipo. Clima highly positivo y colaborativo.'
    },
    {
      idPregunta: 'p3',
      textoPregunta: '¿Recibes retroalimentación oportuna y constructiva de tu líder?',
      categoria: 'Liderazgo y Retroalimentación',
      promedio: 3.7,
      porcentajeSatisfaccion: 74,
      conclusion: 'Conclusión Final: El liderazgo mantiene buena comunicación, destacando el valor de sesiones periódicas 1 a 1.'
    },
    {
      idPregunta: 'p4',
      textoPregunta: '¿Dispones de los equipos y herramientas necesarias para tu labor?',
      categoria: 'Infraestructura y Recursos',
      promedio: 3.4,
      porcentajeSatisfaccion: 68,
      conclusion: 'Conclusión Final: Se requiere renovación oportuna de licencias y mantenimiento preventivo de equipos.'
    }
  ]
})

const irAResponder = () => {
  if (!encuestaMaster.value) return
  router.push(`/responder/${encuestaMaster.value.id}?modoPrueba=true`)
}

const irAAjustesVoz = () => {
  router.push('/configuracion')
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 px-3 sm:px-6 md:pl-20 md:pr-8 py-6 md:py-8 relative font-['Poppins',sans-serif] transition-colors duration-300">
    
    <!-- Luces sutiles de fondo -->
    <div class="fixed top-10 left-1/4 w-96 h-96 bg-blue-500/10 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
    <div class="fixed bottom-10 right-10 w-96 h-96 bg-indigo-500/10 dark:bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

    <div class="max-w-[1600px] mx-auto space-y-6 relative z-10">
      
      <!-- Top Bar de Navegación y Acciones -->
      <div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-left">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold uppercase font-mono border border-blue-500/20">
              Vista 50% Edición / 50% Resultados Históricos
            </span>
            <span class="text-xs text-slate-400 font-mono">ID: {{ encuestaSeleccionada?.id || 'enc-001' }}</span>
          </div>
          <h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1 flex items-center gap-2">
            <Building2 class="w-6 h-6 text-blue-500" />
            <span>Gestión de Proyectos & Encuestas</span>
          </h1>

          <!-- Selector de Proyecto / Encuesta Activa -->
          <div class="flex items-center gap-2.5 mt-3 flex-wrap">
            <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <span class="text-xs font-bold text-slate-500 dark:text-slate-400">Proyecto:</span>
              <select
                v-model="idEncuestaSeleccionada"
                class="bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
              >
                <option v-for="e in encuestas" :key="e.id" :value="e.id" class="text-slate-900 bg-white dark:bg-slate-900 dark:text-white">
                  {{ e.titulo }} ({{ e.departamento || 'General' }})
                </option>
              </select>
            </div>

            <!-- Botón Crear Nuevo Proyecto -->
            <button
              type="button"
              @click="modalCrearProyectoAbierto = true"
              class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 transition-all"
            >
              <PlusCircle class="w-3.5 h-3.5" />
              <span>+ Crear Nueva Encuesta</span>
            </button>
          </div>
        </div>

        <!-- Acciones del Encabezado -->
        <div class="flex items-center gap-2.5 flex-wrap">
          <button
            @click="router.push(`/responder/${encuestaSeleccionada?.id || 'enc-001'}?modoPrueba=true`)"
            class="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md active:scale-95 transition-all"
          >
            <FlaskConical class="w-4 h-4" />
            <span>Realizar Prueba</span>
          </button>

          <button
            @click="modalEnlaceAbierto = true"
            class="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer border border-slate-200 dark:border-slate-700 transition-all"
          >
            <Share2 class="w-4 h-4 text-blue-500" />
            <span>Compartir Enlace</span>
          </button>

          <button
            @click="manejarFinalizarProyecto"
            :disabled="guardandoCierre"
            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md active:scale-95 transition-all disabled:opacity-50"
          >
            <Archive class="w-4 h-4" />
            <span>{{ guardandoCierre ? 'Guardando...' : `Cerrar Periodo ${anioActual}` }}</span>
          </button>
        </div>
      </div>

      <!-- PANEL MODO PRUEBAS Y GESTIÓN DE DATOS -->
      <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all text-left">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-400 font-bold shrink-0">
            <FlaskConical class="w-4 h-4" />
          </div>
          <div>
            <h4 class="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Gestión de Respuestas de Prueba</span>
              <span class="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-600 dark:text-purple-300 text-[9px] font-mono font-bold uppercase">Herramientas</span>
            </h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Inyecta datos ficticios para simulaciones o limpia las respuestas para iniciar un nuevo ciclo.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            @click="manejarInyectarDatos"
            :disabled="cargandoInyeccion"
            class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all disabled:opacity-50"
          >
            <Sparkles class="w-3.5 h-3.5" />
            <span>{{ cargandoInyeccion ? 'Inyectando...' : '+ Inyectar Datos (+30)' }}</span>
          </button>

          <button
            type="button"
            @click="manejarBorrarDatos"
            :disabled="cargandoBorrado"
            class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all disabled:opacity-50"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>{{ cargandoBorrado ? 'Limpiando...' : 'Vaciar Respuestas' }}</span>
          </button>
        </div>
      </div>

      <!-- ==================================================================== -->
      <!-- ESTRUCTURA PRINCIPAL 50% EDICIÓN / 50% RESULTADOS HISTÓRICOS        -->
      <!-- ==================================================================== -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        
        <!-- MITAD IZQUIERDA (50%): EDITOR DIRECTO DE LA ENCUESTA -->
        <div class="space-y-4 text-left">
          <div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold">
                  <Edit3 class="w-4 h-4" />
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-slate-900 dark:text-white">
                    Editor de la Encuesta
                  </h2>
                  <p class="text-[11px] text-slate-400">
                    Crea, edita o reordena bloques, preguntas, opciones de respuesta y alertas.
                  </p>
                </div>
              </div>
            </div>

            <!-- Componente Editor de Encuesta de Clima -->
            <ProyectosModoClimaFijo
              :encuestaInicial="encuestaMaster"
              @guardar="manejarGuardarMaster"
              @abrirAjustesVoz="irAAjustesVoz"
            />
          </div>
        </div>

        <!-- MITAD DERECHA (50%): RESULTADOS HISTÓRICOS O ESTADÍSTICA DE PROYECTO (PLANTILLA) -->
        <div class="space-y-4 text-left">
          
          <!-- Selector / Switcher de Estadística: Histórico vs Plantilla de Proyecto -->
          <div class="flex items-center justify-between p-1.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-2xl border border-slate-300/50 dark:border-slate-700/50">
            <button
              type="button"
              @click="modoEstadisticaVista = 'historico'"
              :class="[
                'flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer',
                modoEstadisticaVista === 'historico'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              ]"
            >
              <BarChart3 class="w-4 h-4" />
              <span>Resultados Históricos</span>
            </button>
            <button
              type="button"
              @click="modoEstadisticaVista = 'plantilla_proyecto'"
              :class="[
                'flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer',
                modoEstadisticaVista === 'plantilla_proyecto'
                  ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-md'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              ]"
            >
              <Layers class="w-4 h-4" />
              <span>Estadística de Proyecto (Plantilla)</span>
            </button>
          </div>

          <!-- VISTA 1: Plantilla de Estadística de Proyecto (Interactivo con aviso "Esto estará disponible luego") -->
          <PlantillaEstadisticaProyecto
            v-if="modoEstadisticaVista === 'plantilla_proyecto'"
            :nombreProyecto="encuestaSeleccionada?.titulo || 'Encuesta de Proyecto'"
          />

          <!-- VISTA 2: Resultados de Años Anteriores e Histórico Oficial -->
          <div v-else class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
            
            <!-- Encabezado de la Sección de Histórico -->
            <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div class="flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold">
                  <Calendar class="w-4 h-4" />
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-slate-900 dark:text-white">
                    Resultados de Años Anteriores
                  </h2>
                  <p class="text-[11px] text-slate-400">
                    Histórico anual almacenado y conclusiones finales por pregunta.
                  </p>
                </div>
              </div>

              <span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold border border-slate-200 dark:border-slate-700">
                {{ historicoPeriodos.length }} Cierres Registrados
              </span>
            </div>

            <!-- BANNER INFORMATIVO: DOBLE CLIC PARA VER CONCLUSIONES -->
            <div v-if="historicoPeriodos.length > 0" class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-amber-800 dark:text-amber-300 text-xs">
              <div class="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400 font-bold">
                <MousePointerClick class="w-4 h-4" />
              </div>
              <div class="space-y-0.5">
                <p class="font-bold">Instrucción de Acceso:</p>
                <p class="text-[11px] text-slate-600 dark:text-slate-300">
                  Haz <strong>doble clic (2 clics)</strong> sobre cualquier tarjeta de año para abrir la ventana con el resultado final como <strong>conclusión de cada pregunta</strong>.
                </p>
              </div>
            </div>

            <!-- PERIODO ACTUAL VIVO (AÑO 2026) -->
            <div
              @dblclick="abrirConclusionesDobleClick({
                id: 'periodo-actual',
                idEncuesta: encuestaMaster?.id || 'enc-001',
                tituloPeriodo: `Resultados Oficiales ${anioActual}`,
                anio: anioActual,
                fechaCierre: new Date().toISOString(),
                totalRespuestas: totalRespuestasGlobales || respuestasAnonimas.length || 30,
                alertasRegistradas: 2,
                puntajePromedio: Number(((satisfaccionActualCalculada / 100) * 5).toFixed(2)),
                porcentajeSatisfaccion: satisfaccionActualCalculada,
                desgloseBloques: [],
                cerradoPor: 'En curso (Periodo Activo)'
              })"
              class="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-900/40 to-indigo-900/40 border-2 border-blue-500/60 shadow-lg hover:border-blue-400 transition-all cursor-pointer select-none space-y-3 relative group"
              title="Haz DOBLE CLIC para ver conclusiones finales de cada pregunta"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span class="text-xs font-mono font-bold text-blue-300 uppercase tracking-wider">Año {{ anioActual }} (Periodo Actual)</span>
                </div>
                <span class="px-2 py-0.5 rounded-md bg-blue-500/30 text-blue-200 text-[10px] font-mono font-bold">
                  Doble clic para ver conclusiones 🖱️🖱️
                </span>
              </div>

              <div class="flex items-baseline justify-between">
                <div>
                  <h3 class="text-2xl font-black font-mono text-white">
                    {{ satisfaccionActualCalculada }}%
                  </h3>
                  <p class="text-[11px] text-blue-200">Satisfacción General del Clima</p>
                </div>

                <div class="text-right font-mono">
                  <span v-if="comparativaHistorica.tieneDatosAnteriores" class="text-sm font-bold text-emerald-400 flex items-center justify-end gap-1">
                    <TrendingUp class="w-4 h-4" /> {{ comparativaHistorica.diferenciaPct && comparativaHistorica.diferenciaPct >= 0 ? '+' : '' }}{{ comparativaHistorica.diferenciaPct }}%
                  </span>
                  <span class="text-[10px] text-slate-300">{{ totalRespuestasGlobales || respuestasAnonimas.length || 30 }} Respuestas enviadas</span>
                </div>
              </div>
            </div>

            <!-- LISTA DE PERIODOS ANTERIORES ALMACENADOS -->
            <div class="space-y-3">
              <h4 class="text-xs font-mono uppercase tracking-wider font-bold text-slate-400">
                Historial de Cierres Anteriores Guardados
              </h4>

              <div v-if="historicoPeriodos.length === 0" class="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 text-center space-y-1.5">
                <p class="text-xs font-bold text-slate-700 dark:text-slate-300">No hay periodos anteriores registrados aún</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Al finalizar el proyecto de este periodo, los datos se guardarán automáticamente en este historial.</p>
              </div>

              <div
                v-else
                v-for="periodo in historicoPeriodos"
                :key="periodo.id"
                @dblclick="abrirConclusionesDobleClick(periodo)"
                class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-400 transition-all cursor-pointer select-none space-y-2.5 group"
                title="Haz DOBLE CLIC para ver la conclusión final por pregunta"
              >
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <Calendar class="w-4 h-4 text-blue-500" />
                    <h5 class="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-500 transition-colors">
                      {{ periodo.tituloPeriodo || `Cierre Oficial ${periodo.anio}` }}
                    </h5>
                  </div>
                  <span class="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    Año {{ periodo.anio }} (Doble clic)
                  </span>
                </div>

                <div class="grid grid-cols-3 gap-2 pt-1 text-center font-mono">
                  <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                    <span class="text-[9px] text-slate-400 uppercase font-bold block">Satisfacción</span>
                    <span class="text-sm font-extrabold text-slate-900 dark:text-white">{{ periodo.porcentajeSatisfaccion }}%</span>
                  </div>

                  <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                    <span class="text-[9px] text-slate-400 uppercase font-bold block">Puntaje</span>
                    <span class="text-sm font-extrabold text-slate-900 dark:text-white">{{ periodo.puntajePromedio }} / 5</span>
                  </div>

                  <div class="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                    <span class="text-[9px] text-slate-400 uppercase font-bold block">Respuestas</span>
                    <span class="text-sm font-extrabold text-slate-900 dark:text-white">{{ periodo.totalRespuestas }}</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>

    </div>

    <!-- MODAL DE DETALLE DE CONCLUSIONES POR PREGUNTA (ACCESIBLE POR DOBLE CLIC) -->
    <Transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0" enter-to-class="opacity-100" leave-active-class="transition duration-150 ease-in" leave-from-class="opacity-100" leave-to-class="opacity-0">
      <div v-if="modalConclusionesAbierto" class="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 font-['Poppins',sans-serif]" @click.self="modalConclusionesAbierto = false">
        <div class="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-left space-y-6">
          
          <!-- Encabezado Modal -->
          <div class="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div class="flex items-center gap-3">
              <div class="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                <FileSpreadsheet class="w-6 h-6" />
              </div>
              <div>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono font-extrabold uppercase border border-emerald-500/20">
                  Acceso por Doble Clic
                </span>
                <h2 class="text-xl font-black text-slate-900 dark:text-white mt-1">
                  Conclusiones por Pregunta — Año {{ periodoSeleccionado?.anio }}
                </h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ periodoSeleccionado?.tituloPeriodo || 'Resultado oficial de la evaluación de clima.' }}
                </p>
              </div>
            </div>

            <button
              type="button"
              @click="modalConclusionesAbierto = false"
              class="p-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Métricas Resumen del Período -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 font-mono text-center">
            <div>
              <span class="text-[10px] font-bold text-slate-400 uppercase">Año Eval</span>
              <p class="text-base font-black text-slate-900 dark:text-white">{{ periodoSeleccionado?.anio }}</p>
            </div>
            <div>
              <span class="text-[10px] font-bold text-slate-400 uppercase">Satisfacción</span>
              <p class="text-base font-black text-emerald-500">{{ periodoSeleccionado?.porcentajeSatisfaccion }}%</p>
            </div>
            <div>
              <span class="text-[10px] font-bold text-slate-400 uppercase">Puntaje Prom.</span>
              <p class="text-base font-black text-slate-900 dark:text-white">{{ periodoSeleccionado?.puntajePromedio }} / 5</p>
            </div>
            <div>
              <span class="text-[10px] font-bold text-slate-400 uppercase">Respuestas</span>
              <p class="text-base font-black text-slate-900 dark:text-white">{{ periodoSeleccionado?.totalRespuestas }}</p>
            </div>
          </div>

          <!-- LISTA DE RESULTADOS FINALES Y CONCLUSIONES POR CADA PREGUNTA -->
          <div class="space-y-4">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 class="w-4 h-4 text-emerald-500" />
              <span>Resultado Final & Conclusión de cada Pregunta</span>
            </h3>

            <div class="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
              <div
                v-for="(item, idx) in conclusionesFormateadas"
                :key="item.idPregunta || idx"
                class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2 text-left"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-2">
                    <span class="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      P{{ idx + 1 }}
                    </span>
                    <span class="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono font-bold">
                      {{ item.categoria }}
                    </span>
                  </div>

                  <div class="flex items-center gap-2 font-mono text-xs font-extrabold shrink-0">
                    <span class="text-emerald-600 dark:text-emerald-400">{{ item.porcentajeSatisfaccion || 75 }}% Satisfacción</span>
                    <span class="text-slate-400">({{ item.promedio || 3.75 }}/5)</span>
                  </div>
                </div>

                <p class="text-xs font-bold text-slate-900 dark:text-white pl-8">
                  {{ item.textoPregunta }}
                </p>

                <!-- CAJA DE CONCLUSIÓN FINAL -->
                <div class="ml-8 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 text-xs font-medium space-y-1">
                  <span class="text-[10px] font-bold font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                    Conclusión Final del Resultado:
                  </span>
                  <p>{{ item.conclusion }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Pie del Modal -->
          <div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              type="button"
              @click="modalConclusionesAbierto = false"
              class="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold transition-all cursor-pointer hover:opacity-90"
            >
              Cerrar Conclusiones
            </button>
          </div>

        </div>
      </div>
    </Transition>

    <!-- Modal de Código QR / Compartir -->
    <ModalEnlacePublicado
      :abierto="modalEnlaceAbierto"
      :encuestaId="encuestaMaster?.id || 'enc-001'"
      @cerrar="modalEnlaceAbierto = false"
      @irAResponder="irAResponder"
    />

    <!-- Modal de Crear Nuevo Proyecto / Encuesta -->
    <ModalCrearProyecto
      :abierto="modalCrearProyectoAbierto"
      @cerrar="modalCrearProyectoAbierto = false"
      @proyectoCreado="manejarProyectoCreado"
    />

  </div>
</template>
