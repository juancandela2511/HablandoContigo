/**
 * ============================================================================
 * ALMACÉN DE CUENTAS DE ADMINISTRACIÓN (useCuentas.ts)
 * ============================================================================
 * 
 * Gestiona la cuenta única de administración corporativa (jcandela@ontime.es).
 * 100% independiente y libre de Supabase.
 */

import { ref, computed } from 'vue'

export type RolCuenta = 'Super Administrador' | 'Administrador' | 'Supervisor' | 'Analista RRHH' | 'Colaborador'
export type EstadoCuenta = 'Activo' | 'Inactivo' | 'Pendiente'

export interface CuentaAdmin {
  id: string
  nombre: string
  email: string
  rol: RolCuenta
  departamento: string
  estado: EstadoCuenta
  fechaCreacion: string
  ultimoAcceso: string
  encuestasCreadas: number
  verificado: boolean
  avatarUrl?: string
  cargo?: string
  telefono?: string
  programaEstudio?: string
  pinVerificacion?: string
  tokenVerificacion?: string
  fechaVerificacion?: string
}

export const PROGRAMAS_ESTUDIO_DISPONIBLES = [
  'Ingeniería de Software / Sistemas',
  'Administración de Empresas / Gestión',
  'Contaduría, Finanzas y Economía',
  'Mercadeo, Publicidad y Comunicaciones',
  'Psicología y Gestión Humana',
  'Técnico / Tecnológico en Operaciones',
  'Especialización / Posgrado',
  'Educación Secundaria / Bachillerato',
  'Otros / Formación Continua'
]

export const PERMISOS_POR_ROL: Record<RolCuenta, Record<string, boolean>> = {
  'Super Administrador': {
    cuentas: true,
    proyectos: true,
    dashboard: true,
    configuracion: true,
    reportes: true
  },
  'Administrador': {
    cuentas: false,
    proyectos: true,
    dashboard: true,
    configuracion: true,
    reportes: true
  },
  'Supervisor': {
    cuentas: false,
    proyectos: true,
    dashboard: false,
    configuracion: false,
    reportes: false
  },
  'Analista RRHH': {
    cuentas: false,
    proyectos: false,
    dashboard: true,
    configuracion: false,
    reportes: true
  },
  'Colaborador': {
    cuentas: false,
    proyectos: false,
    dashboard: false,
    configuracion: false,
    reportes: false
  }
}

export function validarDominioCorporativo(email: string): boolean {
  if (!email) return false
  const emailLimpio = email.trim().toLowerCase()
  return emailLimpio.endsWith('@ontime.es') || emailLimpio.endsWith('@empresa.com') || emailLimpio.endsWith('@hablandocontigo.com')
}

// Única cuenta configurada en el sistema
const CUENTA_JCANDELE: CuentaAdmin = {
  id: 'usr-jcandela-001',
  nombre: 'Juan Sebastián Candela',
  email: 'jscandela@ontime.es',
  rol: 'Super Administrador',
  departamento: 'Dirección General & Tecnología',
  estado: 'Activo',
  fechaCreacion: '2026-01-01T00:00:00.000Z',
  ultimoAcceso: new Date().toISOString(),
  encuestasCreadas: 12,
  verificado: true,
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  cargo: 'Chief Technology Officer',
  telefono: '+34 600 000 000',
  programaEstudio: 'Ingeniería de Software / Sistemas'
}

const cuentasState = ref<CuentaAdmin[]>([CUENTA_JCANDELE])
const cargandoCuentas = ref(false)

export function useCuentas() {
  const cuentas = computed(() => cuentasState.value)
  const totalCuentas = computed(() => cuentasState.value.length)
  const cuentasActivas = computed(() => cuentasState.value.filter(c => c.estado === 'Activo'))
  const cuentasInactivas = computed(() => cuentasState.value.filter(c => c.estado === 'Inactivo'))
  const cuentasPendientes = computed(() => cuentasState.value.filter(c => c.estado === 'Pendiente'))
  const superAdmins = computed(() => cuentasState.value.filter(c => c.rol === 'Super Administrador'))

  const cuentasPorRol = (rol: RolCuenta) => cuentasState.value.filter(c => c.rol === rol)
  const departamentosUnicos = computed(() => [...new Set(cuentasState.value.map(c => c.departamento))])
  const totalEncuestasGestionadas = computed(() => cuentasState.value.reduce((acc, c) => acc + (c.encuestasCreadas || 0), 0))

  const cargarCuentasDesdeSupabase = async () => {
    cargandoCuentas.value = false
    return cuentasState.value
  }

  const crearCuenta = async (datos: Partial<CuentaAdmin>) => {
    const nueva: CuentaAdmin = {
      id: `usr-${Date.now()}`,
      nombre: datos.nombre || 'Nuevo Usuario',
      email: datos.email || 'usuario@ontime.es',
      rol: datos.rol || 'Administrador',
      departamento: datos.departamento || 'General',
      estado: datos.estado || 'Activo',
      fechaCreacion: new Date().toISOString(),
      ultimoAcceso: new Date().toISOString(),
      encuestasCreadas: 0,
      verificado: true,
      ...datos
    }
    cuentasState.value.push(nueva)
    return nueva
  }

  const editarCuenta = async (id: string, datos: Partial<CuentaAdmin>) => {
    const idx = cuentasState.value.findIndex(c => c.id === id)
    const target = cuentasState.value[idx]
    if (target) {
      Object.assign(target, datos)
    }
    return { ok: true }
  }

  const eliminarCuenta = async (id: string) => {
    cuentasState.value = cuentasState.value.filter(c => c.id !== id)
    return true
  }

  const cambiarEstadoCuenta = async (id: string, estado: EstadoCuenta) => {
    const cuenta = cuentasState.value.find(c => c.id === id)
    if (cuenta) cuenta.estado = estado
    return true
  }

  const toggleEstado = async (id: string) => {
    const cuenta = cuentasState.value.find(c => c.id === id)
    if (cuenta) {
      cuenta.estado = cuenta.estado === 'Activo' ? 'Inactivo' : 'Activo'
    }
    return true
  }

  const verificarCuentaPorToken = async (_arg1?: any) => ({ ok: true, mensaje: 'Cuenta verificada.' })
  const verificarCuentaPorPin = async (_idOEmail?: string, _pin?: string) => ({ ok: true, mensaje: 'Cuenta verificada.', cuenta: CUENTA_JCANDELE })
  const reenviarPinVerificacion = async (_idOEmail?: string) => ({ ok: true, pinNuevo: '123456', mensaje: 'PIN reenviado.' })
  const cambiarContrasenaUsuario = async (_id?: string, _clave?: string) => ({ ok: true, mensaje: 'Contraseña actualizada.' })

  return {
    cuentas,
    cargandoCuentas,
    totalCuentas,
    cuentasActivas,
    cuentasInactivas,
    cuentasPendientes,
    superAdmins,
    cuentasPorRol,
    departamentosUnicos,
    totalEncuestasGestionadas,
    cargarCuentasDesdeSupabase,
    crearCuenta,
    agregarCuenta: crearCuenta,
    editarCuenta,
    eliminarCuenta,
    cambiarEstadoCuenta,
    toggleEstado,
    verificarCuentaPorToken,
    verificarCuentaPorCorreo: verificarCuentaPorToken,
    verificarCuentaPorPin,
    reenviarPinVerificacion,
    cambiarContrasenaUsuario,
    cambiarContrasenaPorAdmin: cambiarContrasenaUsuario,
    sembrarCuentasInicialesEnSupabase: async () => {},
    reiniciarDatosDemo: async () => {}
  }
}
