<!--
  ============================================================================
  VISTA DE CONFIGURACIÓN DE CUENTA, ASISTENTE IA Y MANUALES (ConfiguracionView.vue)
  ============================================================================

  ¿QUÉ ES Y QUÉ HACE?
  Es el centro de administración personal y documentación técnica de la plataforma.
  Permite al usuario autenticado gestionar su identidad corporativa, fotografía de
  perfil persistida en PostgreSQL, cambio de contraseña, diagnóstico en vivo del
  Asistente IA / Copiloto Ollama (llama3), consulta/descarga interactiva del
  Manual Técnico del Sistema (.md) y desactivación segura de la cuenta.

  ¿CÓMO FUNCIONA?
  - Organiza la interfaz mediante pestañas reactivas (`pestanaActiva`: 'perfil',
    'seguridad', 'asistente', 'manuales', 'riesgo').
  - Sincroniza los cambios de perfil y avatar directamente con el almacén
    `useAutenticacion` (`actualizarPerfil`, `subirFotoPerfil`).
  - Incluye un generador de descarga en cliente (`descargarManualTecnicoMd`) mediante
    `Blob` y `URL.createObjectURL` para exportar `Manual_Tecnico_HablandoContigo.md`.
  - Conecta con `verificarOllama` y `useCopilotoAdmin` para comprobar la salud de
    los endpoints `/api/ia/*` y el modelo activo `llama3`.

  DEPENDENCIAS:
  - Vue 3 (`ref`, `watch`, `onMounted`)
  - Iconos `lucide-vue-next`
  - Almacenes: `useAuth` (`@/Almacenes/useAutenticacion`), `useHighlight` (`@/Almacenes/useHighlight`)
  - IA: `verificarOllama`, `obtenerModeloOllama`, `guardarModeloOllama` (`@/ia/clienteOllama`), `useCopilotoAdmin` (`@/asistenteOllama/useCopilotoAdmin`)

  CONEXIONES CON OTROS MÓDULOS:
  - `PerfilFotoUploader.vue`, `PerfilPermisosCard.vue`, `PerfilFormularioDatos.vue`,
    `PerfilCambioContrasena.vue`, `PerfilDesactivarCuenta.vue`.

  NOTAS PARA DESARROLLADORES:
  - Si se agregan nuevas dependencias o rutas al backend/frontend, actualizar la
    constante `CONTENIDO_MANUAL_TECNICO_MD` y las secciones del visor interactivo
    en la pestaña `'manuales'`.
-->

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'

import type { RolCuenta, GeneroUsuario } from '@/shared/types/common.types'
import { useHighlight } from '@/Almacenes/useHighlight'
import { useAuth } from '@/Almacenes/useAutenticacion'
import { verificarOllama, obtenerModeloOllama, guardarModeloOllama } from '@/ia/clienteOllama'
import { useCopilotoAdmin } from '@/asistenteOllama/useCopilotoAdmin'

export type ConfigTab = 'perfil' | 'seguridad' | 'riesgo' | 'asistente' | 'baseDatos' | 'documentos' | 'auditoria' | 'manuales'
import {
  CheckCircle2,
  AlertCircle,
  User,
  KeyRound,
  ShieldAlert,
  Database,
  Volume2,
  BookOpen,
  FileText,
  Download,
  Sparkles,
  RefreshCw,
  Layers
} from 'lucide-vue-next'

import PerfilFotoUploader from '@/componentes/Configuracion/PerfilFotoUploader.vue'
import PerfilPermisosCard from '@/componentes/Configuracion/PerfilPermisosCard.vue'
import PerfilFormularioDatos from '@/componentes/Configuracion/PerfilFormularioDatos.vue'
import PerfilCambioContrasena from '@/componentes/Configuracion/PerfilCambioContrasena.vue'
import PerfilDesactivarCuenta from '@/componentes/Configuracion/PerfilDesactivarCuenta.vue'


const { usuarioActual, actualizarPerfil, subirFotoPerfil } = useAuth()
const { elementoResaltadoId } = useHighlight()
const { origenMotorIA, totalSugerenciasPendientes, analizarYSugerirConOllama, cargandoSugerencias } = useCopilotoAdmin()


// Pestaña activa ('perfil' | 'seguridad' | 'asistente' | 'manuales' | 'riesgo')
const pestanaActiva = ref<ConfigTab>('perfil')
const seccionManualActiva = ref<'arquitectura' | 'dependencias' | 'estructura' | 'checklist' | 'rbac'>('arquitectura')


// Campos del formulario
const nombre = ref(usuarioActual.value?.nombre || '')
const email = ref(usuarioActual.value?.email || '')
const departamento = ref(usuarioActual.value?.departamento || 'General')
const rol = ref<RolCuenta>(usuarioActual.value?.rol || 'Administrador')
const bloqueEstudio = ref(usuarioActual.value?.bloqueEstudio || 'Ingeniería de Software / Sistemas')
const genero = ref<GeneroUsuario>((usuarioActual.value as any)?.genero || 'Prefiero no decir')

