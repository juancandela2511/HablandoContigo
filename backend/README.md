# 📘 Guía Técnica y Documentación Maestra del Backend — HablandoContigo

Bienvenido a la documentación oficial del servidor **Backend (`hablandocontigo-server` v1.1.0)** de la plataforma de Clima Laboral, Psicometría y Bienestar Organizacional **HablandoContigo**.

Esta guía está diseñada para que cualquier desarrollador, arquitecto de software o ingeniero DevOps que clone o copie este repositorio comprenda **exactamente cómo funciona cada archivo, cada tabla SQL, cada dependencia y cómo levantar el proyecto desde cero sin errores**.

---

## 🏗️ 1. Arquitectura General del Backend

El servidor sigue una arquitectura **RESTful en 4 capas desacopladas**, construida sobre **Node.js 22+**, **Express 4**, **TypeScript 5.7 (ESM / `NodeNext`)**, **PostgreSQL 16** y un motor dual de **Inteligencia Artificial (Ollama LLM + Respaldo Heurístico Local)**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    CLIENTE FRONTEND (Vue 3.5 + Vite 8)                  │
│              Peticiones HTTP JSON + Header Authorization JWT            │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. CAPA DE ENTRADA Y SEGURIDAD (src/index.ts + middlewares/)            │
│    • Cabeceras HTTP (X-Content-Type-Options, X-Frame-Options, Referrer) │
│    • Lista blanca estricta de orígenes CORS + soporte LAN configurable  │
│    • Limitadores de tasa en memoria por IP (/api/auth/login y /api/ia)  │
│    • Verificación criptográfica de JWT y RBAC (verificarToken/exigirRol)│
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 2. CAPA DE ENRUTAMIENTO REST (src/routes/*.ts)                          │
│    • 8 enrutadores modulares montados bajo /api/*                       │
│    • Asigna middlewares JWT/RBAC por verbo HTTP (GET público vs POST/PUT│
│      /DELETE protegidos según rol organizacional)                       │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. CAPA DE CONTROLADORES (src/controllers/**/*.ts + asistenteIA/)       │
│    • Valida payloads de entrada (req.body, req.params, req.query)       │
│    • Coordina transacciones SQL atómicas (BEGIN / COMMIT / ROLLBACK)    │
│    • Previene escalamiento de privilegios entre roles                   │
└─────────────────┬─────────────────────────────────────┬─────────────────┘
                  │                                     │
                  ▼                                     ▼
