# 🎨 HablandoContigo — Manual Técnico y Guía de Arquitectura del Frontend

Bienvenido a la documentación oficial para desarrolladores del **Frontend** de **HablandoContigo** (`v1.1.0`), una plataforma corporativa de diagnóstico de clima laboral, detección de alertas psicosociales asistida por IA (Ollama `llama3`), analítica interactiva en tiempo real y generación de presentaciones ejecutivas en PDF y Excel.

---

## 1. Arquitectura General del Frontend

El cliente web es una **Single Page Application (SPA)** reactiva, modular y tipada estrictamente en TypeScript, diseñada sin frameworks pesados de estado externo y optimizada con **Vite 8 (Rolldown)** para separación inteligente de *chunks* (`vendor-three`, `vendor-lucide`, `vendor-d3`, `vendor-vue-router`, `vendor-vue`).

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        CLIENTE WEB (Vue 3.5 + Vite 8)                      │
│                                                                            │
│  ┌─────────────────────┐   ┌──────────────────────┐   ┌─────────────────┐  │
│  │   Vistas (vistas/)  │──▶│ Componentes UI / 3D  │──▶│ Three.js / D3   │  │
│  │  Hero, Login, Dash, │   │ Radar, Pasteles,     │   │ Globo 3D,       │  │
│  │  Proyectos, Config  │   │ Barras, Modales      │   │ Proyección Geo  │  │
│  └──────────┬──────────┘   └──────────┬───────────┘   └─────────────────┘  │
│             │                         │                                    │
│             ▼                         ▼                                    │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │       Almacenes Reactivos Singleton (src/Almacenes/use*.ts)          │  │
│  │  useAutenticacion · useEncuestas · useDashboardStats · useCuentas    │  │
│  │  useAnclajeGraficos · useTiposAlertas · useNotificaciones · ...      │  │
│  └──────────┬─────────────────────────┬────────────────────────┬────────┘  │
│             │                         │                        │           │
│             ▼                         ▼                        ▼           │
│  ┌─────────────────────┐   ┌──────────────────────┐   ┌─────────────────┐  │
│  │   Servicios HTTP    │   │ Motor IA & Copiloto  │   │ Criptografía &  │  │
│  │  api.ts,            │   │ src/ia/              │   │ Dispositivo     │  │
│  │  dashboardApi.ts,   │   │ src/asistenteOllama/ │   │ AES-GCM 256,    │  │
│  │  generadorReportes  │   │ Análisis 11 Alertas  │   │ SHA-256, GPS/IP │  │
│  └──────────┬──────────┘   └──────────┬───────────┘   └─────────────────┘  │
└─────────────┼─────────────────────────┼────────────────────────────────────┘
              │ Proxy (/api)            │ Proxy (/api/ia/*)
              ▼                         ▼
┌────────────────────────────────────────────────────────────────────────────┐
│         BACKEND EXPRESS 5 (Puerto 3001 dev / 3000 Docker) + PostgreSQL 16  │
└────────────────────────────────────────────────────────────────────────────┘
```

### Pilares Tecnológicos
1. **Vue 3.5 (`Composition API` + `<script setup lang="ts">`)**: Reactividad granular mediante `ref`, `computed` y `watch`.
2. **Vite 8 + Rolldown**: Servidor de desarrollo ultrarrápido en el puerto `5173` con proxy inverso hacia el backend (`http://127.0.0.1:3001`) y empaquetado de producción con división manual de librerías pesadas.
3. **Tailwind CSS 4 (`@tailwindcss/vite`)**: Motor CSS de cuarta generación integrado directamente en el pipeline de Vite, con soporte nativo para modo oscuro (`html.dark`) y claro (`html.light`).
4. **Vue Router 5**: Enrutamiento SPA con guardias globales (`beforeEach`) basadas en Control de Acceso por Roles (**RBAC**: `Super Administrador`, `Administrador`, `Supervisor`, `Analista RRHH`) y recuperación automática frente a fallos de carga de módulos dinámicos.
5. **Three.js (`0.185.x`) + D3-Geo (`3.1.x`)**: Renderizado WebGL 3D interactivo para el globo terráqueo de la portada (`HeroPrincipal.vue` / `EarthBackground.vue`) y proyecciones cartográficas de sedes corporativas.

---

## 2. Dependencias del Proyecto (`frontend/package.json`)

Requisitos del motor Node.js definidos en `engines`:
- **Node.js**: `^22.18.0 || >=24.12.0`

### 2.1 Dependencias de Producción (`dependencies`)

| Paquete | Versión | Propósito en HablandoContigo |
| :--- | :--- | :--- |
| `vue` | `^3.5.41` | Núcleo reactivo para la interfaz de usuario, componentes y almacenes singleton (`ref`, `computed`, `watch`). |
| `vue-router` | `^5.2.0` | Gestión de rutas SPA (`/`, `/login`, `/responder/:id`, `/proyectos`, `/dashboard`, `/configuracion`) y protección RBAC. |
| `lucide-vue-next` | `^1.0.0` | Biblioteca de iconos vectoriales SVG utilizada en menús, tarjetas KPI, alertas psicosociales y controles. |
| `three` | `^0.185.1` | Motor gráfico 3D WebGL que renderiza el planeta interactivo y partículas en la pantalla de bienvenida. |
| `d3-geo` | `^3.1.1` | Cálculos matemáticos de proyección geográfica esférica y coordenadas de ubicaciones. |

### 2.2 Dependencias de Desarrollo (`devDependencies`)

| Paquete | Versión | Propósito en HablandoContigo |
| :--- | :--- | :--- |
| `vite` | `^8.1.5` | Bundler principal y servidor de desarrollo con Hot Module Replacement (HMR) y proxy `/api`. |
| `@vitejs/plugin-vue` | `^6.0.8` | Compilador oficial de archivos Single-File Components (`.vue`) para Vite. |
| `vite-plugin-vue-devtools` | `^8.1.5` | Inspector de estado y componentes Vue 3 (se excluye automáticamente en `mode === 'production'`). |
| `tailwindcss` | `^4.3.3` | Framework de utilidades CSS para diseño adaptable, glassmorphism y temas oscuro/claro. |
| `@tailwindcss/vite` | `^4.3.3` | Plugin oficial de compilación de Tailwind CSS v4 sin necesidad de `postcss.config.js`. |
| `typescript` | `~6.0.0` | Compilador y verificador estático de tipos TypeScript. |
| `vue-tsc` | `^3.3.7` | Verificador de tipos TypeScript para plantillas `.vue` (`npm run type-check`). |
| `@types/three` | `^0.185.4` | Definiciones de tipos TypeScript para Three.js. |
| `@types/d3-geo` | `^3.1.1` | Definiciones de tipos TypeScript para `d3-geo`. |
| `@types/node` | `^24.13.3` | Definiciones de tipos para APIs de Node (`node:url`, `process`, etc. en `vite.config.ts`). |
| `@vue/tsconfig` | `^0.9.1` | Configuración base recomendada de `tsconfig.json` para proyectos Vue 3. |
| `@tsconfig/node24` | `^24.0.4` | Configuración TypeScript base para el entorno Node 24. |
| `npm-run-all2` | `^9.0.2` | Ejecución paralela o secuencial de scripts NPM durante compilaciones y verificaciones. |

### 2.3 Comandos Exactos de Instalación y Ejecución

```bash
# 1. Entrar a la carpeta del frontend
cd frontend

# 2. Instalar todas las dependencias desde package-lock.json
npm install

# 3. (Opcional) Si necesitas reinstalar manualmente los paquetes de producción y desarrollo:
npm install vue vue-router lucide-vue-next three d3-geo
npm install -D vite @vitejs/plugin-vue vite-plugin-vue-devtools tailwindcss @tailwindcss/vite typescript vue-tsc @types/three @types/d3-geo @types/node @vue/tsconfig @tsconfig/node24 npm-run-all2

# 4. Levantar servidor de desarrollo (http://localhost:5173)
npm run dev

# 5. Verificar tipado estático TypeScript y plantillas Vue
npm run type-check

# 6. Compilar bundle optimizado para producción (genera carpeta dist/)
npm run build
```

---

## 3. Mapa Completo de Directorios y Archivos (`frontend/src/`)

```text
frontend/
├── index.html                          # Plantilla HTML raíz (monta #app y fuentes Poppins)
├── package.json                        # Manifiesto de dependencias y scripts NPM
├── vite.config.ts                      # Configuración de Vite 8, proxy /api y manualChunks
├── nginx.conf                          # Servidor Nginx de producción (SPA fallback + proxy /api/)
├── tsconfig.json / tsconfig.app.json   # Configuración del compilador TypeScript
└── src/
    ├── main.ts                         # Punto de arranque: crea la app Vue, aplica tema y monta #app
    ├── App.vue                         # Cascarón raíz: Menu, NotificacionesFlotante, Spotlight, Copiloto IA
    ├── main.css                        # Directivas de Tailwind CSS 4 y animaciones personalizadas
    │
    ├── router/
    │   └── index.ts                    # Definición de rutas SPA y guardias RBAC (beforeEach)
    │
    ├── Config/
    │   └── appConfig.ts                # Constantes globales, versión de la app y parámetros de entorno
    │
    ├── database/
    │   └── preguntas.json              # Catálogo oficial de las 32 preguntas de Clima Laboral por bloques
    │
    ├── shared/
    │   └── types/
    │       ├── common.types.ts         # Tipos transversales: RolCuenta, GeneroUsuario, estados comunes
    │       └── dashboard.types.ts      # Interfaces de métricas, radar, eNPS, matriz de calor y gráficos
    │
    ├── Almacenes/                      # Gestión de estado reactivo global (Patrón Singleton Composable)
    │   ├── useAutenticacion.ts         # Sesión JWT, login con respaldo corporativo, permisos RBAC y perfil
    │   ├── useEncuestas.ts             # CRUD de proyectos/encuestas, respuestas anónimas y reversión (3 días)
    │   ├── useDashboardStats.ts        # Motor de cálculo estadístico (Radar, eNPS, antigüedad, matriz calor)
    │   ├── useEstadisticas.ts          # Re-exportador unificado de tipos y useDashboardStats
    │   ├── useCuentas.ts               # CRUD de cuentas administrativas en PostgreSQL + validación de dominio
    │   ├── useAnclajeGraficos.ts       # Gestión reactiva de gráficos anclados ('barras' y 'pastel') por pregunta
    │   ├── useHistoricoPeriodos.ts     # Cierres anuales de clima y comparativa porcentual interanual
    │   ├── useTiposAlertas.ts          # Catálogo de las 11 alertas psicosociales principales y reglas de detección
    │   ├── useNotificaciones.ts        # Bandeja de notificaciones del sistema y casos de alerta por persona
    │   ├── useErroresSistema.ts        # Registro de errores técnicos, modales de aviso y cumplimiento legal
    │   ├── useHighlight.ts             # Resaltado visual temporal de secciones al navegar desde Spotlight/Alertas
    │   ├── useRecordatorios.ts         # Recordatorios administrativos programados
    │   ├── useSesionSegura.ts          # Vigilancia de inactividad con cuenta regresiva y cierre automático
    │   ├── useSpotlight.ts             # Índice y estado del buscador rápido global (Ctrl+K)
    │   ├── useTheme.ts                 # Conmutador reactivo de modo claro / oscuro persistido en localStorage
    │   ├── useToast.ts                 # Cola reactiva de notificaciones emergentes (éxito, error, info)
    │   ├── catalogoAlertasPrincipales.ts # Definición base de las 11 alertas psicosociales y mapeo por pregunta
    │   ├── auth/                       # Submódulos de autenticación (tiposAuth, servicioPerfilUsuario, respaldoCorporativo)
    │   ├── encuestas/                  # Submódulos de encuestas (tiposEncuestas, estadoEncuestas, servicioProyectos, servicioRespuestas, servicioDatosPrueba)
    │   ├── estadisticas/               # Submódulos matemáticos (calculadorRadarYMatriz, calculadorDesglosePreguntas, calculadorAntiguedadYAbiertas, calculadorConclusionesAreas)
    │   ├── historico/                  # Submódulos de persistencia y tipos de cierres anuales
    │   └── alertas/                    # Submódulo clasificador de severidad y detector de acoso sexual vs molestias
    │
    ├── services/                       # Capa de comunicación HTTP, criptografía, geolocalización y reportes
    │   ├── api.ts                      # Cliente HTTP fetch nativo con JWT, AbortController y apiServicio
    │   ├── dashboardApi.ts             # DAO REST para gráficos anclados (/dashboard/graficos-anclados) y radar (/dashboard/radar)
    │   ├── generadorReportes.ts        # Exportador de presentaciones ejecutivas en PDF e informes Excel
    │   ├── adaptadorRespuestasGraficos.ts # Transforma respuestas crudas en segmentos porcentuales para barras/pastel
    │   ├── calculadorClimaService.ts   # Algoritmo ponderado de salud global del clima laboral (0% - 100%)
    │   ├── cryptoService.ts            # Cifrado AES-GCM 256 bits, hashing SHA-256 y purga de rastros locales
    │   ├── deviceService.ts            # Re-exportador unificado de uuidService.ts y ubicacionService.ts
    │   ├── uuidService.ts              # Generación de huella de dispositivo anónima (UUID v4) y marcas de tiempo
    │   ├── ubicacionService.ts         # Captura GPS del navegador, geocodificación inversa y fallback por IP
    │   ├── indexedDbService.ts         # Almacenamiento binario local en IndexedDB para adjuntos y cachés grandes
    │   └── reportesPdf/                # Motor modular de diapositivas HTML/SVG para impresión PDF y hojas Excel
    │
    ├── ia/                             # Motor de Inteligencia Artificial y Análisis Psicosocial
    │   ├── index.ts                    # Fachada unificada del módulo IA
    │   ├── clienteOllama.ts            # Conector HTTP hacia Ollama directo o vía proxy backend (/api/ia/estado)
    │   ├── analisisAbiertas.ts         # Análisis de sentimiento y clasificación temática de respuestas abiertas
    │   ├── analizadorAlertasPorPersona.ts # Agrupador de alertas psicosociales por colaborador/dispositivo evaluado
    │   ├── autocompletarAlertas.ts     # Generador automático de palabras clave y protocolos para nuevas alertas
    │   ├── deteccionMenciones.ts       # Extractor de nombres propios y menciones de jefes/compañeros en texto libre
    │   ├── tiposIA.ts                  # Contratos de datos para inferencia y clasificación IA
    │   └── utilidadesUI.ts             # Formateadores visuales de badges de sentimiento y severidad
    │
    ├── asistenteOllama/                # Copiloto Administrativo Flotante (Ollama llama3)
    │   ├── useCopilotoAdmin.ts         # Composable que sugiere alertas, gráficos anclados y mejoras de preguntas
    │   ├── servicioAsistenteOllama.ts  # Cliente de endpoints /api/ia/copiloto-sugerencias e informe detallado PDF
    │   └── tiposAsistente.ts           # Tipos para sugerencias en 1 clic e InformeDetalladoPdfIA
    │
    ├── vistas/                         # Páginas principales asociadas a Vue Router
    │   ├── Inicio/
    │   │   └── HeroPrincipal.vue       # Portada 3D con acceso a encuestas anónimas y portal administrativo
    │   ├── Autenticacion/
    │   │   └── LoginView.vue           # Inicio de sesión corporativo con validación de dominio y recuperación
    │   ├── Encuestas/
    │   │   └── ResponderEncuestaView.vue # Interfaz paso a paso para que el colaborador responda de forma anónima
    │   ├── Proyectos/
    │   │   └── ProyectosView.vue       # Gestión de encuestas, editor de las 32 preguntas, QR y ciclo de cierre
    │   ├── Dashboard/
    │   │   └── DashboardView.vue       # Centro analítico: KPIs, Radar, Gráficos Anclados, Alertas, Cuentas y Reportes
    │   ├── Configuracion/
    │   │   └── ConfiguracionView.vue   # Perfil, Fotografía en BD, Contraseña, Asistente IA, Manuales y Riesgo
    │   └── Comunes/
    │       ├── VistaGenerica.vue       # Plantilla reutilizable para vistas informativas (Soporte, Búsqueda, etc.)
    │       └── Error404View.vue        # Página de ruta no encontrada
    │
    └── componentes/                    # Componentes visuales organizados por dominio funcional
        ├── Comunes/                    # Menu.vue, SpotlightModal.vue, ToastNotificaciones.vue, ModalInactividad.vue, EarthBackground.vue
        ├── Dashboard/                  # Tarjetas KPI, Gráfico Radar, Gráficos Anclados (Barras/Pastel), Pestañas de Alertas y Cuentas
        ├── Proyectos/                  # Tarjetas de encuestas, Modal editor de preguntas, Generador de enlaces/QR
        ├── Encuestas/                  # Controles Likert, bloques de preguntas, barra de progreso y pantalla de éxito
        ├── Notificaciones/             # Ventana flotante arrastrable (NotificacionesFlotante.vue) y detalle de alertas
        ├── AsistenteOllama/            # CopilotoAdminFlotante.vue y tarjetas de sugerencias interactivas (Sí/No)
        ├── Configuracion/              # PerfilFotoUploader, PerfilFormularioDatos, PerfilCambioContrasena, PerfilPermisosCard
        ├── Cuentas/                    # Tablas y modales de gestión de usuarios administrativos y roles RBAC
        └── Errores/                    # ContenedorError.vue y modales de cumplimiento legal y diagnóstico
```

---

## 4. Gestión de Estado sin Pinia ni Vuex (Singleton Composables)

El proyecto prescinde deliberadamente de librerías externas como Pinia o Vuex y utiliza el patrón **Singleton Composable** nativo de la Composition API de Vue 3.

### ¿Cómo funciona?
1. **Estado Reactivo a Nivel de Módulo**: Las referencias reactivas (`const usuarioActual = ref(...)`, `const encuestas = ref(...)`, `const cuentas = ref(...)`) se declaran **fuera** de la función `export function useXyz()`. Al ser módulos ES6, JavaScript evalúa el archivo una sola vez y comparte la misma instancia reactiva en memoria entre todas las vistas y componentes que importen el composable.
2. **Hidratación Inmediata + Sincronización con PostgreSQL**:
   - Al arrancar, el almacén hidrata su estado inicial desde `localStorage` para ofrecer **renderizado instantáneo (0 ms de bloqueo)**.
   - Acto seguido, dispara en segundo plano la petición HTTP hacia la API REST del backend (`/api/cuentas`, `/api/encuestas`, `/api/respuestas`, `/api/dashboard/*`) usando `src/services/api.ts`.
   - Cuando PostgreSQL responde, el estado reactivo se actualiza automáticamente en todas las pantallas abiertas y se refresca la caché local.
3. **Tolerancia a Fallos (Resiliencia Offline/Contingencia)**: Si el contenedor backend o la red experimentan una caída temporal, los almacenes mantienen la operatividad mediante la caché local sincronizada sin romper la interfaz ni perder el trabajo del administrador.

---

## 5. Guía Paso a Paso al Copiar o Clonar el Proyecto

Cuando copies, clones o despliegues este proyecto en un nuevo equipo o servidor, sigue esta lista de verificación:

### Paso 1: Configurar Variables de Entorno (`frontend/.env`)
Por defecto, el frontend funciona sin necesidad de crear un archivo `.env` porque `obtenerApiBaseUrl()` en `src/services/api.ts` utiliza la ruta relativa `/api`. Sin embargo, si deseas apuntar a un backend remoto o a un servidor Ollama externo, crea `frontend/.env`:

```env
# Ruta base de la API REST (por defecto: /api, redirigido por Vite o Nginx)
VITE_API_URL=/api

# (Opcional) URL directa a Ollama si no deseas pasar por el proxy del backend (/api/ia)
# VITE_OLLAMA_URL=http://localhost:11434

# Modelo LLM por defecto para análisis psicosocial y Copiloto
VITE_OLLAMA_MODEL=llama3
```

### Paso 2: Entender el Proxy de Desarrollo en Vite (`frontend/vite.config.ts`)
En modo desarrollo (`npm run dev`), Vite levanta el frontend en `http://localhost:5173` y redirige automáticamente cualquier petición que comience por `/api` hacia el backend local en `http://127.0.0.1:3001`:
- Si el backend en el puerto `3001` está apagado, el interceptor personalizado de `vite.config.ts` captura el error `ECONNREFUSED` y devuelve un JSON controlado `HTTP 503` (`{ ok: false, error: 'Backend no disponible en el puerto 3001.' }`) evitando que Vite colapse.
- Asegúrate de iniciar el backend (`cd ../backend && npm run dev`) o los contenedores Docker antes de probar operaciones de escritura en PostgreSQL.

### Paso 3: Entender el Proxy Inverso de Producción en Nginx (`frontend/nginx.conf`)
Cuando el proyecto se empaqueta con Docker (`docker-compose up --build`), el contenedor del frontend compila los estáticos en `/usr/share/nginx/html` y los sirve mediante **Nginx** en el puerto `80`:
- **Rutas SPA (`location /`)**: Redirige cualquier ruta de Vue Router (`try_files $uri $uri/ /index.html`) hacia `index.html` con cabeceras `Cache-Control: no-store, no-cache` para garantizar que los usuarios siempre reciban la última versión desplegada.
- **Assets con Hash (`location /assets/`)**: Activa caché inmutable de 1 año (`max-age=31536000, immutable`) para los bundles JS/CSS generados por Vite.
- **Proxy Inverso hacia Backend (`location /api/`)**: Redirige de forma transparente todo el tráfico `/api/` hacia el servicio interno de la red Docker `http://backend:3000/api/` con soporte para subidas de fotografías de perfil de hasta `20MB` (`client_max_body_size 20M`).