const biografia = ref(usuarioActual.value?.biografia || '')
const avatarUrl = ref(usuarioActual.value?.fotoUrl || usuarioActual.value?.avatar || '')

watch(usuarioActual, (u) => {
  if (u) {
    if (u.fotoUrl || u.avatar) {
      avatarUrl.value = u.fotoUrl || u.avatar || ''
    }
    if (u.nombre && !nombre.value) nombre.value = u.nombre
    if (u.email && !email.value) email.value = u.email
  }
}, { immediate: true })

const mensajeExito = ref<string | null>(null)
const mensajeError = ref<string | null>(null)
const guardando = ref(false)
const subiendoFoto = ref(false)

const avataresPredefinidos: string[] = []

// Estado del panel de Asistente IA / Copiloto Ollama
const modeloOllamaActivo = ref<string>(obtenerModeloOllama() || 'llama3')
const estadoConexionOllama = ref<'conectado' | 'respaldo' | 'verificando'>('verificando')
const modelosDetectadosOllama = ref<string[]>(['llama3', 'llama3.2'])
const detalleEstadoOllama = ref<string>('Proxy Backend /api/ia/* listo con motor híbrido determinista + LLM.')
const verificandoConexionIA = ref(false)

const mostrarAlerta = (tipo: 'exito' | 'error', mensaje: string) => {
  if (tipo === 'exito') {
    mensajeExito.value = mensaje
    setTimeout(() => { mensajeExito.value = null }, 4500)
  } else {
    mensajeError.value = mensaje
    setTimeout(() => { mensajeError.value = null }, 4500)
  }
}

/**
 * Verifica en vivo la conexión con el servicio Ollama / Proxy Backend (/api/ia/*)
 */
const probarConexionOllama = async (mostrarNotificacion: boolean = true) => {
  verificandoConexionIA.value = true
  estadoConexionOllama.value = 'verificando'
  try {
    guardarModeloOllama(modeloOllamaActivo.value || 'llama3')
    const resultado = await verificarOllama()
    if (resultado.conectado) {
      estadoConexionOllama.value = 'conectado'
      modelosDetectadosOllama.value = resultado.modelos.length > 0 ? resultado.modelos : ['llama3']
      detalleEstadoOllama.value = `Conectado exitosamente al motor Ollama (${modelosDetectadosOllama.value.join(', ')}).`
      if (mostrarNotificacion) {
        mostrarAlerta('exito', `Conexión verificada con éxito: Motor Ollama IA activo (${modeloOllamaActivo.value}).`)
      }
    } else {
      estadoConexionOllama.value = 'respaldo'
      detalleEstadoOllama.value = `Modo Híbrido Activo (${resultado.error || 'Motor heurístico psicosocial de respaldo operativo sin latencia'}).`
      if (mostrarNotificacion) {
        mostrarAlerta('exito', 'Verificación completada: El motor híbrido de IA está operativo en modo respaldo determinista.')
      }
    }
    await analizarYSugerirConOllama(true)
  } catch {
    estadoConexionOllama.value = 'respaldo'
    detalleEstadoOllama.value = 'Modo Híbrido de Respaldo Activo para garantizar disponibilidad continua.'
  } finally {
    verificandoConexionIA.value = false
  }
}

onMounted(() => {
  probarConexionOllama(false)
})

/**
 * Contenido completo del Manual Técnico exportable en Markdown (.md)
 */
