<!--
  ============================================================================
  TARJETA DE ROL Y PERMISOS RBAC (PerfilPermisosCard.vue)
  ============================================================================
  Muestra el rol actual del usuario y el estado activo/inactivo de sus
  permisos RBAC dentro del ecosistema HablandoContigo.
-->

<script setup lang="ts">
import { computed } from 'vue'
import { Shield, Check, Lock } from 'lucide-vue-next'
import { PERMISOS_POR_ROL } from '@/Almacenes/useCuentas'
import { useAutenticacion } from '@/Almacenes/useAutenticacion'
import type { RolCuenta } from '@/shared/types/common.types'

const props = defineProps<{
  rol?: RolCuenta
}>()

const { usuarioActual, permisosUsuario } = useAutenticacion()

const rolEfectivo = computed<RolCuenta>(() => {
  return props.rol || usuarioActual.value?.rol || 'Administrador'
})

const permisos = computed(() => {
  return PERMISOS_POR_ROL[rolEfectivo.value] || permisosUsuario.value || PERMISOS_POR_ROL['Administrador']
})

const listaPermisos = computed(() => [
  { clave: 'dashboard', etiqueta: 'Dashboard Ejecutivo & Analítica IA', activo: Boolean(permisos.value?.dashboard) },
  { clave: 'proyectos', etiqueta: 'Gestión de Proyectos y Encuestas', activo: Boolean(permisos.value?.proyectos) },
  { clave: 'editarEncuestaClima', etiqueta: 'Edición de Encuesta Troncal de Clima', activo: Boolean(permisos.value?.editarEncuestaClima) },
  { clave: 'alertas', etiqueta: 'Centro de Alertas Psicosociales', activo: Boolean(permisos.value?.alertas) },
  { clave: 'cuentas', etiqueta: 'Administración de Cuentas Corporativas', activo: Boolean(permisos.value?.cuentas) },
  { clave: 'cambiarContrasenasOtros', etiqueta: 'Restablecimiento de Credenciales de Terceros', activo: Boolean(permisos.value?.cambiarContrasenasOtros) },
  { clave: 'configuracion', etiqueta: 'Configuración de Perfil y Seguridad', activo: Boolean(permisos.value?.configuracion) }
])
</script>

<template>
  <div class="p-6 rounded-3xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl shadow-xl space-y-4 text-left font-['Poppins',sans-serif]">
    <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500">
          <Shield class="w-4 h-4" />
        </div>
        <div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Nivel de Acceso RBAC
          </h3>
          <p class="text-[10px] text-slate-500 dark:text-slate-400">
            Permisos asignados a tu rol corporativo
          </p>
        </div>
      </div>

      <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
        {{ rolEfectivo }}
      </span>
    </div>

    <div class="space-y-2">
      <div
        v-for="item in listaPermisos"
        :key="item.clave"
        class="px-3 py-2 rounded-2xl border flex items-center justify-between gap-2 text-xs transition-colors"
        :class="
          item.activo
            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/40 text-slate-800 dark:text-slate-200'
            : 'bg-slate-50 dark:bg-slate-950/40 border-slate-200/60 dark:border-slate-800/60 text-slate-400 dark:text-slate-500'
        "
      >
        <span class="font-medium truncate">{{ item.etiqueta }}</span>
        <span
          v-if="item.activo"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0"
        >
          <Check class="w-3 h-3 stroke-[2.5]" />
          <span>Activo</span>
        </span>
        <span
          v-else
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0"
        >
          <Lock class="w-2.5 h-2.5" />
          <span>Restringido</span>
        </span>
      </div>
    </div>
  </div>
</template>
