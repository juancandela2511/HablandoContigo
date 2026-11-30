<script setup lang="ts">
import { onMounted } from 'vue'
import { useSupabaseStatus } from '../composables/useSupabaseStatus'
import { AlertCircle, CheckCircle } from 'lucide-vue-next'

const { tieneError, mensajeError, verificarConexionSupabase } = useSupabaseStatus()

onMounted(() => {
  verificarConexionSupabase()
})
</script>