const CONTENIDO_MANUAL_TECNICO_MD = `# 📘 Manual Técnico Integral — HablandoContigo (v1.1.0)

Plataforma corporativa para el diagnóstico de Clima Laboral, detección temprana de 11 tipos de alertas psicosociales asistida por IA (Ollama \`llama3\`), analítica interactiva en tiempo real y exportación de presentaciones ejecutivas en PDF y Excel.

---

## 1. Arquitectura del Sistema

- **Frontend (SPA)**: Vue 3.5 (Composition API + \`<script setup lang="ts">\`), Vite 8 (Rolldown), Tailwind CSS 4, Vue Router 5, Three.js (globo 3D interactivo), D3-Geo y Lucide Icons.
- **Gestión de Estado**: Almacenes reactivos bajo el patrón *Singleton Composable* (\`frontend/src/Almacenes/use*.ts\`) sincronizados con la API REST y caché resiliente en \`localStorage\`.
- **Backend (API REST)**: Node.js + Express 5 + TypeScript (\`backend/src/\`), puerto \`3001\` en desarrollo local y \`3000\` en red interna Docker.
- **Base de Datos Relacional**: PostgreSQL 16 con extensión criptográfica \`pgcrypto\` (hashing Blowfish/bcrypt para credenciales) e inicialización automática mediante \`docker/postgres/init/01-init.sql\`.
- **Motor de Inteligencia Artificial**: Contenedor Ollama (\`llama3\` / \`llama3.2\`) conectado a través de los endpoints \`/api/ia/*\` con fallback determinista de 0 ms para análisis de preguntas abiertas, detección de menciones y Copiloto Administrativo.
- **Orquestación & Producción**: Docker Compose multi-contenedor con servidor Nginx en el frontend (\`nginx.conf\`) que actúa como proxy inverso transparente (\`/api/ -> http://backend:3000/api/\`).

---

## 2. Dependencias a Instalar y Requisitos del Entorno

### Requisitos Previos
- **Node.js**: \`>= 22.18.0\` o \`>= 24.12.0\`
- **PostgreSQL**: \`16+\` (con extensión \`pgcrypto\` habilitada)
- **Docker & Docker Compose**: Para despliegue contenerizado completo (PostgreSQL + Backend + Frontend Nginx + Ollama)

### Comandos de Instalación
\`\`\`bash
# 1. Instalar dependencias del Backend
cd backend
npm install

# 2. Instalar dependencias del Frontend
cd ../frontend
npm install
# Paquetes principales: vue vue-router lucide-vue-next three d3-geo
# Paquetes dev: vite @vitejs/plugin-vue tailwindcss @tailwindcss/vite typescript vue-tsc
\`\`\`

---

## 3. Estructura de Carpetas del Proyecto

\`\`\`text
HablandoContigo/
├── docker-compose.yml                  # Orquestación de postgres, backend, frontend y ollama
├── docker/
│   └── postgres/init/01-init.sql       # Esquema DDL, extensión pgcrypto y semillas iniciales
├── backend/
│   ├── package.json                    # Dependencias Express, pg, cors, dotenv
│   └── src/                            # Controladores, rutas REST (/api/auth, /api/cuentas, /api/encuestas, /api/respuestas, /api/dashboard, /api/ia)
└── frontend/
    ├── package.json                    # Dependencias Vue 3.5, Vite 8, Tailwind 4, Three.js
    ├── vite.config.ts                  # Proxy /api -> http://127.0.0.1:3001 y división de chunks
    ├── nginx.conf                      # Configuración SPA y proxy /api/ -> http://backend:3000/api/
    └── src/
        ├── main.ts / App.vue           # Punto de entrada y cascarón global
        ├── router/index.ts             # Rutas SPA protegidas con guardias RBAC
        ├── Almacenes/                  # Estado reactivo global (useAutenticacion, useEncuestas, useDashboardStats, useCuentas, etc.)
        ├── services/                   # Cliente HTTP api.ts, dashboardApi.ts, generadorReportes.ts, cryptoService.ts, deviceService.ts
        ├── ia/ & asistenteOllama/      # Motor de análisis psicosocial y Copiloto Administrativo llama3
        ├── vistas/                     # HeroPrincipal, LoginView, ResponderEncuestaView, ProyectosView, DashboardView, ConfiguracionView
        └── componentes/                # Componentes modulares UI, gráficos SVG/Canvas y modales
\`\`\`

---

## 4. Checklist al Copiar o Clonar el Proyecto

1. **Variables de Entorno Raíz y Backend (\`.env\` y \`backend/.env\`)**:
   - Configurar \`PORT=3001\` (desarrollo) o \`3000\` (Docker), \`DATABASE_URL\` / credenciales PostgreSQL (\`POSTGRES_USER\`, \`POSTGRES_PASSWORD\`, \`POSTGRES_DB\`), \`JWT_SECRET\` y \`OLLAMA_HOST\`.
2. **Variables de Entorno del Frontend (\`frontend/.env\`)**:
   - Opcional: \`VITE_API_URL=/api\` y \`VITE_OLLAMA_MODEL=llama3\`.
3. **Inicialización de Base de Datos PostgreSQL**:
   - Ejecutar \`docker/postgres/init/01-init.sql\` para crear las tablas y habilitar \`CREATE EXTENSION IF NOT EXISTS pgcrypto;\`.
4. **Descarga del Modelo LLM en Ollama**:
   - Ejecutar \`ollama pull llama3\` (o dentro del contenedor: \`docker exec -it hablandocontigo-ollama ollama pull llama3\`).
5. **Verificación de Proxies**:
   - En desarrollo: \`vite.config.ts\` redirige \`/api\` a \`http://127.0.0.1:3001\`.
   - En producción Docker: \`nginx.conf\` redirige \`/api/\` a \`http://backend:3000/api/\`.

---

## 5. Roles y Permisos (RBAC) del Sistema

| Rol Corporativo | Proyectos / Encuestas | Dashboard Analítico | Alertas Psicosociales | Gestión de Cuentas | Cambiar Claves de Otros | Editar Encuesta Clima |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Super Administrador** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí |
| **Administrador** | ✅ Sí | ✅ Sí | ✅ Sí | ❌ No | ❌ No | ✅ Sí |
| **Supervisor** | ✅ Sí | ❌ No | ✅ Sí | ❌ No | ❌ No | ❌ Solo lectura |
| **Analista RRHH** | ❌ No | ✅ Sí | ✅ Sí | ❌ No | ❌ No | ❌ Solo lectura |
`

