import { ref } from 'vue'
import { supabase } from '@/database/client'

export const useSupabaseStatus = () => {
  const tieneError = ref(false)
  const mensajeError = ref<string | null>(null)

  const verificarConexionSupabase = async (mostrarToast = false): Promise<void> => {
    try {
      const { error } = await supabase.from('cuentas_admin').select('id').limit(1)
      if (error) throw error
      
      tieneError.value = false
      mensajeError.value = null
      
      if (mostrarToast) {
        console.log('Conexión a Supabase exitosa')
      }
    } catch (err: any) {
      tieneError.value = true
      mensajeError.value = 'Error al conectar con la base de datos: ' + (err?.message || 'Error desconocido')
      if (mostrarToast) {
        console.error('Error de conexión a Supabase:', err)
      }
    }
  }

  return {
    tieneError,
    mensajeError,
    verificarConexionSupabase
  }
}
