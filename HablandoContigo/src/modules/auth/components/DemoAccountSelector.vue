<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{
  (e: 'select-demo', email: string, contrasena: string): void
}>()

const demoAccounts = [
  { rol: 'SuperAdmin', email: 'admin@demo.com', contrasena: 'demo' },
  { rol: 'Supervisor', email: 'supervisor@demo.com', contrasena: 'demo' }
]

const selectAccount = (acc: any) => {
  emit('select-demo', acc.email, acc.contrasena)
}
</script>

<template>
  <div class="mt-8 pt-6 border-t text-center">
    <p class="text-sm text-gray-500 mb-4">Cuentas de demostración:</p>
    <div class="flex justify-center gap-3">
      <button 
        v-for="acc in demoAccounts" 
        :key="acc.email" 
        @click="selectAccount(acc)"
        class="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded transition-colors"
      >
        {{ acc.rol }}
      </button>
    </div>
  </div>
</template>