/**
 * Genera y descarga el archivo Manual_Tecnico_HablandoContigo.md en el navegador
 */
const descargarManualTecnicoMd = () => {
  try {
    const blob = new Blob([CONTENIDO_MANUAL_TECNICO_MD], { type: 'text/markdown;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.setAttribute('download', 'Manual_Tecnico_HablandoContigo.md')
    document.body.appendChild(enlace)
    enlace.click()
    document.body.removeChild(enlace)
    URL.revokeObjectURL(url)
    mostrarAlerta('exito', '¡Manual_Tecnico_HablandoContigo.md generado y descargado correctamente!')
  } catch {
    mostrarAlerta('error', 'No se pudo generar la descarga del manual técnico.')
  }
}

/**
 * Maneja la subida física de fotografía y persistencia directa en Base de datos
 */
const manejarSubidaArchivo = async (archivo: File) => {
  subiendoFoto.value = true
  const res = await subirFotoPerfil(archivo)
  subiendoFoto.value = false

  if (res.ok) {
    avatarUrl.value = res.url
    mostrarAlerta('exito', '¡Fotografía guardada y persistida exitosamente en la base de datos!')
  } else {
    mostrarAlerta('error', res.mensaje || 'Error al guardar la fotografía en la base de datos.')
  }
}


/**
 * Maneja la selección de un avatar predefinido
 */
const manejarSeleccionPreset = async (urlPreset: string) => {
  avatarUrl.value = urlPreset
  subiendoFoto.value = true
  const res = await subirFotoPerfil(urlPreset)
  subiendoFoto.value = false

  if (res.ok) {
    mostrarAlerta('exito', 'Avatar seleccionado y actualizado en la base de datos.')
  }
}

const guardarPerfil = async () => {
  guardando.value = true
  mensajeError.value = null
  mensajeExito.value = null

  const exito = await actualizarPerfil({
    nombre: nombre.value,
    email: email.value,
    departamento: departamento.value,
    
    bloqueEstudio: bloqueEstudio.value,
   
    biografia: biografia.value,
    avatar: avatarUrl.value,
    fotoUrl: avatarUrl.value
  })

  guardando.value = false

  if (exito) {
    mostrarAlerta('exito', '¡Datos de perfil, trato del asistente y foto sincronizados con éxito!')
  } else {
    mostrarAlerta('error', 'Hubo un error al actualizar los datos del perfil.')
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 px-4 sm:px-6 md:pl-20 md:pr-8 py-6 md:py-8 relative font-['Poppins',sans-serif] transition-colors duration-300">
    
    <!-- Luces sutiles de fondo -->
    <div class="fixed top-1/4 right-10 w-80 h-80 bg-blue-500/10 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
    <div class="fixed bottom-10 left-1/4 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none"></div>

    <div class="max-w-5xl mx-auto space-y-7 relative z-10">
      
      <!-- Encabezado con acción rápida para descargar el Manual Técnico (.md) -->
      <div class="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <span>Configuración de Cuenta</span>
            <span class="text-xs font-semibold px-3 py-1 rounded-full bg-blue-100 dark:bg-sky-950/80 border border-blue-200 dark:border-sky-800 text-blue-700 dark:text-sky-400">
              {{ rol }}
            </span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Administra tu identidad, fotografía en base de datos, credenciales de seguridad, Copiloto IA y manuales técnicos.
          </p>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            @click="descargarManualTecnicoMd"
            class="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/25 flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            title="Generar y descargar Manual_Tecnico_HablandoContigo.md"
          >
            <Download class="w-4 h-4" />
            <span>Descargar Manual Técnico (.md)</span>
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
        <button
          @click="pestanaActiva = 'perfil'"
          :class="[
            'px-4 py-2.5 rounded-2xl flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            pestanaActiva === 'perfil'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
          ]"
        >
          <User class="w-4 h-4" />
          <span>Perfil & Fotografía</span>
        </button>

        <button
          @click="pestanaActiva = 'seguridad'"
          :class="[
            'px-4 py-2.5 rounded-2xl flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            pestanaActiva === 'seguridad'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
          ]"
        >
          <KeyRound class="w-4 h-4" />
          <span>Cambio de Contraseña</span>
        </button>

        <button
          @click="pestanaActiva = 'asistente'"
          :class="[
            'px-4 py-2.5 rounded-2xl flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            pestanaActiva === 'asistente'
              ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25 font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
          ]"
        >
          <Volume2 class="w-4 h-4" />
          <span>Asistente IA</span>
        </button>

        <button
          @click="pestanaActiva = 'manuales'"
          :class="[
            'px-4 py-2.5 rounded-2xl flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            pestanaActiva === 'manuales'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
          ]"
        >
          <BookOpen class="w-4 h-4" />
          <span>Manuales</span>
        </button>

        <button
          @click="pestanaActiva = 'riesgo'"
          :class="[
            'px-4 py-2.5 rounded-2xl flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            pestanaActiva === 'riesgo'
              ? 'bg-red-600 text-white shadow-md shadow-red-600/25 font-bold'
              : 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40'
          ]"
        >
          <ShieldAlert class="w-4 h-4" />
          <span>Desactivar Cuenta</span>
        </button>
      </div>

      <!-- Alertas Globales de Feedback -->
      <div 
        v-if="mensajeExito" 
        class="p-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-center gap-3 shadow-lg animate-fade-in text-left"
      >
        <CheckCircle2 class="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>{{ mensajeExito }}</span>
      </div>

      <div 
        v-if="mensajeError" 
        class="p-4 rounded-2xl bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 text-xs sm:text-sm flex items-center gap-3 shadow-lg animate-fade-in text-left"
      >
        <AlertCircle class="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
        <span>{{ mensajeError }}</span>
      </div>

      <!-- CONTENIDO PESTAÑA 1: PERFIL & FOTO EN BASE DE DATOS -->
      <div v-if="pestanaActiva === 'perfil'" class="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
        
        <!-- Columna Izquierda: Foto & Permisos (5 columnas) -->
        <div 
          id="seccion-perfil-foto"
          class="lg:col-span-5 space-y-6 transition-all duration-500"
          :class="elementoResaltadoId === 'seccion-perfil-foto' ? 'ring-4 ring-sky-400 scale-[1.01] animate-pulse p-1 rounded-3xl' : ''"
        >
          <PerfilFotoUploader
            :avatarUrl="avatarUrl"
            :avataresPredefinidos="avataresPredefinidos"
            :subiendo="subiendoFoto"
            @actualizarAvatar="manejarSeleccionPreset"
            @subirArchivo="manejarSubidaArchivo"
            @mostrarAlerta="mostrarAlerta"
          />

          <PerfilPermisosCard :rol="rol" />
        </div>

        <!-- Columna Derecha: Formulario de Datos Personales (7 columnas) -->
        <div class="lg:col-span-7">
          <PerfilFormularioDatos
            v-model:nombre="nombre"
            v-model:email="email"
            v-model:departamento="departamento"
            v-model:rol="rol"
            v-model:bloqueEstudio="bloqueEstudio"
            v-model:genero="genero"
            v-model:biografia="biografia"
            :guardando="guardando"
            @guardar="guardarPerfil"
          />
        </div>

      </div>

      <!-- CONTENIDO PESTAÑA 2: CAMBIO DE CONTRASEÑA -->
      <div v-else-if="pestanaActiva === 'seguridad'" class="max-w-2xl mx-auto animate-fade-in">
        <PerfilCambioContrasena @mostrarAlerta="mostrarAlerta" />
      </div>

      <!-- CONTENIDO PESTAÑA 3: ASISTENTE IA / COPILOTO OLLAMA -->
      <div v-else-if="pestanaActiva === 'asistente'" class="max-w-4xl mx-auto space-y-6 animate-fade-in text-left">
        <div class="rounded-3xl border border-violet-200 dark:border-violet-900/70 bg-white dark:bg-slate-900/90 p-6 sm:p-8 shadow-sm space-y-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div class="flex items-start gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-600/25 shrink-0">
                <Sparkles class="w-6 h-6" />
              </div>
              <div>
                <div class="flex items-center gap-2.5 flex-wrap">
                  <h2 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    Asistente IA & Copiloto Administrativo Ollama
                  </h2>
                  <span
                    :class="[
                      'px-2.5 py-0.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 border',
                      estadoConexionOllama === 'conectado'
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-950/70 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                    ]"
                  >
                    <span class="w-2 h-2 rounded-full" :class="estadoConexionOllama === 'conectado' ? 'bg-emerald-500 animate-ping' : 'bg-amber-500'"></span>
                    <span>{{ estadoConexionOllama === 'conectado' ? 'Ollama Conectado' : 'Motor Híbrido / Respaldo Activo' }}</span>
                  </span>
                </div>
                <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {{ detalleEstadoOllama }}
                </p>
              </div>
            </div>

            <button
              type="button"
              @click="probarConexionOllama(true)"
              :disabled="verificandoConexionIA || cargandoSugerencias"
              class="px-4 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-violet-600/25 flex items-center gap-2 transition-all cursor-pointer shrink-0"
            >
              <RefreshCw :class="['w-4 h-4', (verificandoConexionIA || cargandoSugerencias) ? 'animate-spin' : '']" />
              <span>{{ (verificandoConexionIA || cargandoSugerencias) ? 'Verificando...' : 'Probar Conexión y Sincronizar' }}</span>
            </button>
          </div>

          <!-- Tarjetas de estado del motor IA -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Modelo LLM Activo</span>
              <div class="flex items-center justify-between">
                <span class="text-base font-extrabold text-violet-600 dark:text-violet-400 font-mono">{{ modeloOllamaActivo }}</span>
                <span class="text-[10px] px-2 py-0.5 rounded-md bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold">JSON Strict</span>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Inferencia local sin envío de datos a terceros.</p>
            </div>

            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Motor Reportado</span>
              <div class="text-sm font-extrabold text-slate-900 dark:text-white truncate">{{ origenMotorIA }}</div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Conmutación automática sin bloqueo de interfaz.</p>
            </div>

            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sugerencias del Copiloto</span>
              <div class="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                {{ totalSugerenciasPendientes }} pendiente(s)
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">Alertas, gráficos anclados y mejoras psicométricas.</p>
            </div>
          </div>

          <!-- Selector de modelo y Endpoints activos -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div class="space-y-3">
              <label class="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Configuración de Modelo Ollama Preferido
              </label>
              <div class="flex items-center gap-2">
                <input
                  v-model="modeloOllamaActivo"
                  type="text"
                  placeholder="llama3"
                  class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <button
                  type="button"
                  @click="probarConexionOllama(true)"
                  class="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-violet-600 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Guardar
                </button>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Para descargar el modelo en el contenedor Docker ejecuta:
                <code class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-violet-700 dark:text-violet-300 font-mono">ollama pull llama3</code>
              </p>
            </div>

            <div class="space-y-2.5">
              <span class="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Endpoints REST de Inteligencia Artificial (/api/ia/*)
              </span>
              <div class="space-y-1.5 text-xs font-mono">
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span class="text-emerald-600 dark:text-emerald-400 font-bold">GET /api/ia/estado</span>
                  <span class="text-[11px] text-slate-500 font-sans">Healthcheck y modelos cargados</span>
                </div>
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span class="text-blue-600 dark:text-blue-400 font-bold">POST /api/ia/copiloto-sugerencias</span>
                  <span class="text-[11px] text-slate-500 font-sans">Sugerencias 1-clic del Copiloto</span>
                </div>
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span class="text-violet-600 dark:text-violet-400 font-bold">POST /api/ia/informe-detallado-pdf</span>
                  <span class="text-[11px] text-slate-500 font-sans">Conclusiones ejecutivas para PDF</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- CONTENIDO PESTAÑA 4: MANUALES Y DOCUMENTACIÓN INTERACTIVA -->
      <div v-else-if="pestanaActiva === 'manuales'" class="space-y-6 animate-fade-in text-left">
        <!-- Banner superior del centro de documentación -->
        <div class="rounded-3xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-start gap-3.5">
            <div class="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
              <BookOpen class="w-5 h-5" />
            </div>
            <div>
              <h2 class="text-lg font-extrabold text-emerald-950 dark:text-emerald-200">
                Manual Técnico Interactivo & Guía de Arquitectura
              </h2>
              <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Explora la arquitectura, dependencias, estructura de carpetas, checklist de despliegue y matriz RBAC, o descarga el manual completo en Markdown.
              </p>
            </div>
          </div>

          <button
            type="button"
            @click="descargarManualTecnicoMd"
            class="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <FileText class="w-4 h-4" />
            <span>Descargar Manual (.md)</span>
          </button>
        </div>

        <!-- Sub-navegación de las 5 secciones del manual -->
        <div class="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold">
          <button
            type="button"
            @click="seccionManualActiva = 'arquitectura'"
            :class="[
              'px-3.5 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap',
              seccionManualActiva === 'arquitectura'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            ]"
          >
            1. Arquitectura del Sistema
          </button>
          <button
            type="button"
            @click="seccionManualActiva = 'dependencias'"
            :class="[
              'px-3.5 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap',
              seccionManualActiva === 'dependencias'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            ]"
          >
            2. Dependencias y Requisitos
          </button>
          <button
            type="button"
            @click="seccionManualActiva = 'estructura'"
            :class="[
              'px-3.5 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap',
              seccionManualActiva === 'estructura'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            ]"
          >
            3. Estructura de Carpetas
          </button>
          <button
            type="button"
            @click="seccionManualActiva = 'checklist'"
            :class="[
              'px-3.5 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap',
              seccionManualActiva === 'checklist'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            ]"
          >
            4. Checklist al Clonar/Copiar
          </button>
          <button
            type="button"
            @click="seccionManualActiva = 'rbac'"
            :class="[
              'px-3.5 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap',
              seccionManualActiva === 'rbac'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            ]"
          >
            5. Roles y Permisos (RBAC)
          </button>
        </div>

        <!-- SECCIÓN 1: ARQUITECTURA DEL SISTEMA -->
        <div v-if="seccionManualActiva === 'arquitectura'" class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers class="w-5 h-5 text-emerald-500" />
            <span>1. Arquitectura del Sistema (Frontend, Backend, PostgreSQL, Ollama, Docker)</span>
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
              <div class="font-extrabold text-blue-600 dark:text-blue-400">Frontend SPA (Vue 3.5 + Vite 8 + Tailwind 4)</div>
              <p class="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                Construido con Composition API (<code class="font-mono">&lt;script setup lang="ts"&gt;</code>), enrutamiento protegido en Vue Router 5, globo 3D en Three.js + D3-Geo y almacenes reactivos tipo Singleton Composable (<code class="font-mono">src/Almacenes/</code>) sin necesidad de Pinia o Vuex.
              </p>
            </div>
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
              <div class="font-extrabold text-emerald-600 dark:text-emerald-400">Backend API REST (Node.js + Express 5)</div>
              <p class="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                Servidor modular en TypeScript que expone <code class="font-mono">/api/auth</code>, <code class="font-mono">/api/cuentas</code>, <code class="font-mono">/api/encuestas</code>, <code class="font-mono">/api/respuestas</code>, <code class="font-mono">/api/dashboard</code> y <code class="font-mono">/api/ia</code>. Escucha en el puerto <code class="font-mono">3001</code> en desarrollo y <code class="font-mono">3000</code> en Docker.
              </p>
            </div>
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
              <div class="font-extrabold text-amber-600 dark:text-amber-400">PostgreSQL 16 + pgcrypto</div>
              <p class="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                Almacenamiento relacional transaccional con encriptación de contraseñas en servidor mediante <code class="font-mono">pgcrypto</code> (Blowfish / bcrypt), soporte JSONB para respuestas anónimas y fotos de perfil persistidas en base de datos.
              </p>
            </div>
            <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5">
              <div class="font-extrabold text-violet-600 dark:text-violet-400">Ollama IA (llama3) + Docker & Nginx</div>
              <p class="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
                Motor de inferencia local para clasificar las 11 alertas psicosociales, detectar menciones de personas y alimentar al Copiloto Administrativo. Nginx sirve la SPA en producción y redirige <code class="font-mono">/api/</code> hacia <code class="font-mono">http://backend:3000/api/</code>.
              </p>
            </div>
          </div>
        </div>

        <!-- SECCIÓN 2: DEPENDENCIAS Y REQUISITOS -->
        <div v-else-if="seccionManualActiva === 'dependencias'" class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Database class="w-5 h-5 text-emerald-500" />
            <span>2. Dependencias a Instalar y Requisitos del Entorno</span>
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div class="font-extrabold text-slate-900 dark:text-white">Node.js</div>
              <div class="font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">&gt;= 22.18.0 || &gt;= 24.12.0</div>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div class="font-extrabold text-slate-900 dark:text-white">PostgreSQL</div>
              <div class="font-mono text-blue-600 dark:text-blue-400 mt-0.5">v16+ (extensión pgcrypto)</div>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div class="font-extrabold text-slate-900 dark:text-white">Docker & Ollama</div>
              <div class="font-mono text-violet-600 dark:text-violet-400 mt-0.5">Docker Compose v2 + llama3</div>
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-slate-900 text-slate-100 font-mono text-xs space-y-1.5 overflow-x-auto">
            <div class="text-emerald-400"># Instalación completa de dependencias Frontend y Backend</div>
            <div>cd backend &amp;&amp; npm install</div>
            <div>cd ../frontend &amp;&amp; npm install</div>
            <div class="text-slate-400 pt-1"># Paquetes clave Frontend: vue@^3.5.41 vue-router@^5.2.0 lucide-vue-next@^1.0.0 three@^0.185.1 d3-geo@^3.1.1</div>
            <div class="text-slate-400"># Paquetes dev Frontend: vite@^8.1.5 tailwindcss@^4.3.3 @tailwindcss/vite@^4.3.3 vue-tsc@^3.3.7 typescript@~6.0.0</div>
          </div>
        </div>

        <!-- SECCIÓN 3: ESTRUCTURA DE CARPETAS -->
        <div v-else-if="seccionManualActiva === 'estructura'" class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white">
            3. Estructura de Carpetas del Proyecto (backend/src, frontend/src, docker)
          </h3>
          <pre class="p-4 rounded-2xl bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">HablandoContigo/