┌───────────────────────────────────┐ ┌───────────────────────────────────┐
│ 4A. CAPA DE SERVICIOS Y CÁLCULO   │ │ 4B. CAPA DE IA Y NLP HÍBRIDO      │
│     (src/services/**)             │ │     (src/services/ia + asistenteIA│
│ • Cálculo real de Clima y eNPS    │ │ • Cliente Ollama resiliente con   │
│ • Retención, antigüedad y Radar   │ │   autodetección de host y timeout │
│ • Mapeo bidireccional JSONB <-> TS│ │ • Motor heurístico determinista   │
└─────────────────┬─────────────────┘ └─────────────────┬─────────────────┘
                  │                                     │
                  ▼                                     ▼
┌───────────────────────────────────┐ ┌───────────────────────────────────┐
│   POSTGRESQL 16 (src/config/db.ts)│ │    OLLAMA LLM (Contenedor/Local)  │
│ • Pool de hasta 20 conexiones     │ │ • Modelo por defecto: llama3      │
│ • Extensiones: uuid-ossp, pgcrypto│ │ • Respuestas forzadas en JSON     │
│ • Triggers Blowfish y Métricas    │ │ • Sin bloqueo si no hay GPU       │
└───────────────────────────────────┘ └───────────────────────────────────┘
```

---

## 📦 2. Dependencias del Proyecto (`backend/package.json`)

El backend utiliza módulos nativos ECMAScript (`"type": "module"`). A continuación se detalla **qué hace cada librería, dónde se usa y cómo instalarlas**.

### 2.1. Dependencias de Producción (`dependencies`)

| Paquete | Versión | ¿Qué es y para qué se utiliza en HablandoContigo? | Archivos donde se utiliza |
| :--- | :--- | :--- | :--- |
| **`express`** | `^4.21.2` | Framework HTTP principal para Node.js. Gestiona el servidor, middlewares JSON (`10mb`), rutas modulares (`Router`), códigos de estado HTTP y manejo global de errores. | `src/index.ts`, todos los archivos en `src/routes/`, `src/controllers/` y `src/middlewares/`. |
| **`pg`** | `^8.13.1` | Cliente oficial de PostgreSQL para Node.js (`node-postgres`). Administra el `Pool` de conexiones concurrentes, consultas parametrizadas (`$1, $2...`) contra inyección SQL y transacciones `BEGIN`/`COMMIT`/`ROLLBACK`. | `src/config/db.ts`, todos los controladores y `src/services/dashboardService.ts`. |
| **`jsonwebtoken`** | `^9.0.3` | Implementación del estándar RFC 7519 (JWT). Firma tokens al iniciar sesión (`jwt.sign`) con expiración (`7d`) y verifica la autenticidad en rutas protegidas (`jwt.verify`). | `src/controllers/auth/loginControlador.ts`, `src/middlewares/authMiddleware.ts`. |
| **`bcryptjs`** | `^3.0.3` | Librería criptográfica para hashing de contraseñas con algoritmo Blowfish/bcrypt en Node.js. Se utiliza en conjunto con `pgcrypto` de PostgreSQL para validar credenciales (`bcrypt.compare`) y encriptar cambios de contraseña (`bcrypt.hash` con `saltRounds = 12`). | `src/controllers/auth/loginControlador.ts`, `src/controllers/auth/contrasenaControlador.ts`. |
| **`cors`** | `^2.8.5` | Middleware de Cross-Origin Resource Sharing. Evalúa dinámicamente el encabezado `Origin` de cada petición contra la lista blanca de dominios permitidos y subredes privadas LAN. | `src/index.ts`. |
| **`dotenv`** | `^16.4.7` | Carga las variables de entorno desde el archivo `.env` hacia `process.env` antes de inicializar la base de datos o los controladores. | `src/index.ts` (`import 'dotenv/config'`), `src/config/db.ts`. |

### 2.2. Dependencias de Desarrollo (`devDependencies`)

| Paquete | Versión | ¿Qué es y para qué se utiliza? |
| :--- | :--- | :--- |
| **`typescript`** | `^5.7.2` | Compilador oficial (`tsc`) que valida tipos estáticos y transpila el código de `src/**/*.ts` hacia JavaScript estándar en `dist/**/*.js`. |
| **`tsx`** | `^4.19.2` | Ejecutor ultrarrápido de TypeScript sobre Node.js basado en esbuild. Permite correr `npx tsx watch src/index.ts` en desarrollo con recarga en caliente. |
| **`@types/node`** | `^22.10.2` | Definiciones de tipos TypeScript para APIs nativas de Node.js (`process`, `fs/promises`, `path`, `crypto`, `URL`). |
| **`@types/express`** | `^4.17.21` | Definiciones de tipos para `Request`, `Response`, `NextFunction` y extensión global `Express.Request.usuario`. |
| **`@types/pg`** | `^8.11.10` | Definiciones de tipos para `Pool`, `PoolClient` y resultados de consultas SQL. |
| **`@types/jsonwebtoken`** | `^9.0.10` | Definiciones de tipos para firma y decodificación de payloads JWT. |
| **`@types/bcryptjs`** | `^2.4.6` | Definiciones de tipos para funciones de hash y comparación bcrypt. |
| **`@types/cors`** | `^2.8.17` | Definiciones de tipos para opciones y callbacks del middleware CORS. |

### 2.3. Comandos Exactos de Instalación

Si creas el proyecto desde cero o necesitas reinstalar todas las librerías en `backend/`:

```bash
# 1. Entrar a la carpeta del servidor backend
cd backend

# 2. Instalar todas las dependencias (producción + desarrollo) desde package.json
npm install

# --- O SI NECESITAS INSTALARLAS MANUALMENTE DESDE CERO ---
# Instalar dependencias de producción:
npm install express pg jsonwebtoken bcryptjs cors dotenv

# Instalar dependencias de desarrollo y tipado TypeScript:
npm install -D typescript tsx @types/node @types/express @types/pg @types/jsonwebtoken @types/bcryptjs @types/cors
```

---

## 🗺️ 3. Mapa Completo Archivo por Archivo (`backend/src/`)

El código fuente del backend está organizado en **39 archivos** dentro de `backend/src/`:

### 3.1. Núcleo, Configuración, Datos Semilla y Middlewares

1. **`src/index.ts`**
   - **Rol:** Punto de entrada principal de la aplicación Express.
   - **Funciones clave:** Carga temprana de variables de entorno (`import 'dotenv/config'`), validador de orígenes CORS (`esOrigenPermitido`), cabeceras de seguridad HTTP (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), limitador de tasa en memoria por IP (`crearLimitadorTasa`), healthcheck dual JSON/HTML con sanitización XSS (`manejadorHealthCheck`), montaje de las 8 rutas REST y apagado elegante (`SIGTERM`/`SIGINT`) cerrando el pool de PostgreSQL.
2. **`src/config/db.ts`**
   - **Rol:** Configuración del pool de conexiones PostgreSQL (`pool`) e inicialización automática (`inicializarBaseDatos()`).
   - **Funciones clave:** Ejecuta migraciones idempotentes no destructivas al arrancar (amplía columnas numéricas a `NUMERIC(5,2)`, actualiza la vista segura `cuentas`, crea índices B-Tree funcionales y corrige el trigger `trg_actualizar_metricas_encuesta`), siembra el usuario Super Administrador inicial si la tabla `usuarios` está vacía y sincroniza de forma transaccional las 37 preguntas semilla de `enc-001` **únicamente cuando la encuesta aún no tiene preguntas** (protegiendo ediciones previas).
3. **`src/data/preguntas.json`**
   - **Rol:** Catálogo semilla oficial con las **37 preguntas psicométricas** distribuidas en 6 bloques (`bloque-1` a `bloque-6`) para la encuesta base `enc-001`.
   - **Importancia:** Está incluido directamente dentro del contexto de `backend/` para que el contenedor Docker (`Dockerfile.backend`) pueda sembrar la base de datos en entornos aislados sin depender de la carpeta `../frontend`.
4. **`src/middlewares/authMiddleware.ts`**
   - **Rol:** Seguridad JWT y Control de Acceso Basado en Roles (RBAC).
   - **Funciones exportadas:**
     - `verificarToken`: Exige un encabezado `Authorization: Bearer <token>` válido; si falta o expiró, responde `401 Unauthorized`. Inyecta `req.usuario`.
     - `verificarTokenFlexible`: Decodifica el token si está presente sin bloquear la petición (útil para rutas mixtas).
     - `exigirRol(rolesPermitidos)`: Verifica que `req.usuario.rol` esté dentro de la lista autorizada (el rol `'Super Administrador'` siempre tiene acceso total). Si no cumple, responde `403 Forbidden`.

---

### 3.2. Capa de Rutas (`src/routes/` — 8 archivos)

| Archivo | Prefijo en `index.ts` | Endpoints Expuestos y Protección | Controlador Conectado |
| :--- | :--- | :--- | :--- |
| **`authRoutes.ts`** | `/api/auth` | • `POST /login` (Público + Rate Limit)<br>• `POST /logout` (Público)<br>• `GET /me` y `GET /perfil` (`verificarToken`)<br>• `PUT /perfil` (`verificarToken`)<br>• `POST /cambiar-contrasena` (`verificarToken`)<br>• `POST /desactivar` (`verificarToken`) | `controllers/authController.ts` |
| **`cuentasRoutes.ts`** | `/api/cuentas` | • `GET /` (`verificarToken`)<br>• `POST /` (`verificarToken` + `exigirRol(['Super Administrador', 'Administrador'])`)<br>• `PUT /:id` (`verificarToken` + `exigirRol(['Super Administrador', 'Administrador'])`)<br>• `DELETE /:id` (`verificarToken` + `exigirRol(['Super Administrador'])`) | `controllers/cuentasController.ts` |
| **`dashboardRoutes.ts`** | `/api/dashboard` | • `GET /stats` (Público)<br>• `GET /retencion` (Público)<br>• `GET /radar` (Público)<br>• `POST /radar` y `POST /radar/restaurar` (JWT + `['Super Administrador', 'Administrador', 'Analista RRHH']`)<br>• `GET /graficos-anclados` (Público)<br>• `POST /graficos-anclados` y `DELETE /graficos-anclados/:id` (JWT + `['Super Administrador', 'Administrador', 'Analista RRHH']`) | `controllers/dashboardController.ts` |
| **`encuestasRoutes.ts`** | `/api/encuestas` | • `GET /` y `GET /:id` (Públicos para que colaboradores carguen la encuesta)<br>• `POST /`, `PUT /:id` y `DELETE /:id` (JWT + `['Super Administrador', 'Administrador', 'Supervisor']`) | `controllers/encuestasController.ts` |
| **`historicoRoutes.ts`** | `/api/historico-periodos` | • `GET /` (Público)<br>• `POST /` y `DELETE /:id` (JWT + `['Super Administrador', 'Administrador']`) | `controllers/historicoController.ts` |
| **`iaRoutes.ts`** | `/api/ia` | • `POST /analizar-respuesta`<br>• `POST /conclusiones`<br>• `POST /resumen-comentarios`<br>• `POST /sugerencias-admin`<br>• `POST /informe-detallado-pdf`<br>*(Protegidos por Rate Limiter de 60 req / 5 min)* | `controllers/iaController.ts` y `asistenteIA/asistenteController.ts` |
| **`preguntasRoutes.ts`** | `/api/preguntas` | • `GET /` (Público)<br>• `POST /`, `PUT /:id` y `DELETE /:id` (JWT + `['Super Administrador', 'Administrador', 'Supervisor']`) | `controllers/preguntasController.ts` |
| **`respuestasRoutes.ts`** | `/api/respuestas` | • `POST /` (Público para envío anónimo de encuestas)<br>• `GET /metricas/:id_encuesta` (Público)<br>• `GET /` (`verificarToken` — protege datos de auditoría)<br>• `DELETE /limpiar` y `DELETE /:id` (JWT + `['Super Administrador', 'Administrador']`) | `controllers/respuestasController.ts` |

---

### 3.3. Capa de Controladores (`src/controllers/` — 15 archivos)

1. **`authController.ts`**: Archivo barril (re-exportador) que unifica los 3 submódulos de autenticación:
2. **`auth/loginControlador.ts`**: Implementa `login` (verifica estado `'Activo'`, comprueba hash vía `pgcrypto` en SQL y fallback `bcrypt.compare` en Node.js, y firma el token JWT) y `logout`.
3. **`auth/perfilControlador.ts`**: Implementa `me` (consulta datos frescos del usuario autenticado en la tabla `usuarios`) y `actualizarPerfil` (actualiza nombre, departamento, biografía, teléfono y fotografía/avatar en Base64).
4. **`auth/contrasenaControlador.ts`**: Implementa `cambiarContrasena` (valida contraseña actual si se envía, impide cambiar claves ajenas salvo a `'Super Administrador'`, y encripta la nueva con `bcrypt.hash` salt 12) y `desactivarMiCuenta` (pasa `estado` a `'Inactivo'`).
5. **`cuentasController.ts`**: CRUD administrativo de cuentas (`getCuentas` sobre la vista segura `cuentas`, `createCuenta` con generación de clave UUID aleatoria si no se especifica contraseña válida, `updateCuenta` con bloqueo de escalamiento de privilegios hacia `'Super Administrador'`, y `deleteCuenta`).
6. **`dashboardController.ts`**: Controlador de analítica ejecutiva (`getDashboardStats`, `getDashboardRetencion`, `getDashboardRadar`, `saveDashboardRadar`, `restaurarDashboardRadar`, `getGraficosAnclados`, `saveGraficoAnclado`, `deleteGraficoAnclado`). Persiste configuraciones personalizadas dentro de la columna `metadata` JSONB de la tabla `encuestas`.
7. **`encuestasController.ts`**: Archivo barril que re-exporta los 2 submódulos de encuestas:
8. **`encuestas/consultarEncuestasControlador.ts`**: Implementa `getEncuestas` (une encuestas con sus preguntas ordenadas por secuencia), `getEncuestaById` y `getAlertasConfig` (lee `alertas_config` activas).
9. **`encuestas/mutacionEncuestasControlador.ts`**: Implementa `updateEncuesta` (transacción SQL que hace upsert de la encuesta, reemplaza atómicamente sus preguntas si se incluyen en el payload y sincroniza `preguntas.json` fuera de la transacción) y `deleteEncuesta` (protege `enc-001` contra borrado y elimina en cascada transaccional cualquier otro proyecto).
10. **`historicoController.ts`**: Implementa `getHistoricoPeriodos`, `createHistoricoPeriodo` y `deleteHistoricoPeriodo` (elimina estrictamente por `WHERE id = $1` para nunca borrar otros cierres del mismo proyecto).
11. **`iaController.ts`**: Conecta los endpoints `/api/ia/analizar-respuesta`, `/api/ia/conclusiones` y `/api/ia/resumen-comentarios` con `IAService`.
12. **`preguntasController.ts`**: CRUD individual de preguntas (`getPreguntas`, `createPregunta`, `updatePregunta`, `deletePregunta`) sobre la tabla `preguntas`.
13. **`respuestasController.ts`**: Archivo barril que re-exporta los 2 submódulos de respuestas:
14. **`respuestas/consultarRespuestasControlador.ts`**: Implementa `getRespuestas` (listado completo con filtro opcional por `?idEncuesta=`) y `getMetricasEncuesta` (cálculo SQL en tiempo real de total, promedio y alertas).
15. **`respuestas/registroRespuestasControlador.ts`**: Implementa `createRespuesta` (transacción SQL que garantiza la existencia de la encuesta padre e inserta la respuesta con sus arreglos JSONB) y `limpiarRespuestas` (`TRUNCATE TABLE respuestas CASCADE` y reinicio de contadores en `encuestas`).

---

### 3.4. Capa de Servicios (`src/services/` — 9 archivos)

1. **`encuestasMapperService.ts`**: Transforma filas snake_case de PostgreSQL (`id_encuesta`, `bloque_id`, `es_obligatoria`, `metadata`) al contrato camelCase del Frontend (`formatearFilaPregunta`, `formatearFilaEncuesta`), construye los arreglos de inserción con prefijo `<idEncuesta>__<idPregunta>` para proyectos clonados (`construirParametrosInsercionPregunta`) y sincroniza el catálogo local (`sincronizarPreguntasJsonLocales`).
2. **`dashboardService.ts`**: Servicio principal `DashboardService.obtenerMetricasProyecto(idEncuesta, departamento)`. Consulta respuestas reales en PostgreSQL, filtra por departamento si se solicita, invoca a los calculadores especializados y determina las 3 preguntas con mayor malestar organizacional extrayendo citas reales de colaboradores.
3. **`dashboard/tiposMetricas.ts`**: Define la interfaz TypeScript `MetricasConsolidadasDashboard`.
4. **`dashboard/calculadorClimaEnps.ts`**: Excluye preguntas demográficas/de contexto (`tiempo-empresa`, `area-departamento`, `estudia`), normaliza puntuaciones en escala 1 a 5 penalizando respuestas con alerta psicosocial, y calcula el `% de Clima Laboral` y el `eNPS` (`% Promotores [>=4.4] - % Detractores [<3.4]`).
5. **`dashboard/calculadorRetencionRadar.ts`**: Calcula la distribución real por rangos de antigüedad (`menos6m`, `de6ma1a`, `de1aa3a`, `mas3a`) sin inventar datos cuando no hay respuestas, evalúa los 6 ejes del Radar Organizacional por categoría y agrupa por departamento los casos de conflicto o acoso.
6. **`iaService.ts`**: Fachada estática (`IAService`) que unifica la verificación de Ollama, el análisis de sentimiento en texto abierto, las conclusiones ejecutivas y la síntesis de comentarios.
7. **`ia/clienteOllama.ts`**: Descubre automáticamente el host activo de Ollama (`OLLAMA_HOST`, `127.0.0.1:11435`, `localhost:11434`), mantiene en caché el host verificado mediante `/api/tags` y ejecuta generaciones forzando `format: 'json'` con `AbortSignal.timeout`.
8. **`ia/analizadorTextoAbierto.ts`**: Analiza respuestas abiertas combinando detección por expresiones regulares de 4 riesgos psicosociales (`acoso`, `depresion`, `renuncia_inminente`, `burnout`) con clasificación semántica en Ollama y fallback heurístico local.
9. **`ia/sintesisComentarios.ts`**: Genera conclusiones directivas y sintetiza hasta 40 comentarios libres de colaboradores mediante Ollama o mediante un clasificador heurístico de 5 ejes temáticos y balance de polaridad positiva/negativa.

---

### 3.5. Copiloto Administrativo de IA (`src/asistenteIA/` — 4 archivos)

1. **`asistenteController.ts`**: Controlador para `/api/ia/sugerencias-admin` (`postSugerenciasAdmin`) y `/api/ia/informe-detallado-pdf` (`postInformeDetalladoPdf`).
2. **`generadorSugerenciasIA.ts`**: Analiza las preguntas de la encuesta, las alertas ya creadas y los gráficos anclados para sugerir nuevas alertas psicosociales, gráficos recomendados y reformulaciones psicométricas simples (escala 1 a 5), usando la respuesta real de Ollama o el motor heurístico de respaldo.
3. **`analizadorInformePdfIA.ts`**: Redacta el informe ejecutivo para exportación PDF (`resumenEjecutivo`, `diagnosticoGlobal`, `puntosFuertes`, `puntosDebiles`, `recomendacionesEstrategicas` y `conclusionDirectiva`).
4. **`tiposAsistente.ts`**: Interfaces TypeScript de salida para el copiloto administrativo y el generador de informes PDF.

---

## 🗄️ 4. Referencia Completa del Esquema de Base de Datos (`docker/init/01-init.sql`)

La base de datos corre sobre **PostgreSQL 16** y utiliza las extensiones `uuid-ossp` (generación de UUID v4) y `pgcrypto` (hashing criptográfico Blowfish/bcrypt nativo en SQL).

### 4.1. Tablas Relacionales (7 Tablas + 1 Vista Segura)

| # | Nombre | Tipo | Clave Primaria | Propósito y Columnas Principales |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **`usuarios`** | Tabla | `id` (`UUID`) | Almacena las cuentas administrativas y de gestión (`nombre`, `email` UNIQUE, `password_hash`, `rol`, `departamento`, `avatar` TEXT, `foto_url` TEXT, `biografia`, `telefono`, `estado`, `created_at`, `updated_at`). Roles soportados: `'Super Administrador'`, `'Administrador'`, `'Supervisor'`, `'Analista RRHH'`, `'Auditor'`, `'Gestor'`. |
| 2 | **`cuentas`** | **Vista** | `id::text` | Vista de seguridad sobre `usuarios` que proyecta todos los campos de perfil **excluyendo `password_hash`**. Es consultada por `/api/cuentas`. |
| 3 | **`encuestas`** | Tabla | `id` (`VARCHAR(100)`) | Proyectos y campañas de clima laboral (`titulo`, `descripcion`, `departamento`, `creado_por`, `fecha_creacion`, `estado`, `total_respuestas`, `alertas_registradas`, `puntaje_promedio` `NUMERIC(5,2)`, `metadata` `JSONB` para bloques, radarConfig y graficosAnclados). Semilla inicial: `'enc-001'`. |
| 4 | **`preguntas`** | Tabla | `id` (`VARCHAR(100)`) | Catálogo de preguntas asociadas a cada encuesta mediante `id_encuesta REFERENCES encuestas(id) ON DELETE CASCADE`. Incluye `secuencia`, `bloque_id`, `categoria`, `texto`, `tipo` (`multiple`, `escala`, `texto`, `abierta`, `booleano`), `opciones` (`JSONB`), `es_obligatoria` y `metadata` (`JSONB`). |
| 5 | **`respuestas`** | Tabla | `id_respuesta` (`VARCHAR(100)`) | Envíos de colaboradores asociados a `id_encuesta REFERENCES encuestas(id) ON DELETE CASCADE`. Registra auditoría técnica (`dispositivo_uuid`, `nombre_equipo_pc`, `cuenta_usuario_pc`, `ubicacion` `JSONB`, `duracion_segundos`, `timestamp_iso`), `puntaje_general` `NUMERIC(5,2)`, `alertas_detectadas` `JSONB`, `categorias_alerta` `JSONB` y el desglose `respuestas` `JSONB`. |
| 6 | **`historico_periodos`** | Tabla | `id` (`VARCHAR(100)`) | Instantáneas de cierres anuales o de campaña para comparativas históricas (`id_encuesta`, `titulo_periodo`, `anio`, `fecha_cierre`, `total_respuestas`, `alertas_registradas`, `puntaje_promedio`, `porcentaje_satisfaccion`, `desglose_bloques` `JSONB`, `cerrado_por`, `notas`). |
| 7 | **`notificaciones`** | Tabla | `id` (`VARCHAR(100)`) | Registro persistente de alertas y avisos del sistema (`tipo`, `titulo`, `descripcion`, `mensaje`, `departamento`, `tipo_alerta`, `severidad`, `estado`, `fecha`, `leida`). |
| 8 | **`alertas_config`** | Tabla | `id` (`VARCHAR(100)`) | Catálogo de tipos de alerta psicosocial (`nombre`, `nivel`, `severidad`, `icono`, `color_hex`, `activa`). Semilla inicial: `alt-1` (Acoso/Conflicto), `alt-2` (Sobrecarga/Burnout), `alt-3` (Insatisfacción Salarial). |

### 4.2. Triggers Automáticos en PostgreSQL

1. **`trigger_hash_password` (`BEFORE INSERT OR UPDATE OF password_hash ON usuarios`)**
   - Ejecuta `trg_hash_password_usuarios()`.
   - Si el valor de `password_hash` no comienza con `$2` (prefijo estándar de un hash Blowfish/bcrypt ya encriptado), lo encripta automáticamente en el motor SQL con `crypt(NEW.password_hash, gen_salt('bf', 10))` y actualiza `updated_at`.
2. **`trigger_actualizar_metricas` (`AFTER INSERT OR DELETE ON respuestas`)**
   - Ejecuta `trg_actualizar_metricas_encuesta()`.
   - Detecta si la operación fue `DELETE` (usando `OLD.id_encuesta`) o `INSERT` (usando `NEW.id_encuesta`) y recalcula automáticamente en la tabla `encuestas`: `total_respuestas`, `puntaje_promedio` y `alertas_registradas`.

### 4.3. Índices de Alto Rendimiento (B-Tree y GIN)

- `idx_usuarios_email` y `idx_usuarios_email_lower` (`LOWER(email)`): Aceleran el login case-insensitive.
- `idx_preguntas_encuesta_secuencia` (`id_encuesta, secuencia`) e `idx_preguntas_bloque` (`bloque_id`): Optimizan la carga ordenada del cuestionario.
- `idx_preguntas_opciones_gin` (`USING GIN (opciones)`): Índice invertido sobre opciones JSONB.
- `idx_respuestas_encuesta`, `idx_respuestas_encuesta_created` (`id_encuesta, created_at DESC`) e `idx_respuestas_dispositivo`: Aceleran las consultas del Dashboard y auditoría.
- `idx_respuestas_gin` (`USING GIN (respuestas)`) e `idx_respuestas_alertas_gin` (`USING GIN (alertas_detectadas)`): Aceleran búsquedas dentro de los arreglos JSONB de respuestas y alertas.

---

## 🚀 5. Guía Paso a Paso al Clonar o Copiar el Proyecto

Sigue estos pasos exactos cuando copies el proyecto a un nuevo servidor o estación de desarrollo:

### Paso 1: Configurar el archivo `backend/.env`

Crea o verifica el archivo `backend/.env` tomando como referencia `.env.example`:

```env
# Puerto donde escuchará el backend en desarrollo local (Vite redirige /api a 3001)
PORT=3001
NODE_ENV=development

# Orígenes permitidos por CORS (separados por coma)
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8085

# Conexión a PostgreSQL 16
# NOTA: Si usas el contenedor Docker de postgres desde tu máquina host, usa el puerto 5433.
# Dentro de docker-compose, el contenedor backend usa DB_HOST=postgres-db y DB_PORT=5432.
DB_HOST=127.0.0.1
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=CAMBIA_ESTA_CONTRASENA_SEGURA
DB_NAME=mi_base_datos
DB_POOL_MAX=20

# Secreto criptográfico JWT (mínimo 32 caracteres aleatorios en producción)
JWT_SECRET=CAMBIA_ESTE_SECRETO_JWT_POR_UNA_CADENA_ALEATORIA_SEGURA_2026
JWT_EXPIRES_IN=7d

# Configuración del motor de IA Ollama
# Si Ollama corre en Docker expuesto en 11435: http://127.0.0.1:11435
# Si Ollama corre instalado localmente: http://127.0.0.1:11434
OLLAMA_HOST=http://127.0.0.1:11435
OLLAMA_MODEL=llama3
```

### Paso 2: Levantar PostgreSQL 16 y Ollama con Docker Compose

Desde la raíz del repositorio (`HablandoContigo/`):

```bash
# Levantar todos los servicios (PostgreSQL, Ollama, Backend y Frontend)
docker compose up -d --build

# O si deseas desarrollar localmente con Node y solo usar PostgreSQL + Ollama en Docker:
docker compose up -d postgres-db ollama
```

### Paso 3: Descargar el modelo LLM (`llama3`) en el contenedor de Ollama

Una vez que el contenedor `hablandocontigo_ollama` esté en ejecución, descarga el modelo configurado en `OLLAMA_MODEL`:

```bash
docker exec -it hablandocontigo_ollama ollama pull llama3
```

> **Nota:** Si el servidor no dispone de GPU o Ollama está apagado, **el backend seguirá funcionando al 100%** gracias a su motor heurístico local integrado en `src/services/ia/` y `src/asistenteIA/`.

### Paso 4: Ejecutar el Backend en Desarrollo o Producción Local

```bash
cd backend

# Instalar dependencias
npm install

# Modo Desarrollo (con recarga automática mediante tsx):
npm run dev

# Compilar TypeScript a JavaScript (genera la carpeta dist/):
npm run build

# Modo Producción (ejecuta node dist/index.js):
npm start
```

### Paso 5: Verificar el Estado del Servidor

Abre en tu navegador o consulta con `curl`:

- **Healthcheck JSON/HTML:** `http://localhost:3001/api/health`
- **Catálogo de Preguntas:** `http://localhost:3001/api/preguntas`
- **Configuración de Alertas:** `http://localhost:3001/api/alertas-config`
