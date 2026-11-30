# 📘 Manual Técnico Maestro y Guía de Onboarding para Desarrolladores — HablandoContigo

> **Propósito de este documento:** Este manual explica en profundidad **cómo funciona internamente cada pieza del proyecto**, **qué dependencias se deben instalar y por qué**, **cómo está estructurado cada directorio y archivo del código fuente**, y **qué archivos/configuraciones exactas hay que añadir cuando se copia o clona el proyecto** en un nuevo equipo de desarrollo o servidor de producción.

---

## 📑 Índice General

1. [Visión General y Cómo Funciona el Proyecto](#-1-visión-general-y-cómo-funciona-el-proyecto)
2. [Ciclo de Vida Completo de una Petición (End-to-End)](#-2-ciclo-de-vida-completo-de-una-petición-end-to-end)
3. [Catálogo Detallado de Dependencias a Instalar](#-3-catálogo-detallado-de-dependencias-a-instalar)
4. [Estructura Detallada del Proyecto (Archivo por Archivo)](#-4-estructura-detallada-del-proyecto-archivo-por-archivo)
5. [Guía Exacta: ¿Qué Hay Que Añadir Si Se Copia el Proyecto?](#-5-guía-exacta-qué-hay-que-añadir-si-se-copia-el-proyecto)
6. [Modelo de Base de Datos PostgreSQL (Tablas, Triggers e Índices)](#-6-modelo-de-base-de-datos-postgresql-tablas-triggers-e-índices)
7. [Seguridad, Autenticación JWT y Matriz de Roles (RBAC)](#-7-seguridad-autenticación-jwt-y-matriz-de-roles-rbac)
8. [Motor de Inteligencia Artificial (Ollama + Respaldo Heurístico)](#-8-motor-de-inteligencia-artificial-ollama--respaldo-heurístico)
9. [Guía para Extender el Proyecto (Nuevos Desarrolladores)](#-9-guía-para-extender-el-proyecto-nuevos-desarrolladores)

---

## 🧭 1. Visión General y Cómo Funciona el Proyecto

**HablandoContigo** es una plataforma web empresarial diseñada para evaluar el **Clima Organizacional**, medir el **eNPS (Employee Net Promoter Score)**, detectar tempranamente **Alertas Psicosociales** (acoso laboral, sobrecarga/burnout, fallas de liderazgo, deserción) y generar **Informes Ejecutivos asistidos por Inteligencia Artificial**.

### Principios Arquitectónicos

1. **Separación Clara de Responsabilidades (Monorepo de 3 Capas)**:
   - **`frontend/`**: Aplicación SPA en **Vue 3.5 + TypeScript + Vite 8 + TailwindCSS 4**. No utiliza Pinia ni Vuex; en su lugar implementa **Almacenes Reactivos Modulares** (`src/Almacenes/*.ts`) basados en `ref` y `computed` a nivel de módulo (patrón *Singleton Composable*), sincronizados con el backend REST y respaldados en `localStorage` para tolerancia a fallos.
   - **`backend/`**: Servidor API REST en **Node.js + Express 4 + TypeScript**. Sigue una arquitectura en capas (`routes` $\rightarrow$ `middlewares` $\rightarrow$ `controllers` $\rightarrow$ `services` $\rightarrow$ `config/db`).
   - **`docker/`**: Infraestructura contenerizada con **PostgreSQL 16 Alpine** (almacenamiento híbrido relacional + `JSONB`), **Ollama** (inferencia local de modelos LLM como `llama3`) y **Nginx Alpine** (servidor web de producción y proxy inverso).

2. **Confidencialidad por Diseño**:
   - Los colaboradores responden encuestas a través de `/responder/:id` sin necesidad de iniciar sesión.
   - Cada envío genera una huella de dispositivo anónima (`dispositivo_uuid`) mediante `deviceService.ts` y permite opcionalmente que el colaborador deje sus datos en el paso final (`IdentificacionVoluntaria.vue`).

3. **Alta Resiliencia (Cero Caídas por Servicios Externos)**:
   - Si el motor de IA **Ollama** no está disponible o tarda demasiado, los servicios del backend (`backend/src/services/ia/` y `backend/src/asistenteIA/`) conmutan automáticamente a un **Motor Analítico Heurístico Local** basado en diccionarios léxicos de riesgos psicosociales, garantizando que el usuario siempre reciba conclusiones, alertas y reportes PDF sin errores.

---

## 🔄 2. Ciclo de Vida Completo de una Petición (End-to-End)

### Flujo 1: Cuando un Colaborador Responde la Encuesta (`/responder/enc-001`)

1. **Carga del Cuestionario**:
   - `ResponderEncuestaView.vue` invoca a `useEncuestas()` (`frontend/src/Almacenes/useEncuestas.ts`).
   - `sincronizadorBackend.ts` realiza `GET /api/encuestas/enc-001`.
   - En el backend, `consultarEncuestasControlador.ts` consulta `encuestas` y `preguntas` (ordenadas por `secuencia ASC`) en PostgreSQL y las transforma mediante `encuestasMapperService.ts`.
2. **Interacción y Bifurcaciones**:
   - `useBifurcacionesCola.ts` evalúa cada respuesta del colaborador.
   - Si el colaborador marca una opción negativa (p. ej. puntuación $\le 2$ o respuesta crítica) y la pregunta tiene `solicitarPorQueSiNegativo: true`, `EncuestaPreguntaProfundizacion.vue` solicita el motivo detallado.
   - `useCronometroPregunta.ts` mide el tiempo invertido y `useInactividad.ts` monitorea pausas prolongadas.
3. **Envío y Registro Transaccional**:
   - Al finalizar, `servicioRespuestas.ts` envía `POST /api/respuestas` con el arreglo JSON de respuestas, duración y alertas preliminares.
   - En el backend, `registroRespuestasControlador.ts` abre una transacción SQL (`BEGIN`), normaliza el puntaje general (`NUMERIC(5,2)`), inserta el registro en la tabla `respuestas` y hace `COMMIT`.
   - El trigger de PostgreSQL `trg_actualizar_metricas_encuesta()` se dispara automáticamente tras el `INSERT` y recalcula `total_respuestas`, `puntaje_promedio` y `alertas_registradas` en la tabla `encuestas`.

### Flujo 2: Cuando un Administrador Abre el Dashboard (`/dashboard`)

1. **Verificación de Sesión y Rol (RBAC)**:
   - `router/index.ts` ejecuta `beforeEach`. Verifica en `useAutenticacion.ts` que exista un token JWT válido y que el rol del usuario esté dentro de `rolesPermitidos` (`Super Administrador`, `Administrador`, `Analista RRHH`). Si un visitante no autenticado entra a `/portal-anonimo`, se muestra únicamente la vista pública resumida (`DashboardColaboradorAnonimo.vue`).
2. **Cálculo de Indicadores**:
   - `DashboardView.vue` solicita datos a `useDashboardStats.ts`, `useEstadisticas.ts` y `useEncuestas.ts`.
   - El backend (`dashboardService.ts`, `calculadorClimaEnps.ts`, `calculadorRetencionRadar.ts`) agrega las respuestas en PostgreSQL y devuelve:
     - Salud promedio (1 a 5), porcentaje de clima favorable y **eNPS** (`% Promotores - % Detractores`).
     - Puntuación por dimensión para el gráfico **Radar** frente a la meta configurada.
     - Distribución real por antigüedad e índice de retención.
     - Áreas con conflicto y alertas psicosociales detectadas.

---

## 📦 3. Catálogo Detallado de Dependencias a Instalar

### 3.1. Dependencias del Backend (`backend/package.json`)

Comando de instalación:
```bash
cd backend
npm install
```

| Paquete | Tipo | Versión | ¿Para qué se usa exactamente en el código? |
| :--- | :---: | :---: | :--- |
| `express` | Producción | `^4.21.2` | Servidor HTTP, enrutamiento modular (`/api/*`), parseo de JSON (`express.json`) y manejo de errores en `src/index.ts`. |
| `pg` | Producción | `^8.13.1` | Pool de conexiones a PostgreSQL 16 (`Pool` en `src/config/db.ts`), consultas parametrizadas (`$1, $2`) y transacciones (`BEGIN/COMMIT`). |
| `jsonwebtoken` | Producción | `^9.0.3` | Firma de tokens JWT en `loginControlador.ts` (`jwt.sign`) y validación en `authMiddleware.ts` (`jwt.verify`). |
| `bcryptjs` | Producción | `^3.0.3` | Comparación y generación de hashes Blowfish (`$2a$` / `$2b$`) en Node.js como respaldo complementario a `pgcrypto` de PostgreSQL. |
| `cors` | Producción | `^2.8.5` | Middleware de control de orígenes permitidos (`CORS_ORIGIN`, `FRONTEND_URL`, LAN) en `src/index.ts`. |
| `dotenv` | Producción | `^16.4.7` | Carga de variables desde `.env` hacia `process.env` al inicio del proceso (`import 'dotenv/config'`). |
| `typescript` | Desarrollo | `^5.7.2` | Compilación estática de `.ts` a JavaScript ESM en `dist/` mediante `npm run build` (`tsc`). |
| `tsx` | Desarrollo | `^4.19.2` | Ejecución directa de TypeScript con recarga automática en desarrollo (`npx tsx watch src/index.ts`). |
| `@types/*` | Desarrollo | Varios | Tipos de TypeScript para `node`, `express`, `pg`, `jsonwebtoken`, `bcryptjs` y `cors`. |

---

### 3.2. Dependencias del Frontend (`frontend/package.json`)

Comando de instalación:
```bash
cd frontend
npm install
```

| Paquete | Tipo | Versión | ¿Para qué se usa exactamente en el código? |
| :--- | :---: | :---: | :--- |
| `vue` | Producción | `^3.5.41` | Motor reactivo de componentes UI (`ref`, `computed`, `watch`, `onMounted`, `<script setup>`). |
| `vue-router` | Producción | `^5.2.0` | Enrutamiento SPA (`createRouter`, `createWebHistory`) y guardias de seguridad RBAC en `src/router/index.ts`. |
| `lucide-vue-next` | Producción | `^1.0.0` | Iconos SVG como componentes Vue utilizados en botones, tarjetas, menús y alertas. |
| `three` | Producción | `^0.185.1` | Renderizado WebGL 3D del planeta interactivo, atmósfera shader, partículas y arcos en `src/componentes/Inicio/Planeta3D/geometriaPlaneta.ts`. |
| `d3-geo` | Producción | `^3.1.1` | Cálculos de proyección geográfica y polígonos continentales para el globo 3D en `datosGeograficos.ts`. |
| `vite` | Desarrollo | `^8.1.5` | Servidor de desarrollo (`:5173`), proxy inverso hacia `:3001` y empaquetador de producción con `manualChunks`. |
| `@vitejs/plugin-vue` | Desarrollo | `^6.0.8` | Compilador de Single-File Components (`.vue`) para Vite. |
| `tailwindcss` / `@tailwindcss/vite` | Desarrollo | `^4.3.3` | Motor de estilos CSS utilitarios con soporte nativo de modo oscuro (`dark:`). |
| `typescript` / `vue-tsc` | Desarrollo | `~6.0.0` / `^3.3.7` | Verificación de tipos estricta (`npm run type-check`) sobre plantillas Vue y módulos TypeScript. |

---

## 🗂️ 4. Estructura Detallada del Proyecto (Archivo por Archivo)

### 4.1. Raíz e Infraestructura (`/` y `/docker`)

- **`package.json`**: Define atajos globales para ejecutar desde la raíz:
  - `npm run dev` / `npm run dev:frontend`: Inicia Vite en `frontend/`.
  - `npm run dev:backend`: Inicia `tsx watch` en `backend/`.
  - `npm run build:backend` / `npm run build:frontend`: Compila ambos proyectos para producción.
  - `npm run docker:up` / `npm run docker:down`: Levanta o detiene el clúster Docker.
- **`docker-compose.yml`**: Define los 4 contenedores (`postgres-db`, `ollama`, `backend`, `frontend`), la red bridge `app-network` y los volúmenes persistentes `pgdata` y `ollama_data`.
- **`docker/Dockerfile.backend`**: Imagen `node:22-alpine`, instala dependencias, compila TypeScript (`npm run build`), elimina paquetes de desarrollo (`npm prune --omit=dev`), define `HEALTHCHECK` contra `/api/health` y arranca con `npm start`.
- **`docker/Dockerfile.frontend`**: Construcción en 2 etapas: Etapa 1 (`node:22-alpine`) compila el bundle estático con Vite en `/app/dist`; Etapa 2 (`nginx:alpine`) sirve `/usr/share/nginx/html` usando `frontend/nginx.conf`.
- **`docker/init/01-init.sql`**: Script SQL maestro ejecutado automáticamente al crear el contenedor PostgreSQL.

---

### 4.2. Backend (`backend/src/`)

```text
backend/src/
├── index.ts                          # Servidor Express, CORS, headers de seguridad, rate-limiting y apagado elegante
├── config/
│   └── db.ts                         # Pool PostgreSQL, migraciones automáticas no destructivas y seed de 'enc-001'
├── data/
│   └── preguntas.json                # Catálogo base de 32 preguntas para sembrar 'enc-001' cuando la BD está vacía
├── middlewares/
│   └── authMiddleware.ts             # verificarToken (obligatorio), verificarTokenFlexible (opcional) y exigirRol (RBAC)
├── routes/
│   ├── authRoutes.ts                 # POST /login, /logout, /cambiar-contrasena, /desactivar | GET /me | PUT /perfil
│   ├── cuentasRoutes.ts              # GET /, POST /, PUT /:id, DELETE /:id (protegido por rol)
│   ├── encuestasRoutes.ts            # GET /, GET /:id, POST /, PUT /:id, DELETE /:id
│   ├── preguntasRoutes.ts            # GET /, POST /, PUT /:id, DELETE /:id
│   ├── respuestasRoutes.ts           # POST / (público), GET /metricas/:id, GET /, DELETE /limpiar, DELETE /:id
│   ├── dashboardRoutes.ts            # GET /stats, /retencion, /radar, /graficos-anclados | POST/DELETE configuraciones
│   ├── historicoRoutes.ts            # GET /, POST /, DELETE /:id
│   └── iaRoutes.ts                   # POST /analizar-respuesta, /conclusiones, /resumen-comentarios, /sugerencias-admin, /informe-detallado-pdf
├── controllers/
│   ├── auth/
│   │   ├── loginControlador.ts       # Autenticación híbrida (pgcrypto + bcrypt) y emisión de JWT
│   │   ├── perfilControlador.ts      # Lectura (me) y actualización de perfil y avatar en tabla usuarios
│   │   └── contrasenaControlador.ts  # Cambio de clave (validando clave actual) y desactivación de cuenta
│   ├── encuestas/
│   │   ├── consultarEncuestasControlador.ts # Obtiene encuestas con sus preguntas anidadas y configuración de alertas
│   │   └── mutacionEncuestasControlador.ts  # Upsert transaccional de encuesta + preguntas y borrado transaccional
│   ├── respuestas/
│   │   ├── consultarRespuestasControlador.ts # Consulta respuestas filtradas por encuesta y calcula métricas rápidas
│   │   └── registroRespuestasControlador.ts  # Inserta respuestas en transacción y trunca/limpia respuestas
│   ├── cuentasController.ts          # CRUD de cuentas con bloqueo anti-escalamiento de privilegios
│   ├── dashboardController.ts        # Endpoints de KPIs, retención, metas de radar y gráficos anclados por encuesta
│   ├── historicoController.ts        # CRUD de cierres de periodos históricos anuales
│   ├── iaController.ts               # Controladores para análisis NLP de respuestas y síntesis de comentarios
│   └── preguntasController.ts        # CRUD individual de preguntas preservando es_obligatoria y metadata JSONB
├── services/
│   ├── dashboard/
│   │   ├── tiposMetricas.ts          # Interfaces TypeScript de métricas consolidadas del dashboard
│   │   ├── calculadorClimaEnps.ts    # Cálculo matemático de salud promedio, eNPS y desglose por departamentos
│   │   └── calculadorRetencionRadar.ts # Cálculo de antigüedad, índice de retención, conflictos y radar
│   ├── ia/
│   │   ├── clienteOllama.ts          # Descubrimiento automático de endpoint Ollama y generación con timeout
│   │   ├── analizadorTextoAbierto.ts # Detección de sentimiento y alertas críticas en respuestas abiertas
│   │   └── sintesisComentarios.ts    # Resumen ejecutivo de comentarios con Ollama y análisis heurístico de polaridad
│   ├── dashboardService.ts           # Orquestador que une clima, eNPS, radar y preguntas de mayor malestar
│   └── encuestasMapperService.ts     # Transformación bidireccional entre filas SQL y contratos JSON del frontend
└── asistenteIA/
    ├── tiposAsistente.ts             # Contratos TypeScript para el Copiloto Admin e Informes PDF
    ├── asistenteController.ts        # Controladores HTTP para sugerencias admin e informe detallado PDF
    ├── generadorSugerenciasIA.ts     # Genera alertas, gráficos recomendados y mejoras de preguntas con Ollama
    └── analizadorInformePdfIA.ts     # Genera fortalezas, debilidades y conclusiones ejecutivas para exportar a PDF
```

---

### 4.3. Frontend (`frontend/src/`)

```text
frontend/src/
├── main.ts                           # Punto de entrada: crea la app Vue, monta el router y carga main.css
├── main.css                          # Importación de TailwindCSS 4, fuentes y animaciones globales
├── App.vue                           # Layout raíz: barra de progreso, RouterView, Toast, SpotlightModal y modales legales
├── router/
│   └── index.ts                      # Definición de rutas públicas, portal anónimo y rutas protegidas con RBAC
├── shared/types/
│   ├── common.types.ts               # Tipos de RolCuenta, PermisosRol, matriz RBAC y departamentos
│   └── dashboard.types.ts            # Interfaces de KPIs, alertas y segmentos gráficos
├── Config/
│   ├── preguntas.json                # Catálogo base de preguntas en el cliente (respaldo offline)
│   ├── preguntasCuestionario.ts      # Tipado y exportación del cuestionario base
│   └── versionApp.ts                 # Metadatos de versión y notas de lanzamiento
├── services/
│   ├── api.ts                        # Cliente HTTP centralizado (solicitarApi) con Bearer token y manejo de timeouts
│   ├── dashboardApi.ts               # Cliente REST para endpoints de /api/dashboard/*
│   ├── cryptoService.ts              # Hashing SHA-256 nativo con Web Crypto API (crypto.subtle)
│   ├── deviceService.ts              # Generación de UUID persistente de dispositivo y metadatos de sesión
│   ├── calculadorClimaService.ts     # Utilidades matemáticas de normalización de puntajes
│   ├── adaptadorRespuestasGraficos.ts # Transforma respuestas crudas en series para gráficos de barras y pastel
│   ├── diasHabilesService.ts         # Cálculo de fechas y días hábiles para reportes
│   ├── generadorReportes.ts          # Generador de Informes Ejecutivos PDF (con sanitización HTML anti-XSS) y Excel
│   └── reportesPdf/                  # Submódulos de estilos de impresión, gráficos SVG, slides IA y exportación Excel
├── Almacenes/                        # Stores reactivos (Composables Singleton)
│   ├── useAutenticacion.ts           # Login, logout, sesión activa, cambio de clave, desactivación y permisosUsuario
│   ├── auth/                         # Submódulos de autenticación (tiposAuth, servicioPerfilUsuario, avatarOptimizer, respaldoCorporativo)
│   ├── useEncuestas.ts               # Estado global de proyectos/encuestas y respuestas con sincronización al backend
│   ├── encuestas/                    # Submódulos (estadoEncuestas, sincronizadorBackend, servicioProyectos, servicioRespuestas, servicioDatosPrueba)
│   ├── useDashboardStats.ts          # Métricas reactivas de alto nivel para el Dashboard
│   ├── useEstadisticas.ts            # Motor analítico de desglose por pregunta, radar, matriz y antigüedad
│   ├── estadisticas/                 # Calculadores especializados (radar, desglose, antigüedad, conclusiones por área)
│   ├── useCuentas.ts                 # CRUD reactivo de cuentas administrativas conectado a /api/cuentas
│   ├── useAnclajeGraficos.ts         # Gestión de gráficos anclados por el administrador
│   ├── useHistoricoPeriodos.ts       # Gestión y comparativa de cierres históricos anuales
│   ├── useTiposAlertas.ts            # Catálogo configurable de los 11 tipos de alertas psicosociales
│   ├── useNotificaciones.ts          # Bandeja de notificaciones y seguimiento de estados de alerta
│   ├── useSesionSegura.ts            # Expiración de sesión por inactividad administrativa
│   ├── useHighlight.ts               # Estado del buscador rápido (Spotlight ⌘K) y resaltado de elementos
│   ├── useTheme.ts                   # Conmutador de tema claro / oscuro persistente
│   ├── useToast.ts                   # Sistema de notificaciones emergentes (Toasts)
│   └── useLegal.ts                   # Control de modales de términos, privacidad, cookies y consentimiento
└── vistas/ & componentes/            # Vistas de página y más de 90 componentes UI modulares
```

---

## 🛠️ 5. Guía Exacta: ¿Qué Hay Que Añadir Si Se Copia el Proyecto?

Cuando se copia la carpeta del proyecto o se clona desde Git en otro computador o servidor, **nunca se copian las carpetas `node_modules/` ni los archivos `.env` con credenciales reales**. Un nuevo desarrollador debe añadir exactamente lo siguiente:

### Checklist Rápido de Archivos a Añadir

| Archivo / Recurso a Añadir | Ubicación Exacta | ¿Cómo se crea? | ¿Es obligatorio? |
| :--- | :--- | :--- | :---: |
| **1. Variables de entorno raíz** | `/HablandoContigo/.env` | Copiando `.env.example` $\rightarrow$ `.env` | ✅ Sí (para Docker) |
| **2. Variables de entorno Backend** | `/HablandoContigo/backend/.env` | Copiando `backend/.env.example` $\rightarrow$ `backend/.env` | ✅ Sí (para desarrollo local) |
| **3. Variables de entorno Frontend** | `/HablandoContigo/frontend/.env` | Copiando `frontend/.env.example` $\rightarrow$ `frontend/.env` | Opcional (usa `/api` por defecto) |
| **4. Paquetes Node del Backend** | `/HablandoContigo/backend/node_modules` | Ejecutando `cd backend && npm install` | ✅ Sí |
| **5. Paquetes Node del Frontend** | `/HablandoContigo/frontend/node_modules` | Ejecutando `cd frontend && npm install` | ✅ Sí |
| **6. Modelo LLM en Ollama** | Volumen `ollama_data` o instalación local | Ejecutando `ollama pull llama3` | Recomendado (tiene fallback local) |

---

### Detalle de Variables de Entorno que Debes Configurar

#### A. Archivo `/HablandoContigo/.env` (Raíz — Usado por Docker Compose)
```env
# Puerto interno del contenedor backend
PORT=3000
NODE_ENV=production

# URL pública donde los usuarios abren el frontend (ajustar IP o dominio en producción)
FRONTEND_URL=http://localhost:8085
CORS_ORIGIN=http://localhost:8085,http://localhost:5173

# Credenciales de PostgreSQL 16
POSTGRES_DB=mi_base_datos
POSTGRES_USER=postgres
POSTGRES_PASSWORD=ReemplazarPorPasswordFuerte2026!
POSTGRES_PORT=5433

# Configuración de Ollama IA
OLLAMA_PORT=11435
OLLAMA_MODEL=llama3

# Clave secreta para firmar JWT (usar una cadena aleatoria de al menos 64 caracteres)
JWT_SECRET=ReemplazarPorClaveSecretaAleatoriaDe64CaracteresMinimo_2026_HablandoContigo
JWT_EXPIRES_IN=7d
```

#### B. Archivo `/HablandoContigo/backend/.env` (Usado al correr `npm run dev:backend`)
```env
# IMPORTANTE: En desarrollo local usar PORT=3001 porque vite.config.ts redirige /api a 127.0.0.1:3001
PORT=3001
NODE_ENV=development

# Conexión al contenedor PostgreSQL expuesto en el puerto 5433 (o 5432 si es Postgres nativo)
DB_HOST=127.0.0.1
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=ReemplazarPorPasswordFuerte2026!
DB_NAME=mi_base_datos

# Conexión a Ollama local (11434) o en Docker (11435)
OLLAMA_HOST=http://127.0.0.1:11435
OLLAMA_MODEL=llama3

#Debe coincidir con el secreto JWT
JWT_SECRET=ReemplazarPorClaveSecretaAleatoriaDe64CaracteresMinimo_2026_HablandoContigo
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8085
```

---

## 🗄️ 6. Modelo de Base de Datos PostgreSQL (Tablas, Triggers e Índices)

El esquema se define en `docker/init/01-init.sql` y se mantiene actualizado mediante migraciones idempotentes en `backend/src/config/db.ts`:

1. **`usuarios`**:
   - Almacena las cuentas administrativas (`id UUID`, `nombre`, `email UNIQUE`, `password_hash`, `rol`, `departamento`, `avatar TEXT`, `foto_url TEXT`, `biografia`, `telefono`, `estado`).
   - **Trigger `trigger_hash_password` (`trg_hash_password_usuarios`)**: Antes de cualquier `INSERT` o `UPDATE OF password_hash`, si el valor no comienza con `$2` (formato bcrypt), lo encripta automáticamente en motor con `crypt(NEW.password_hash, gen_salt('bf', 10))`.
2. **`cuentas` (VIEW)**:
   - Vista de lectura sobre `usuarios` que proyecta los campos de perfil excluyendo `password_hash` por seguridad.
3. **`encuestas`**:
   - Almacena cada campaña o proyecto de clima (`id VARCHAR(100)`, `titulo`, `descripcion`, `departamento`, `estado`, `total_respuestas`, `alertas_registradas`, `puntaje_promedio NUMERIC(5,2)`, `metadata JSONB`).
   - En `metadata` se persisten también las metas del gráfico Radar (`radarMetas`) y los gráficos anclados (`graficosAnclados`).
4. **`preguntas`**:
   - Preguntas asociadas a una encuesta (`id_encuesta REFERENCES encuestas(id) ON DELETE CASCADE`, `secuencia`, `bloque_id`, `categoria`, `texto`, `tipo`, `opciones JSONB`, `es_obligatoria`, `metadata JSONB`).
5. **`respuestas`**:
   - Envíos de los colaboradores (`id_respuesta`, `id_encuesta`, `dispositivo_uuid`, `ubicacion JSONB`, `duracion_segundos`, `puntaje_general NUMERIC(5,2)`, `alertas_detectadas JSONB`, `categorias_alerta JSONB`, `respuestas JSONB`).
   - **Trigger `trigger_actualizar_metricas` (`trg_actualizar_metricas_encuesta`)**: Se ejecuta tras cada `INSERT` o `DELETE` en `respuestas` y actualiza en tiempo real `total_respuestas`, `puntaje_promedio` y `alertas_registradas` en la tabla `encuestas`.
6. **`historico_periodos`**:
   - Instantáneas de cierres anuales (`id`, `id_encuesta`, `titulo_periodo`, `anio`, `total_respuestas`, `puntaje_promedio NUMERIC(5,2)`, `porcentaje_satisfaccion`, `desglose_bloques JSONB`).
7. **`alertas_config` y `notificaciones`**:
   - Configuración de niveles de severidad de alertas y registro de notificaciones administrativas.

---

## 🔐 7. Seguridad, Autenticación JWT y Matriz de Roles (RBAC)

1. **Autenticación Híbrida (`pgcrypto` + `bcryptjs`)**:
   - En `loginControlador.ts`, la contraseña se verifica primero en PostgreSQL mediante `password_hash = crypt($1, password_hash)` y, como segundo nivel de compatibilidad, con `bcrypt.compare()` en Node.js.
2. **Protección Anti-Escalamiento**:
   - En `cuentasController.ts`, ningún usuario con rol inferior a `Super Administrador` puede crear cuentas con rol `Super Administrador`, ascender su propio rol ni editar/suspender a un `Super Administrador`.
3. **Protección de Sesión en Frontend**:
   - `obtenerUsuarioInicial()` (`frontend/src/Almacenes/auth/tiposAuth.ts`) exige que exista un token JWT en `localStorage` antes de hidratar la sesión y bloquea cualquier intento de sobreescribir `id` o `rol` desde datos cacheados localmente.
4. **Sanitización Anti-XSS en Reportes PDF**:
   - `generadorReportes.ts`, `generadorSlidesConclusionesIA.ts` y `generadorGraficosSvgPdf.ts` escapan todos los caracteres especiales HTML (`&`, `<`, `>`, `"`, `'`) antes de construir el documento imprimible.

---

## 🤖 8. Motor de Inteligencia Artificial (Ollama + Respaldo Heurístico)

El proyecto integra IA en dos niveles:
1. **Cliente Ollama en Backend (`backend/src/services/ia/clienteOllama.ts`)**:
   - Descubre automáticamente la URL activa de Ollama (`process.env.OLLAMA_HOST`, contenedor `http://ollama:11434` o `http://127.0.0.1:11434`) y reutiliza la conexión verificada.
2. **Módulos de IA**:
   - **Análisis de Texto Abierto (`analizadorTextoAbierto.ts`)**: Evalúa comentarios libres buscando indicadores de acoso, burnout o malestar severo.
   - **Síntesis de Comentarios (`sintesisComentarios.ts`)**: Resume comentarios de colaboradores por pregunta o bloque. Si Ollama no responde, analiza la polaridad real (términos positivos vs. negativos) para construir un resumen fiel a los datos.
   - **Copiloto Administrativo (`generadorSugerenciasIA.ts`)**: Sugiere planes de acción, gráficos recomendados para anclar y mejoras de redacción en preguntas.
   - **Analizador de Informe PDF (`analizadorInformePdfIA.ts`)**: Redacta el diagnóstico ejecutivo (fortalezas, debilidades y recomendaciones estratégicas) incluido en la exportación PDF.

---

## 🧑‍💻 9. Guía para Extender el Proyecto (Nuevos Desarrolladores)

### ¿Cómo añadir un nuevo endpoint en el Backend?
1. Crea o edita el controlador en `backend/src/controllers/` usando `pool.query` con parámetros `$1, $2` (nunca concatenes SQL).
2. Registra la ruta en el archivo correspondiente dentro de `backend/src/routes/`.
3. Si la ruta es privada, añade `verificarToken` y `exigirRol(['Super Administrador', 'Administrador'])` desde `backend/src/middlewares/authMiddleware.ts`.
4. Si es un módulo nuevo de rutas, móntalo en `backend/src/index.ts` con `app.use('/api/mi-modulo', miModuloRoutes)`.

### ¿Cómo añadir una nueva vista o pantalla en el Frontend?
1. Crea el componente de vista en `frontend/src/vistas/MiModulo/MiVista.vue`.
2. Registra la ruta en `frontend/src/router/index.ts` especificando `meta: { requiereAuth: true, rolesPermitidos: [...] }` si requiere autenticación.
3. Consume el backend utilizando `solicitarApi()` desde `frontend/src/services/api.ts` (que adjunta automáticamente el encabezado `Authorization: Bearer <token>`).
