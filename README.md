# 🌐 HablandoContigo — Plataforma de Clima Laboral, Bienestar Organizacional y Analítica con IA

**Versión:** `1.1.0`  
**Arquitectura:** Monorepo Full-Stack (`Vue 3 + TypeScript + Vite + TailwindCSS 4` | `Node.js + Express + TypeScript` | `PostgreSQL 16` | `Ollama LLM` | `Docker & Nginx`)

---

## 📋 Tabla de Contenidos

1. [¿Qué es y cómo funciona el proyecto?](#-1-qué-es-y-cómo-funciona-el-proyecto)
2. [Arquitectura y Flujo de Datos](#-2-arquitectura-y-flujo-de-datos)
3. [Requisitos del Sistema y Dependencias a Instalar](#-3-requisitos-del-sistema-y-dependencias-a-instalar)
4. [Estructura Completa del Proyecto](#-4-estructura-completa-del-proyecto)
5. [Guía Paso a Paso: ¿Qué hay que añadir si se copia o clona el proyecto?](#-5-guía-paso-a-paso-qué-hay-que-añadir-si-se-copia-o-clona-el-proyecto)
6. [Modos de Ejecución (Desarrollo Local vs. Producción con Docker)](#-6-modos-de-ejecución-desarrollo-local-vs-producción-con-docker)
7. [Seguridad, Roles (RBAC) y Endpoints de la API REST](#-7-seguridad-roles-rbac-y-endpoints-de-la-api-rest)
8. [Solución de Problemas Frecuentes (Troubleshooting)](#-8-solución-de-problemas-frecuentes-troubleshooting)

---

## 🧠 1. ¿Qué es y cómo funciona el proyecto?

**HablandoContigo** es una plataforma empresarial para la medición confidencial del clima organizacional, detección temprana de alertas psicosociales (acoso, sobrecarga/burnout, riesgos de liderazgo, insatisfacción salarial) y visualización ejecutiva de indicadores de talento humano.

### Flujos Principales del Sistema

1. **Portada Interactiva 3D (`/`) y Portal Colaborador (`/portal-anonimo`)**:
   - Renderiza un globo terráqueo interactivo en 3D con **Three.js** y **d3-geo** (`PlanetaHero3D.vue`).
   - Permite a los colaboradores ingresar a responder la encuesta activa sin necesidad de crear cuenta ni iniciar sesión.
2. **Motor de Encuestas Inteligentes y Bifurcaciones (`/responder/:id`)**:
   - Carga las preguntas configuradas desde PostgreSQL (`GET /api/encuestas/:id`), organizadas por bloques temáticos (*Sentido de Pertenencia, Liderazgo, Condiciones Laborales, Bienestar, etc.*).
   - Soporta múltiples modos de presentación visual (`botones`, `tarjetas`, `slider-horizontal`, `semaforo`, `termometro`, `palanca-sino`) y tipos de pregunta (`multiple`, `escala`, `texto`, `abierta`, `booleano`).
   - **Profundización Condicional**: Si un colaborador selecciona una respuesta negativa o crítica, el sistema despliega dinámicamente un campo de profundización (`solicitarPorQueSiNegativo`) para capturar el contexto cualitativo.
   - **Control de Inactividad**: Detecta pausas prolongadas (`useInactividad.ts`) con alerta visual y sonora mediante Web Audio API.
   - **Detección Automática de Alertas**: Al enviar la respuesta (`POST /api/respuestas`), se analizan tanto las puntuaciones bajas como el texto libre (con soporte de **Ollama IA** y motor heurístico de respaldo) para clasificar alertas por nivel de severidad (`Crítica`, `Alta`, `Moderada`).
3. **Panel de Proyectos y Editor de Cuestionarios (`/proyectos`)**:
   - Permite a los roles autorizados (`Super Administrador`, `Administrador`, `Supervisor`) gestionar encuestas, editar preguntas, configurar bloques, activar/desactivar detección de quejas, probar el cuestionario en vivo y publicar enlaces/códigos de acceso.
4. **Dashboard Ejecutivo y Analítica con IA (`/dashboard`)**:
   - Consolida en tiempo real los indicadores organizacionales desde PostgreSQL (`GET /api/dashboard/stats` y `/api/dashboard/retencion`):
     - **Salud Organizacional General** (escala 1.0 a 5.0 y porcentaje global).
     - **eNPS (Employee Net Promoter Score)**: Clasificación en Promotores, Pasivos y Detractores.
     - **Radar Multidimensional**: Comparativa entre el puntaje actual por dimensión y la meta corporativa (`GET / POST /api/dashboard/radar`).
     - **Retención y Antigüedad**: Distribución por rangos de antigüedad y correlación con riesgos de rotación.
     - **Centro de Alertas Psicosociales**: Bandeja filtrable por severidad, bloque y detección de menciones recurrentes.
     - **Copiloto y Síntesis con IA (Ollama)**: Resumen ejecutivo de comentarios abiertos (`/api/ia/resumen-comentarios`), sugerencias administrativas (`/api/ia/sugerencias-admin`) y generación de conclusiones para informes PDF (`/api/ia/informe-detallado-pdf`).
     - **Exportación de Reportes**: Generación de informes ejecutivos en **PDF** (listos para impresión/presentación con gráficos SVG) y **Excel/CSV** (`generadorReportes.ts`).
5. **Configuración, Perfil y Cuentas (`/configuracion`)**:
   - Gestión de datos personales, fotografía de perfil optimizada automáticamente en cliente a JPEG 256×256 (`avatarOptimizer.ts`), cambio de contraseña verificada con `pgcrypto`/`bcrypt`, consulta de permisos por rol y administración de cuentas corporativas (`/api/cuentas`).

---

## 🏗️ 2. Arquitectura y Flujo de Datos

```mermaid
flowchart LR
    subgraph Cliente["Frontend SPA (Vue 3 + Vite + Nginx :8085 / :5173)"]
        UI["Vistas y Componentes Vue 3"]
        Stores["Almacenes Reactivos (src/Almacenes)"]
        APIClient["Cliente HTTP (src/services/api.ts)"]
        UI --> Stores --> APIClient
    end

    subgraph Servidor["Backend API REST (Node.js + Express :3001 / :3000)"]
        MW["Middlewares (CORS, RateLimit, JWT, RBAC)"]
        Ctrl["Controladores REST (src/controllers)"]
        Svc["Servicios de Dominio e IA (src/services)"]
        MW --> Ctrl --> Svc
    end

    subgraph Datos["Infraestructura de Datos e IA (Docker)"]
        PG[("PostgreSQL 16 (:5433 -> :5432)")]
        LLM["Ollama LLM Server (:11435 -> :11434)"]
    end

    APIClient -->|"/api/* (JSON + Bearer JWT)"| MW
    Svc -->|"Pool pg (SQL + JSONB)"| PG
    Svc -->|"HTTP /api/generate"| LLM
```

- **En Desarrollo (`npm run dev`)**: Vite sirve el frontend en `http://localhost:5173` y redirige automáticamente cualquier petición `/api/*` hacia el servidor backend en `http://127.0.0.1:3001` (configurado en `frontend/vite.config.ts`).
- **En Producción con Docker (`docker compose up -d --build`)**: Nginx sirve los archivos estáticos compilados en el puerto `8085` (`http://localhost:8085`) y actúa como proxy inverso redirigiendo `/api/*` internamente a `http://backend:3000/api/` a través de la red Docker `app-network`.

---

## 📦 3. Requisitos del Sistema y Dependencias a Instalar

### 3.1. Software Base Requerido en la Máquina
| Herramienta | Versión Requerida | Propósito |
| :--- | :--- | :--- |
| **Node.js** | `^22.18.0` o `>=24.12.0` | Entorno de ejecución para Backend y compilación de Frontend |
| **npm** | `>=10.0.0` | Gestor de paquetes (incluido con Node.js) |
| **Docker & Docker Compose** | Docker Engine `>=24.0` | Contenedores para PostgreSQL 16, Ollama, Backend y Frontend Nginx |
| **PostgreSQL** *(si no usa Docker)* | `16+` (con extensiones `uuid-ossp` y `pgcrypto`) | Base de datos relacional y documental (`JSONB`) |
| **Ollama** *(opcional en local)* | Última versión (`modelo llama3`) | Motor local de Inteligencia Artificial para análisis de texto |

---

### 3.2. Dependencias del Backend (`backend/package.json`)

Para instalarlas manualmente:
```bash
cd backend
npm install
```

#### Dependencias de Producción (`dependencies`)
- **`express` (`^4.21.2`)**: Framework HTTP para construir la API REST modular.
- **`pg` (`^8.13.1`)**: Cliente y pool de conexiones nativo para PostgreSQL.
- **`jsonwebtoken` (`^9.0.3`)**: Emisión y verificación criptográfica de tokens de sesión JWT (`Bearer`).
- **`bcryptjs` (`^3.0.3`)**: Verificación y hashing de contraseñas compatible con el algoritmo Blowfish (`bf`) de `pgcrypto` en PostgreSQL.
- **`cors` (`^2.8.5`)**: Control de acceso HTTP entre orígenes (Cross-Origin Resource Sharing).
- **`dotenv` (`^16.4.7`)**: Carga de variables de entorno desde el archivo `.env`.

#### Dependencias de Desarrollo (`devDependencies`)
- **`typescript` (`^5.7.2`)**: Compilador de TypeScript (`tsc`) para generar el código de producción en `backend/dist/`.
- **`tsx` (`^4.19.2`)**: Ejecutor de TypeScript en caliente (`npx tsx watch src/index.ts`) para desarrollo.
- **`@types/node`, `@types/express`, `@types/pg`, `@types/jsonwebtoken`, `@types/bcryptjs`, `@types/cors`**: Definiciones de tipos estáticos para TypeScript.

---

### 3.3. Dependencias del Frontend (`frontend/package.json`)

Para instalarlas manualmente:
```bash
cd frontend
npm install
```

#### Dependencias de Producción (`dependencies`)
- **`vue` (`^3.5.41`)**: Framework reactivo de interfaz de usuario (Composition API + `<script setup>`).
- **`vue-router` (`^5.2.0`)**: Enrutador oficial SPA con guardias de navegación y control de acceso por roles (RBAC).
- **`lucide-vue-next` (`^1.0.0`)**: Librería de iconografía vectorial consistente para toda la interfaz.
- **`three` (`^0.185.1`)**: Motor WebGL 3D utilizado para renderizar el planeta interactivo en la portada (`PlanetaHero3D.vue`).
- **`d3-geo` (`^3.1.1`)**: Proyecciones geográficas esféricas y cálculo de coordenadas para los continentes y arcos del planeta 3D.

#### Dependencias de Desarrollo (`devDependencies`)
- **`vite` (`^8.1.5`)** y **`@vitejs/plugin-vue` (`^6.0.8`)**: Empaquetador ultrarrápido con Hot Module Replacement (HMR) y particionado inteligente de chunks (`manualChunks`).
- **`tailwindcss` (`^4.3.3`)** y **`@tailwindcss/vite` (`^4.3.3`)**: Framework CSS utility-first de última generación.
- **`typescript` (`~6.0.0`)** y **`vue-tsc` (`^3.3.7`)**: Verificación estricta de tipos en archivos `.ts` y componentes `.vue`.
- **`vite-plugin-vue-devtools` (`^8.1.5`)**: Herramientas de inspección de Vue en modo desarrollo.

---

## 📂 4. Estructura Completa del Proyecto

```text
HablandoContigo/
├── package.json                  # Scripts globales del monorepo (dev, build, docker:up, docker:down)
├── docker-compose.yml            # Orquestación de 4 contenedores: postgres-db, ollama, backend, frontend
├── .env.example                  # Plantilla de variables de entorno para Docker y raíz
├── README.md                     # Documentación técnica y guía para desarrolladores
│
├── docker/                       # Configuración de infraestructura y contenedores
│   ├── Dockerfile.backend        # Construcción de imagen Node 22 Alpine para el servidor Express
│   ├── Dockerfile.frontend       # Construcción multi-etapa (Node 22 build -> Nginx Alpine producción)
│   └── init/
│       └── 01-init.sql           # Esquema DDL completo de PostgreSQL 16, índices GIN/B-Tree, triggers y seed inicial
│
├── backend/                      # Servidor API REST (Node.js + Express + TypeScript)
│   ├── package.json              # Dependencias y scripts del backend
│   ├── tsconfig.json             # Configuración del compilador TypeScript (NodeNext / ES2022)
│   ├── .env.example              # Plantilla de variables de entorno locales del backend
│   └── src/
│       ├── index.ts              # Punto de entrada Express, CORS, headers de seguridad, rate-limit y rutas
│       ├── config/
│       │   └── db.ts             # Pool de conexiones PostgreSQL e inicialización/migración automática segura
│       ├── data/
│       │   └── preguntas.json    # Semilla base de preguntas del cuestionario troncal (enc-001)
│       ├── middlewares/
│       │   └── authMiddleware.ts # Verificación de JWT (verificarToken, verificarTokenFlexible) y RBAC (exigirRol)
│       ├── routes/               # Definición de endpoints REST y permisos requeridos
│       │   ├── authRoutes.ts         # /api/auth (login, logout, me, perfil, cambiar-contrasena, desactivar)
│       │   ├── cuentasRoutes.ts      # /api/cuentas (CRUD de usuarios administrativos con protección de rol)
│       │   ├── encuestasRoutes.ts    # /api/encuestas (consulta pública y mutación administrativa de encuestas)
│       │   ├── preguntasRoutes.ts    # /api/preguntas (CRUD de preguntas individuales y metadatos)
│       │   ├── respuestasRoutes.ts   # /api/respuestas (envío anónimo y consulta/limpieza administrativa)
│       │   ├── dashboardRoutes.ts    # /api/dashboard (métricas, retención, radar y gráficos anclados)
│       │   ├── historicoRoutes.ts    # /api/historico-periodos (cierres y comparativas históricas anuales)
│       │   └── iaRoutes.ts           # /api/ia (análisis de texto, resúmenes, sugerencias e informes PDF con IA)
│       ├── controllers/          # Controladores HTTP que validan entradas y delegan a servicios/SQL
│       │   ├── auth/                 # Controladores modulares de login, perfil y contraseñas
│       │   ├── encuestas/            # Consulta y mutación transaccional de encuestas
│       │   ├── respuestas/           # Registro transaccional y consulta de respuestas
│       │   ├── cuentasController.ts
│       │   ├── dashboardController.ts
│       │   ├── historicoController.ts
│       │   ├── iaController.ts
│       │   └── preguntasController.ts
│       ├── services/             # Lógica de negocio, cálculos estadísticos y cliente Ollama
│       │   ├── dashboard/            # Calculadores de eNPS, clima, retención, antigüedad y radar
│       │   ├── ia/                   # Cliente resiliente Ollama, analizador de texto abierto y síntesis
│       │   ├── dashboardService.ts   # Agregador principal de métricas del proyecto
│       │   └── encuestasMapperService.ts
│       └── asistenteIA/          # Copiloto administrativo y generador de análisis para informes PDF
│
└── frontend/                     # Aplicación Web SPA (Vue 3 + TypeScript + Vite + TailwindCSS 4)
    ├── package.json              # Dependencias y scripts del frontend
    ├── vite.config.ts            # Configuración de Vite, alias '@', proxy '/api' -> ':3001' y chunks
    ├── nginx.conf                # Configuración de Nginx para producción (SPA fallback y proxy /api/)
    ├── .env.example              # Plantilla de variables de entorno de Vite (VITE_API_URL)
    └── src/
        ├── main.ts               # Inicialización de Vue 3 y montaje del router
        ├── App.vue               # Componente raíz (Toast, modales globales, Spotlight y router-view)
        ├── router/
        │   └── index.ts          # Tabla de rutas SPA y guardia global RBAC (beforeEach)
        ├── shared/types/         # Contratos TypeScript compartidos (roles, permisos, métricas)
        ├── Config/               # Configuración estática, versión de la app y catálogo base de preguntas
        ├── services/             # Clientes HTTP, criptografía SHA-256, huella de dispositivo y exportación PDF/Excel
        │   ├── api.ts                # Cliente fetch centralizado con inyección de Bearer Token y timeouts
        │   ├── dashboardApi.ts       # Métodos REST para el dashboard
        │   ├── generadorReportes.ts  # Motor de exportación de informes ejecutivos PDF (con sanitización XSS) y Excel
        │   └── reportesPdf/          # Generadores modulares de slides, gráficos SVG y hojas Excel
        ├── ia/                   # Utilidades de análisis local de comentarios, menciones y alertas
        ├── asistenteOllama/      # Composable y servicio del Copiloto Administrativo IA
        ├── Almacenes/            # Gestión de estado reactivo (Composables / Stores)
        │   ├── useAutenticacion.ts   # Estado de sesión JWT, login, logout, perfil y permisos RBAC
        │   ├── useEncuestas.ts       # Orquestador de proyectos, preguntas y respuestas sincronizadas con PostgreSQL
        │   ├── useDashboardStats.ts  # Estado reactivo de KPIs del dashboard
        │   ├── useEstadisticas.ts    # Cálculos detallados de desglose por pregunta, radar y áreas
        │   ├── useCuentas.ts         # Administración de cuentas de usuario
        │   ├── useAnclajeGraficos.ts # Gestión de gráficos fijados en el dashboard
        │   ├── useHistoricoPeriodos.ts # Comparativas entre periodos anuales
        │   ├── useTiposAlertas.ts    # Configuración del catálogo de alertas psicosociales
        │   └── useNotificaciones.ts  # Centro de notificaciones y estados de casos de alerta
        ├── vistas/               # Páginas principales asociadas a las rutas
        │   ├── Inicio/HeroPrincipal.vue
        │   ├── Autenticacion/LoginView.vue
        │   ├── Encuestas/ResponderEncuestaView.vue
        │   ├── Proyectos/ProyectosView.vue
        │   ├── Dashboard/DashboardView.vue
        │   └── Configuracion/ConfiguracionView.vue
        └── componentes/          # Componentes UI reutilizables divididos por dominio
            ├── ElementosBase/        # BotonBase, ModalBase, TarjetaContenedor, InsigniaPill, InputTexto
            ├── Comunes/              # Menu principal, ToastNotificaciones, ModalInactividad, SpotlightModal
            ├── Hero/ & Inicio/       # Barra de navegación inicial y Planeta 3D (Three.js)
            ├── Encuestas/            # Componentes de preguntas (Escala, Múltiple, Texto, Slider, Palanca)
            ├── Proyectos/            # Editor de bloques, preguntas y modales de publicación
            ├── Dashboard/            # Pestañas General, Alertas, Auditoría, Gráficos Anclados y Modales de Informe
            └── Configuracion/        # Subida de avatar, formulario de perfil, cambio de clave y permisos
```

---

## 🚀 5. Guía Paso a Paso: ¿Qué hay que añadir si se copia o clona el proyecto?

Si un nuevo desarrollador clona este repositorio o copia la carpeta del proyecto a un nuevo computador o servidor de producción, **los archivos `.env` y `node_modules` no se incluyen por seguridad (`.gitignore`)**. Sigue exactamente estos pasos:

### Paso 1: Crear los archivos de Variables de Entorno (`.env`)

1. **En la raíz del proyecto (`HablandoContigo/.env`)** — usado por `docker compose`:
   Copia el archivo `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
   Edita `.env` y asegúrate de definir contraseñas y secretos seguros para tu entorno:
   ```env
   PORT=3000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:8085
   CORS_ORIGIN=http://localhost:8085,http://localhost:5173

   # Credenciales de PostgreSQL (Docker y conexión)
   POSTGRES_DB=mi_base_datos
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=CAMBIAR_POR_PASSWORD_SEGURO
   POSTGRES_PORT=5433

   # Motor de IA Ollama
   OLLAMA_PORT=11435
   OLLAMA_MODEL=llama3

   # Secreto criptográfico para firmar tokens JWT (mínimo 32 caracteres aleatorios)
   JWT_SECRET=CAMBIAR_POR_CLAVE_SECRETA_ALEATORIA_DE_64_CARACTERES
   JWT_EXPIRES_IN=7d
   ```

2. **En la carpeta del Backend (`HablandoContigo/backend/.env`)** — usado cuando corres el backend localmente sin Docker (`npm run dev:backend`):
   Copia `backend/.env.example` a `backend/.env`:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Verifica que `PORT=3001` (ya que el proxy de Vite en `frontend/vite.config.ts` apunta a `http://127.0.0.1:3001`) y que `DB_PORT` coincida con el puerto de tu PostgreSQL (`5433` si usas el contenedor de Docker o `5432` si usas PostgreSQL instalado nativamente en Windows/Linux):
   ```env
   PORT=3001
   NODE_ENV=development
   DB_HOST=127.0.0.1
   DB_PORT=5433
   DB_USER=postgres
   DB_PASSWORD=CAMBIAR_POR_PASSWORD_SEGURO
   DB_NAME=mi_base_datos
   OLLAMA_HOST=http://127.0.0.1:11435
   OLLAMA_MODEL=llama3
   JWT_SECRET=CAMBIAR_POR_CLAVE_SECRETA_ALEATORIA_DE_64_CARACTERES
   JWT_EXPIRES_IN=7d
   CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8085
   ```

3. **En la carpeta del Frontend (`HablandoContigo/frontend/.env`)** *(Opcional)*:
   Por defecto el frontend usa `/api` (que funciona automáticamente tanto con el proxy de Vite en desarrollo como con el proxy Nginx en producción). Si deseas apuntar a un backend remoto distinto, copia `frontend/.env.example` a `frontend/.env` y ajusta `VITE_API_URL`.

---

### Paso 2: Instalar las Dependencias de Node.js

Ejecuta desde la raíz del proyecto:
```bash
# 1. Instalar dependencias del servidor Backend
cd backend
npm install

# 2. Instalar dependencias de la aplicación Frontend
cd ../frontend
npm install
cd ..
```

---

### Paso 3: Inicializar la Base de Datos PostgreSQL

Tienes dos opciones:

- **Opción A (Recomendada — Con Docker)**:
  Al levantar el contenedor `postgres-db` por primera vez (`docker compose up -d postgres-db`), PostgreSQL ejecuta automáticamente el script `docker/init/01-init.sql`, creando todas las tablas, vistas, índices, triggers y la encuesta base `enc-001`. Además, al iniciar el backend, `inicializarBaseDatos()` (`backend/src/config/db.ts`) sincroniza las preguntas iniciales desde `backend/src/data/preguntas.json` si la encuesta `enc-001` aún no tiene preguntas.
- **Opción B (PostgreSQL Nativo sin Docker)**:
  1. Crea una base de datos llamada `mi_base_datos` en tu servidor PostgreSQL 16+.
  2. Ejecuta el script de inicialización:
     ```bash
     psql -U postgres -d mi_base_datos -f docker/init/01-init.sql
     ```

---

### Paso 4: Descargar el Modelo de IA en Ollama (Opcional pero Recomendado)

El contenedor `ollama` se inicia sin modelos predescargados para no inflar la imagen Docker (~4.7 GB). Una vez que el contenedor `hablandocontigo_ollama` esté corriendo (o si tienes Ollama instalado localmente), descarga el modelo configurado en `OLLAMA_MODEL` (`llama3`):

```bash
# Si usas Docker:
docker exec -it hablandocontigo_ollama ollama pull llama3

# Si usas Ollama instalado localmente en tu máquina:
ollama pull llama3
```
> **Nota de Resiliencia**: Si Ollama no está activo o el modelo no se ha descargado aún, la plataforma **no se detiene**: todos los módulos de IA en el backend (`backend/src/services/ia/` y `backend/src/asistenteIA/`) cuentan con un motor heurístico local de respaldo que procesa las respuestas y genera métricas sin interrumpir la operación.

---

## ⚙️ 6. Modos de Ejecución (Desarrollo Local vs. Producción con Docker)

### Modo A: Despliegue Completo en Producción con Docker Compose

Levanta PostgreSQL, Ollama, Backend y Frontend (Nginx) con un solo comando desde la raíz:

```bash
docker compose up -d --build
```

- **Aplicación Web (Frontend Nginx)**: `http://localhost:8085`
- **API Backend (Healthcheck)**: `http://localhost:3001/api/health`
- **PostgreSQL**: Puerto `5433` en el host (`5432` interno)
- **Ollama API**: Puerto `11435` en el host (`11434` interno)

Para detener los servicios:
```bash
docker compose down
```

---

### Modo B: Desarrollo Local (Hot-Reload en Backend y Frontend)

1. **Levantar únicamente la Base de Datos (y opcionalmente Ollama) en Docker**:
   ```bash
   docker compose up -d postgres-db ollama
   ```
2. **Iniciar el Backend en modo desarrollo (`tsx watch`)**:
   ```bash
   npm run dev:backend
   ```
   *(Escucha en `http://localhost:3001/api`)*
3. **En otra terminal, iniciar el Frontend con Vite**:
   ```bash
   npm run dev:frontend
   ```
   *(Disponible en `http://localhost:5173` con proxy automático de `/api` hacia `http://127.0.0.1:3001`)*

4. **Compilar para verificar que no existan errores de TypeScript**:
   ```bash
   npm run build:backend
   npm run build:frontend
   ```

---

## 🔐 7. Seguridad, Roles (RBAC) y Endpoints de la API REST

### Matriz de Roles y Permisos (RBAC)

| Rol | Responder Encuesta | Ver Dashboard (`/dashboard`) | Gestionar Proyectos y Preguntas (`/proyectos`) | Administrar Cuentas (`/api/cuentas`) | Eliminar Encuestas / Limpiar Respuestas |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Colaborador (Anónimo)** | ✅ | Portal Anónimo | ❌ | ❌ | ❌ |
| **Analista RRHH** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Supervisor** | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Administrador** | ✅ | ✅ | ✅ | ✅ *(No puede alterar Super Admin)* | ✅ |
| **Super Administrador** | ✅ | ✅ | ✅ | ✅ *(Control total)* | ✅ |

### Resumen de Endpoints Principales (`/api`)

- **`GET /api/health`**: Estado de salud del servidor y verificación de conexión a PostgreSQL.
- **`POST /api/auth/login`**: Autenticación con correo y contraseña (protegido con limitador de tasa anti fuerza bruta). Devuelve `{ ok, token, usuario }`.
- **`GET /api/auth/me` y `PUT /api/auth/perfil`**: Consulta y actualización del perfil del usuario autenticado (`verificarToken`).
- **`POST /api/auth/cambiar-contrasena`**: Actualización de contraseña verificando la clave actual (`verificarToken`).
- **`POST /api/auth/desactivar`**: Desactivación de la cuenta actual en PostgreSQL (`verificarToken`).
- **`GET /api/encuestas` y `GET /api/encuestas/:id`**: Consulta de encuestas y sus preguntas ordenadas por secuencia.
- **`POST /api/encuestas`, `PUT /api/encuestas/:id`, `DELETE /api/encuestas/:id`**: Creación, actualización transaccional y eliminación de encuestas (`verificarToken` + `exigirRol`).
- **`POST /api/respuestas`**: Registro público/anónimo de respuestas de colaboradores con cálculo de puntaje y detección de alertas.
- **`GET /api/respuestas`, `DELETE /api/respuestas/:id`, `DELETE /api/respuestas/limpiar`**: Consulta y depuración administrativa de respuestas (`verificarToken` + `exigirRol`).
- **`GET /api/dashboard/stats` y `GET /api/dashboard/retencion`**: KPIs consolidados de clima, eNPS, radar y retención.
- **`POST /api/ia/*`**: Endpoints de procesamiento de lenguaje natural con Ollama y respaldo heurístico.

---

## 🛠️ 8. Solución de Problemas Frecuentes (Troubleshooting)

1. **Error `503 Backend No Disponible` al iniciar sesión en modo desarrollo**:
   - **Causa**: El frontend en Vite (`:5173`) intenta conectarse a `http://127.0.0.1:3001`, pero el backend no está encendido o está corriendo en el puerto `3000`.
   - **Solución**: Verifica que en `backend/.env` esté configurado `PORT=3001` y ejecuta `npm run dev:backend`.
2. **Error de conexión a PostgreSQL (`ECONNREFUSED 127.0.0.1:5433`)**:
   - **Causa**: El contenedor `hablandocontigo_postgres` no está en ejecución o tu PostgreSQL local usa el puerto `5432`.
   - **Solución**: Ejecuta `docker compose up -d postgres-db` o ajusta `DB_PORT=5432` en `backend/.env`.
3. **Cambios en `01-init.sql` no se reflejan en Docker**:
   - **Causa**: PostgreSQL en Docker solo ejecuta `/docker-entrypoint-initdb.d/01-init.sql` cuando el volumen `pgdata` se crea por primera vez.
   - **Solución**: El archivo `backend/src/config/db.ts` (`inicializarBaseDatos`) aplica automáticamente las migraciones de compatibilidad al arrancar. Si deseas recrear la base de datos desde cero (borrando los datos actuales), ejecuta `docker compose down -v && docker compose up -d`.
