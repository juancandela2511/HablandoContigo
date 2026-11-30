<!--
  ============================================================================
  IDENTIFICACIÓN VOLUNTARIA OPCIONAL (IdentificacionVoluntaria.vue)
  ============================================================================
  Tarjeta desplegable al final del cuestionario para colaboradores que deseen
  dejar opcionalmente sus datos de contacto (Nombre, Departamento, Cargo)
  con aviso explícito de privacidad y anonimato por defecto.
-->

<script setup lang="ts">
import { ref, watch } from 'vue'
import { ShieldCheck, UserCheck, Lock, Building2, Briefcase, User } from 'lucide-vue-next'

export interface DatosIdentificacionVoluntaria {
  nombre: string
  departamento: string
  cargo: string
}

const props = withDefaults(
  defineProps<{
    dejarNombreVoluntario?: boolean
    nombreVoluntario?: string
    modelValue?: DatosIdentificacionVoluntaria
  }>(),
  {
    dejarNombreVoluntario: false,
    nombreVoluntario: '',
    modelValue: () => ({ nombre: '', departamento: '', cargo: '' })
  }
)

const emit = defineEmits<{
  (e: 'update:dejarNombreVoluntario', valor: boolean): void
  (e: 'update:nombreVoluntario', valor: string): void
  (e: 'update:modelValue', valor: DatosIdentificacionVoluntaria): void
}>()

const nombre = ref(props.modelValue?.nombre || props.nombreVoluntario || '')
const departamento = ref(props.modelValue?.departamento || '')
const cargo = ref(props.modelValue?.cargo || '')

watch(
  () => props.nombreVoluntario,
  (nuevo) => {
    if (!nuevo) {
      nombre.value = ''
      departamento.value = ''
      cargo.value = ''
    } else if (!nombre.value && !nuevo.includes(' · ')) {
      nombre.value = nuevo
    }
  }
)

const sincronizarIdentificacion = () => {
  const payload: DatosIdentificacionVoluntaria = {
    nombre: nombre.value.trim(),
    departamento: departamento.value.trim(),
    cargo: cargo.value.trim()
  }
  emit('update:modelValue', payload)

  const partes = [payload.nombre, payload.departamento, payload.cargo].filter(Boolean)
  emit('update:nombreVoluntario', partes.join(' · '))
}

const alternarVoluntario = (activo: boolean) => {
  emit('update:dejarNombreVoluntario', activo)
  if (!activo) {
    nombre.value = ''
    departamento.value = ''
    cargo.value = ''
    emit('update:nombreVoluntario', '')
    emit('update:modelValue', { nombre: '', departamento: '', cargo: '' })
  }
}
</script>

<template>
  <div class="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3 text-left font-['Poppins',sans-serif]">
    <div class="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 transition-all space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0 mt-0.5">
            <ShieldCheck class="w-4 h-4" />
          </div>
          <div class="space-y-0.5">
            <h4 class="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>Identificación Voluntaria (Opcional)</span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">
                100% Confidencial
              </span>
            </h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Tu encuesta es <strong>estrictamente anónima por defecto</strong>. Solo activa esta opción si deseas que Gestión Humana te contacte directamente para dar seguimiento personalizado.
            </p>
          </div>
        </div>

        <label class="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
          <input
            type="checkbox"
            :checked="dejarNombreVoluntario"
            @change="alternarVoluntario(($event.target as HTMLInputElement).checked)"
            class="sr-only peer"
          />
          <div class="w-10 h-5.5 bg-slate-300 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-emerald-500"></div>
        </label>
      </div>

      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-y-1"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 -translate-y-1"
      >
        <div v-if="dejarNombreVoluntario" class="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div class="space-y-1">
              <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <User class="w-3 h-3 text-emerald-500" />
                <span>Nombre completo</span>
              </label>
              <input
                v-model="nombre"
                type="text"
                placeholder="Ej. Ana María Gómez"
                @input="sincronizarIdentificacion"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div class="space-y-1">
              <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Building2 class="w-3 h-3 text-sky-500" />
                <span>Departamento / Área</span>
              </label>
              <input
                v-model="departamento"
                type="text"
                placeholder="Ej. Operaciones / TI"
                @input="sincronizarIdentificacion"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div class="space-y-1">
              <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Briefcase class="w-3 h-3 text-amber-500" />
                <span>Cargo actual</span>
              </label>
              <input
                v-model="cargo"
                type="text"
                placeholder="Ej. Analista Senior"
                @input="sincronizarIdentificacion"
                class="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div class="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
            <UserCheck class="w-3.5 h-3.5 shrink-0" />
            <span>Tus datos están protegidos por la política de confidencialidad y solo serán visibles para el comité de bienestar.</span>
          </div>
        </div>

        <div v-else class="flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500 pt-0.5">
          <Lock class="w-3 h-3 text-emerald-500 shrink-0" />
          <span>Modo Anónimo Activo: Tu identidad no será adjuntada a esta respuesta.</span>
        </div>
      </Transition>
    </div>
  </div>
</template>
