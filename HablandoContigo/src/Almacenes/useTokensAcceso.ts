/**
 * ============================================================================
 * STUB STORE DE TOKENS TEMPORALES DE ACCESO (useTokensAcceso.ts)
 * ============================================================================
 */

import { ref, computed } from 'vue'

export type PresetRolToken = string
export type PermisosTokenAcceso = Record<string, boolean>

export interface PresetDefinicion {
  nombre: string
  permisos: Record<string, boolean>
  rutaInicial: string
}

export const PRESETS_TOKENS: Record<string, PresetDefinicion> = {
  admin: { nombre: 'Administrador', permisos: {}, rutaInicial: '/' },
  colaborador: { nombre: 'Colaborador', permisos: {}, rutaInicial: '/' },
  invitado: { nombre: 'Invitado', permisos: {}, rutaInicial: '/' }
}

export interface TokenAccesoTemporal {
  id: string
  codigoPIN: string
  codigoToken: string
  nombreIdentificador: string
  nombreDestinatario: string
  departamentoAsignado: string
  rolAsignado: string
  activo: boolean
  estado: string
  preset: string
  creadoEn: string
  expiraEn: string
  conteoUsos: number
  usosActuales: number
  maxUsos?: number
  permisos?: any
}

const tokensState = ref<TokenAccesoTemporal[]>([])

export function useTokensAcceso() {
  return {
    tokens: computed(() => tokensState.value),
    tokensActivos: computed(() => tokensState.value.filter(t => t.activo)),
    tokensExpiradosORevocados: computed(() => tokensState.value.filter(t => !t.activo)),
    cargandoTokens: computed(() => false),
    totalTokens: computed(() => tokensState.value.length),
    crearToken: async (..._args: any[]) => ({ ok: true, mensaje: 'Token generado' }),
    generarTokenAcceso: async (..._args: any[]): Promise<{ ok: boolean; mensaje: string; token?: TokenAccesoTemporal }> => ({
      ok: true,
      mensaje: 'Token generado',
      token: {
        id: 'tok-001',
        codigoPIN: '123456',
        codigoToken: 'TOK-123456',
        nombreIdentificador: 'Token Demo',
        nombreDestinatario: 'Usuario Demo',
        departamentoAsignado: 'General',
        rolAsignado: 'invitado',
        activo: true,
        estado: 'Activo',
        preset: 'invitado',
        creadoEn: new Date().toISOString(),
        expiraEn: new Date(Date.now() + 86400000).toISOString(),
        conteoUsos: 0,
        usosActuales: 0
      }
    }),
    revocarToken: async (_id?: string) => true,
    eliminarToken: async (_id?: string) => true,
    validarCodigoToken: async (..._args: any[]) => ({ ok: false, mensaje: 'Inicio por token deshabilitado' }),
    recargarTokensDesdeSupabase: async () => {},
    calcularTiempoRestante: (_expiraEn?: string) => ({ expirado: false, texto: 'Activo' })
  }
}