├── docker-compose.yml                  # Servicios: postgres, backend, frontend (Nginx) y ollama
├── docker/postgres/init/01-init.sql    # Creación de tablas, pgcrypto y cuentas iniciales
├── backend/src/                        # API REST Express + PostgreSQL + proxy Ollama (/api/ia/*)
└── frontend/src/
    ├── main.ts &amp; App.vue               # Arranque Vue 3, tema claro/oscuro y componentes flotantes
    ├── router/index.ts                 # Enrutador SPA con guardias RBAC (beforeEach)
    ├── database/preguntas.json         # Catálogo oficial de las 32 preguntas de Clima Laboral
    ├── Almacenes/                      # Estado reactivo Singleton (useAutenticacion, useEncuestas, useDashboardStats, useCuentas...)
    ├── services/                       # api.ts, dashboardApi.ts, generadorReportes.ts, cryptoService.ts, deviceService.ts
    ├── ia/ &amp; asistenteOllama/          # Motor de 11 alertas psicosociales, análisis de texto y Copiloto llama3
    ├── vistas/                         # HeroPrincipal, LoginView, ResponderEncuestaView, ProyectosView, DashboardView, ConfiguracionView
    └── componentes/                    # UI modular: Dashboard, Proyectos, Encuestas, Notificaciones, AsistenteOllama, Configuracion</pre>
        </div>

        <!-- SECCIÓN 4: CHECKLIST AL COPIAR O CLONAR -->
        <div v-else-if="seccionManualActiva === 'checklist'" class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white">
            4. Checklist al Copiar o Clonar el Proyecto
          </h3>
          <ul class="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <li class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
              <CheckCircle2 class="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong class="text-slate-900 dark:text-white">1. Configurar archivos <code class="font-mono">.env</code> y <code class="font-mono">backend/.env</code>:</strong>
                Definir credenciales de PostgreSQL (<code class="font-mono">POSTGRES_USER</code>, <code class="font-mono">POSTGRES_PASSWORD</code>, <code class="font-mono">POSTGRES_DB</code>), <code class="font-mono">JWT_SECRET</code> y <code class="font-mono">PORT=3001</code>. En <code class="font-mono">frontend/.env</code> usar <code class="font-mono">VITE_API_URL=/api</code>.
              </div>
            </li>
            <li class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
              <CheckCircle2 class="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong class="text-slate-900 dark:text-white">2. Ejecutar script SQL inicial (<code class="font-mono">docker/postgres/init/01-init.sql</code>):</strong>
                Inicializa la extensión <code class="font-mono">pgcrypto</code>, tablas de cuentas, encuestas, respuestas, gráficos anclados y configuración del radar.
              </div>
            </li>
            <li class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
              <CheckCircle2 class="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong class="text-slate-900 dark:text-white">3. Descargar modelo en Ollama (<code class="font-mono">ollama pull llama3</code>):</strong>
                Permite que los endpoints <code class="font-mono">/api/ia/*</code> respondan con inferencia LLM además del motor heurístico de respaldo.
              </div>
            </li>
            <li class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3">
              <CheckCircle2 class="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <strong class="text-slate-900 dark:text-white">4. Verificar Proxies (<code class="font-mono">vite.config.ts</code> y <code class="font-mono">nginx.conf</code>):</strong>
                Vite redirige <code class="font-mono">/api</code> a <code class="font-mono">http://127.0.0.1:3001</code> en desarrollo; Nginx redirige <code class="font-mono">/api/</code> a <code class="font-mono">http://backend:3000/api/</code> en producción Docker.
              </div>
            </li>
          </ul>
        </div>

        <!-- SECCIÓN 5: ROLES Y PERMISOS (RBAC) -->
        <div v-else-if="seccionManualActiva === 'rbac'" class="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 class="text-base font-extrabold text-slate-900 dark:text-white">
            5. Matriz de Roles y Permisos (RBAC) del Sistema
          </h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase">
                  <th class="py-2.5 pr-4">Rol Corporativo</th>
                  <th class="py-2.5 px-3 text-center">Proyectos</th>
                  <th class="py-2.5 px-3 text-center">Dashboard</th>
                  <th class="py-2.5 px-3 text-center">Alertas IA</th>
                  <th class="py-2.5 px-3 text-center">Cuentas</th>
                  <th class="py-2.5 px-3 text-center">Claves Otros</th>
                  <th class="py-2.5 pl-3 text-center">Editar Clima</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80 font-medium">
                <tr>
                  <td class="py-3 pr-4 font-extrabold text-slate-900 dark:text-white">Super Administrador</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 pl-3 text-center text-emerald-600 font-bold">Sí</td>
                </tr>
                <tr>
                  <td class="py-3 pr-4 font-extrabold text-slate-900 dark:text-white">Administrador</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 pl-3 text-center text-emerald-600 font-bold">Sí</td>
                </tr>
                <tr>
                  <td class="py-3 pr-4 font-extrabold text-slate-900 dark:text-white">Supervisor</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 pl-3 text-center text-amber-500">Solo lectura</td>
                </tr>
                <tr>
                  <td class="py-3 pr-4 font-extrabold text-slate-900 dark:text-white">Analista RRHH</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-emerald-600 font-bold">Sí</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 px-3 text-center text-rose-500">No</td>
                  <td class="py-3 pl-3 text-center text-amber-500">Solo lectura</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- CONTENIDO PESTAÑA 5: DESACTIVAR CUENTA -->
      <div v-else-if="pestanaActiva === 'riesgo'" class="max-w-2xl mx-auto animate-fade-in">
        <PerfilDesactivarCuenta @mostrarAlerta="mostrarAlerta" />
      </div>

    </div>

  </div>
</template>
