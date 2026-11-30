/**
 * ============================================================================
 * SERVIDOR PRINCIPAL BACKEND EXPRESS + TYPESCRIPT (backend/src/index.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Es el punto de entrada maestro (entrypoint) del servidor REST API de
 *    HablandoContigo. Configura Express, la seguridad HTTP, las políticas CORS,
 *    los limitadores de tasa contra fuerza bruta, el endpoint de diagnóstico
 *    (`/api/health`), el montaje de los 8 módulos de rutas y el apagado
 *    elegante (graceful shutdown) del servidor y del pool de PostgreSQL.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Carga inmediatamente las variables de entorno con `import 'dotenv/config'`
 *      antes de importar cualquier ruta o controlador que lea `process.env`.
 *    - Paso 2: Construye la lista blanca de orígenes CORS (`allowedOrigins`) y
 *      valida dinámicamente orígenes locales/LAN mediante `esOrigenPermitido()`.
 *    - Paso 3: Aplica cabeceras de seguridad (`X-Content-Type-Options: nosniff`,
 *      `X-Frame-Options: DENY`, `Referrer-Policy`), parsers JSON/URL-encoded
 *      de hasta 10 MB (para soportar avatares en Base64) y bitácora de peticiones.
 *    - Paso 4: Registra `/api/health` y `/` (con respuesta dual JSON o tarjeta
 *      HTML escapada contra XSS) y `/api/alertas-config`.
 *    - Paso 5: Aplica limitación de tasa en memoria (`crearLimitadorTasa`) sobre
 *      `/api/auth/login` (máx. 20 intentos / 15 min) y `/api/ia` (60 req / 5 min).
 *    - Paso 6: Monta los 8 enrutadores bajo `/api/*`, captura rutas inexistentes
 *      (404) y excepciones no controladas (500), e invoca `inicializarBaseDatos()`
 *      antes de abrir el puerto HTTP.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `dotenv/config`: Carga temprana de variables de entorno desde `.env`.
 *    - `express`: Servidor HTTP, middlewares y enrutamiento REST.
 *    - `cors`: Control de acceso entre orígenes (Cross-Origin Resource Sharing).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Variables de `backend/.env` o `docker-compose.yml`; importa
 *      `./config/db.js`, `./routes/*Routes.js` y `./controllers/encuestasController.js`.
 *    - Salidas: Expone la API REST en `http://localhost:PORT/api/*` consumida
 *      por el Frontend Vue 3 (`frontend/src/services/api.ts`) y por el healthcheck
 *      de Docker (`docker/Dockerfile.backend`).
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Nunca muevas `import 'dotenv/config'` debajo de otros imports: en ES Modules
 *      los imports se evalúan en orden, y `authMiddleware.ts` / `loginControlador.ts`
 *      necesitan que `process.env.JWT_SECRET` ya esté cargado.
 *    - En producción (`NODE_ENV=production`), puedes desactivar el acceso desde
 *      IPs privadas de red local definiendo `ALLOW_LAN_ORIGINS=false`.
 * ============================================================================
 */

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { inicializarBaseDatos, pool } from './config/db.js'

import encuestasRoutes from './routes/encuestasRoutes.js'
import preguntasRoutes from './routes/preguntasRoutes.js'
import respuestasRoutes from './routes/respuestasRoutes.js'
import historicoRoutes from './routes/historicoRoutes.js'
import cuentasRoutes from './routes/cuentasRoutes.js'
import authRoutes from './routes/authRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import iaRoutes from './routes/iaRoutes.js'
import { getAlertasConfig } from './controllers/encuestasController.js'

const app = express()
const PORT = Number(process.env.PORT) || 3000

const extraOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean)

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'http://localhost:8085',
  'http://127.0.0.1:8085',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.trim()] : []),
  ...extraOrigins
])

function esOrigenPermitido(origin: string): boolean {
  if (allowedOrigins.has(origin)) return true

  try {
    const parsed = new URL(origin)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false

    const permitirLan =
      process.env.NODE_ENV !== 'production' ||
      process.env.ALLOW_LAN_ORIGINS !== 'false'

    if (permitirLan) {
      const host = parsed.hostname
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)
      ) {
        return true
      }
    }
  } catch {
    return false
  }

  return false
}

// Cabeceras de seguridad HTTP estándar
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  next()
})

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || esOrigenPermitido(origin)) {
      callback(null, true)
    } else {
      callback(new Error(`Origen no autorizado por política CORS: ${origin}`))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`)
  next()
})

/**
 * Crea un middleware ligero de limitación de tasa en memoria por IP
 */
function crearLimitadorTasa(maxSolicitudes: number, ventanaMs: number, mensajeError: string) {
  const registroIps = new Map<string, { conteo: number; expiraEn: number }>()

  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ahora = Date.now()
    const ip = String(req.ip || req.socket.remoteAddress || 'anon')
    const entrada = registroIps.get(ip)

    if (!entrada || ahora > entrada.expiraEn) {
      registroIps.set(ip, { conteo: 1, expiraEn: ahora + ventanaMs })
      next()
      return
    }

    if (entrada.conteo >= maxSolicitudes) {
      res.status(429).json({ ok: false, error: mensajeError })
      return
    }

    entrada.conteo++
    next()
  }
}

function escaparHtml(texto: string): string {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const manejadorHealthCheck = async (req: express.Request, res: express.Response) => {
  let dbConectada = false
  let dbNombre = 'Desconocida'
  let dbHora = new Date().toISOString()
  let errorMsg = ''

  try {
    const dbRes = await pool.query('SELECT NOW() as hora, current_database() as db')
    if (dbRes.rows && dbRes.rows.length > 0) {
      dbConectada = true
      dbNombre = String(dbRes.rows[0].db || 'Desconocida')
      dbHora = String(dbRes.rows[0].hora || dbHora)
    }
  } catch (err: any) {
    const esProd = process.env.NODE_ENV === 'production'
    errorMsg = esProd ? 'Verificando conexión con PostgreSQL' : (err?.message || String(err))
  }

  if (req.headers.accept?.includes('text/html')) {
    const colorBadge = dbConectada ? '#10b981' : '#f59e0b'
    const textoBadge = dbConectada ? '🟢 100% Operativo y Conectado' : '🟡 Backend Operativo (Verificando BD)'
    const dbNombreSeguro = escaparHtml(dbNombre)
    const estadoDetalleSeguro = dbConectada ? 'Conectada' : escaparHtml(errorMsg)

    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.send(`<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><title>HablandoContigo — Estado del Servidor</title></head>
<body style="font-family:sans-serif;background:#0b1120;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <div style="background:#1e293b;padding:2rem;border-radius:1.25rem;border:1px solid #334155;text-align:center;max-width:480px;">
    <div style="color:${colorBadge};font-weight:700;margin-bottom:0.75rem;">${textoBadge}</div>
    <h1 style="font-size:1.35rem;margin:0 0 0.5rem;">Servidor Backend Activo</h1>
    <p style="color:#94a3b8;font-size:0.9rem;">Base de datos: <strong>${dbNombreSeguro}</strong> (${estadoDetalleSeguro})</p>
  </div>
</body>
</html>`)
    return
  }

  res.json({
    ok: dbConectada,
    status: dbConectada ? 'ok' : 'degraded',
    mensaje: dbConectada
      ? 'Servidor y base de datos conectados exitosamente.'
      : 'Servidor activo, verificando disponibilidad de base de datos.',
    database: {
      motor: 'PostgreSQL 16 (Docker)',
      nombre: dbNombre,
      conectada: dbConectada,
      timestamp: dbHora
    }
  })
}

app.get('/api/health', manejadorHealthCheck)
app.get('/', manejadorHealthCheck)
app.get('/api/alertas-config', getAlertasConfig)

// Limitadores de tasa para rutas sensibles
app.use(
  '/api/auth/login',
  crearLimitadorTasa(20, 15 * 60 * 1000, 'Demasiados intentos de inicio de sesión. Intente nuevamente en unos minutos.')
)
app.use(
  '/api/ia',
  crearLimitadorTasa(60, 5 * 60 * 1000, 'Límite de consultas al motor de IA alcanzado temporalmente.')
)

app.use('/api/auth', authRoutes)
app.use('/api/encuestas', encuestasRoutes)
app.use('/api/preguntas', preguntasRoutes)
app.use('/api/respuestas', respuestasRoutes)
app.use('/api/historico-periodos', historicoRoutes)
app.use('/api/cuentas', cuentasRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/ia', iaRoutes)

app.use((req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` })
})

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ServerError] Excepción no controlada:', err)
  const esProd = process.env.NODE_ENV === 'production'
  res.status(500).json({
    error: 'Error interno del servidor',
    ...(esProd ? {} : { message: err?.message || String(err) })
  })
})

async function main() {
  await inicializarBaseDatos()
  const server = app.listen(PORT, () => {
    console.log(`[Backend] HablandoContigo escuchando en http://localhost:${PORT}/api`)
  })

  const apagarServidor = async (senal: string) => {
    console.log(`[Backend] Señal ${senal} recibida. Cerrando servidor y pool de PostgreSQL...`)
    server.close(async () => {
      await pool.end().catch(() => {})
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => apagarServidor('SIGTERM'))
  process.on('SIGINT', () => apagarServidor('SIGINT'))
}

main().catch((err) => {
  console.error('[FatalServerInitError]', err)
})
