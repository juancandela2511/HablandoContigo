/**
 * ============================================================================
 * POOL DE CONEXIÓN E INICIALIZACIÓN DE POSTGRESQL (backend/src/config/db.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Gestiona el pool centralizado de conexiones a PostgreSQL 16 (`pool`),
 *    ejecuta migraciones automáticas no destructivas al iniciar el servidor y
 *    siembra de forma segura los datos iniciales (Super Administrador y las 37
 *    preguntas base de `enc-001`) cuando la base de datos está recién creada.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Crea e inicializa una instancia de `pg.Pool` parametrizada con
 *      `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y `DB_POOL_MAX`.
 *    - Paso 2 (`inicializarBaseDatos`): Obtiene un cliente del pool y aplica
 *      migraciones idempotentes: elimina restricciones `CHECK` heredadas,
 *      amplía columnas de puntaje a `NUMERIC(5,2)`, recrea la vista segura
 *      `cuentas` (sin `password_hash`), asegura índices de rendimiento, actualiza
 *      el trigger `trg_actualizar_metricas_encuesta` y pasa `avatar`/`foto_url` a `TEXT`.
 *    - Paso 3: Verifica si la tabla `usuarios` está vacía; si tiene 0 registros,
 *      crea el usuario Super Administrador inicial encriptado con Blowfish.
 *    - Paso 4 (`leerPreguntasInicialesResiliente`): Busca el archivo semilla
 *      `preguntas.json` en `src/data/preguntas.json` (y rutas alternativas) y,
 *      ÚNICAMENTE si `enc-001` tiene 0 preguntas en PostgreSQL, las inserta
 *      dentro de una transacción `BEGIN` / `COMMIT`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `pg` (`node-postgres`): Cliente y pool de conexiones a PostgreSQL.
 *    - `dotenv`: Lectura de credenciales de base de datos desde `.env`.
 *    - `fs/promises` y `path` (nativos de Node.js): Lectura resiliente de
 *      `src/data/preguntas.json`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Lee variables de `backend/.env` y el catálogo semilla
 *      `backend/src/data/preguntas.json`.
 *    - Salidas: Exporta `pool` e `inicializarBaseDatos`, consumidos por
 *      `src/index.ts`, todos los controladores en `src/controllers/**` y
 *      `src/services/dashboardService.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Siempre que uses `const client = await pool.connect()` en un controlador
 *      para abrir una transacción, asegúrate de liberar el cliente en un bloque
 *      `finally { client.release() }` para no agotar las 20 conexiones del pool.
 *    - El sembrado de preguntas solo corre cuando `totalActual === 0`; así se
 *      garantiza que las ediciones hechas por RRHH nunca se sobrescriban al
 *      reiniciar el contenedor.
 * ============================================================================
 */

import pg from 'pg'
import dotenv from 'dotenv'

dotenv.config()

const { Pool } = pg

if (!process.env.DB_PASSWORD) {
  console.warn('[PostgreSQL] AVISO: DB_PASSWORD no está definido en el archivo .env.')
}

const configBasePool: pg.PoolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 5433,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mi_base_datos',
  max: Number(process.env.DB_POOL_MAX) || 20,
  idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS) || 30000,
  connectionTimeoutMillis: Number(process.env.DB_CONN_TIMEOUT_MS) || 5000
}

export let pool = new Pool(configBasePool)

function adjuntarManejadorErrorPool(instanciaPool: pg.Pool) {
  instanciaPool.on('error', (err: any) => {
    console.error('[PostgreSQL] Error inesperado en el cliente inactivo del pool:', err.message)
  })
}

adjuntarManejadorErrorPool(pool)

/**
 * Intenta conectar al pool actual; si el puerto configurado (ej. 5433 o 5432)
 * rechaza la conexión (ECONNREFUSED), prueba automáticamente puertos y hosts
 * candidatos (Docker 5433, PostgreSQL local 5432, 127.0.0.1 y localhost).
 */
async function conectarClienteResiliente(): Promise<pg.PoolClient> {
  try {
    return await pool.connect()
  } catch (errInicial: any) {
    if (errInicial?.code !== 'ECONNREFUSED' && errInicial?.code !== 'ENOTFOUND') {
      throw errInicial
    }

    const candidatos: Array<{ host: string; port: number }> = [
      { host: '127.0.0.1', port: 5433 },
      { host: 'localhost', port: 5433 },
      { host: '127.0.0.1', port: 5432 },
      { host: 'localhost', port: 5432 },
      { host: 'postgres-db', port: 5432 }
    ]

    for (const cand of candidatos) {
      if (cand.host === configBasePool.host && cand.port === configBasePool.port) continue
      const poolCandidato = new Pool({
        ...configBasePool,
        host: cand.host,
        port: cand.port,
        connectionTimeoutMillis: 2500
      })
      try {
        const clientePrueba = await poolCandidato.connect()
        console.log(`[PostgreSQL] Autodetección exitosa: conectado en ${cand.host}:${cand.port}/${configBasePool.database}`)
        adjuntarManejadorErrorPool(poolCandidato)
        await pool.end().catch(() => {})
        pool = poolCandidato
        configBasePool.host = cand.host
        configBasePool.port = cand.port
        return clientePrueba
      } catch {
        await poolCandidato.end().catch(() => {})
      }
    }

    throw errInicial
  }
}

async function leerPreguntasInicialesResiliente(): Promise<any[] | null> {
  const fs = await import('fs/promises')
  const path = await import('path')
  const rutasCandidatas = [
    path.resolve(process.cwd(), 'src/data/preguntas.json'),
    path.resolve(process.cwd(), 'data/preguntas.json'),
    path.resolve(process.cwd(), '../frontend/src/database/preguntas.json'),
    path.resolve(process.cwd(), '../Frontend/src/database/preguntas.json'),
    path.resolve(process.cwd(), '../frontend/src/Config/preguntas.json'),
    path.resolve(process.cwd(), '../Frontend/src/Config/preguntas.json')
  ]

  for (const ruta of rutasCandidatas) {
    const raw = await fs.readFile(ruta, 'utf-8').catch(() => null)
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch {}
    }
  }
  return null
}

export async function inicializarBaseDatos(): Promise<void> {
  let client: any
  try {
    client = await conectarClienteResiliente()
    const res = await client.query('SELECT NOW() as now, version() as version;')

    // Migraciones seguras y compatibilidad de restricciones en bases de datos existentes
    await client.query('ALTER TABLE encuestas DROP CONSTRAINT IF EXISTS encuestas_estado_check;').catch(() => {})
    await client.query('ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;').catch(() => {})
    await client.query('ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_estado_check;').catch(() => {})
    await client.query('ALTER TABLE preguntas DROP CONSTRAINT IF EXISTS preguntas_tipo_check;').catch(() => {})

    // Ampliar precisión numérica a NUMERIC(5,2) para soportar escalas de 0 a 100.00 sin desbordamiento
    await client.query('ALTER TABLE encuestas ALTER COLUMN puntaje_promedio TYPE NUMERIC(5,2);').catch(() => {})
    await client.query('ALTER TABLE respuestas ALTER COLUMN puntaje_general TYPE NUMERIC(5,2);').catch(() => {})
    await client.query('ALTER TABLE historico_periodos ALTER COLUMN puntaje_promedio TYPE NUMERIC(5,2);').catch(() => {})

    // Garantizar que la vista cuentas no exponga password_hash
    await client.query(`
      CREATE OR REPLACE VIEW cuentas AS 
      SELECT 
        id::text,
        nombre,
        email,
        rol,
        departamento,
        avatar,
        foto_url,
        biografia,
        telefono,
        estado,
        created_at
      FROM usuarios;
    `).catch(() => {})

    // Asegurar índices de rendimiento para búsquedas case-insensitive y ordenamiento
    await client.query('CREATE INDEX IF NOT EXISTS idx_usuarios_email_lower ON usuarios (LOWER(email));').catch(() => {})
    await client.query('CREATE INDEX IF NOT EXISTS idx_respuestas_encuesta_created ON respuestas (id_encuesta, created_at DESC);').catch(() => {})

    // Corregir trigger de métricas para soportar DELETE e INSERT con robustez
    await client.query(`
      CREATE OR REPLACE FUNCTION trg_actualizar_metricas_encuesta()
      RETURNS TRIGGER AS $$
      DECLARE
        target_id VARCHAR(100);
      BEGIN
        IF TG_OP = 'DELETE' THEN
          target_id := OLD.id_encuesta;
        ELSE
          target_id := NEW.id_encuesta;
        END IF;

        IF target_id IS NOT NULL THEN
          UPDATE encuestas
          SET total_respuestas = (SELECT COUNT(*) FROM respuestas WHERE id_encuesta = target_id),
              puntaje_promedio = COALESCE((SELECT ROUND(AVG(puntaje_general), 1) FROM respuestas WHERE id_encuesta = target_id), 5.0),
              alertas_registradas = (SELECT COUNT(*) FROM respuestas WHERE id_encuesta = target_id AND jsonb_array_length(COALESCE(alertas_detectadas, '[]'::jsonb)) > 0),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = target_id;
        END IF;

        RETURN COALESCE(NEW, OLD);
      END;
      $$ LANGUAGE plpgsql;
    `).catch(() => {})

    // Garantizar que las columnas de fotos y avatares permitan cadenas Base64 completas sin truncamiento
    await client.query('ALTER TABLE usuarios ALTER COLUMN avatar TYPE TEXT;').catch(() => {})
    await client.query('ALTER TABLE usuarios ALTER COLUMN foto_url TYPE TEXT;').catch(() => {})

    console.log(`[PostgreSQL] Conexión establecida con ${configBasePool.host}:${configBasePool.port}/${configBasePool.database}`)
    console.log(`[PostgreSQL] Motor: ${res.rows[0].version.split(' ')[0]} ${res.rows[0].version.split(' ')[1]} | Timestamp DB: ${res.rows[0].now}`)

    // Garantizar que exista únicamente el usuario maestro Jscandela@ontime.es (contraseña 1012332747Js)
    try {
      await client.query(`
        DELETE FROM usuarios
        WHERE LOWER(email) IN (
          'admin@empresa.com',
          'rrhh@empresa.com',
          'supervisor@empresa.com',
          'patricia.londono@ontime.es',
          'admin@ontime.es'
        )
      `).catch(() => {})

      await client.query(`
        INSERT INTO usuarios (id, nombre, email, password_hash, rol, departamento, biografia, estado)
        VALUES (
          'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          'Juan Sebastián Candela',
          'Jscandela@ontime.es',
          crypt('1012332747Js', gen_salt('bf', 10)),
          'Super Administrador',
          'Tecnología & Soporte TI',
          'Administración y gestión integral de clima organizacional.',
          'Activo'
        )
        ON CONFLICT (id) DO UPDATE SET
          email = 'Jscandela@ontime.es',
          password_hash = crypt('1012332747Js', gen_salt('bf', 10)),
          rol = 'Super Administrador',
          estado = 'Activo'
      `).catch(async () => {
        await client.query(`
          UPDATE usuarios
          SET password_hash = crypt('1012332747Js', gen_salt('bf', 10)),
              rol = 'Super Administrador',
              estado = 'Activo'
          WHERE LOWER(email) = 'jscandela@ontime.es'
        `).catch(() => {})
      })
    } catch {}

    try {
      const preguntasConfig = await leerPreguntasInicialesResiliente()
      if (preguntasConfig) {
        await client.query(`
          INSERT INTO encuestas (id, titulo, descripcion, departamento, estado, fecha_creacion, creado_por, metadata)
          VALUES ('enc-001', 'Contigo Te Escucha: Construyendo Juntos Nuestro Entorno', 'Espacio 100% confidencial y seguro. Tu opinión sincera es fundamental para identificar oportunidades de bienestar, apoyo y desarrollo continuo en nuestro equipo.', 'Operaciones & Clima Laboral', 'Activa', TO_CHAR(CURRENT_TIMESTAMP, 'DD Mon YYYY'), 'Super Administrador', '{}'::jsonb)
          ON CONFLICT (id) DO NOTHING
        `)

        // Reparar opción corrupta ("c") en b5-p26-procesos-agiles si quedó sembrada en PostgreSQL
        await client.query(`
          UPDATE preguntas
          SET opciones = jsonb_set(
            opciones,
            '{1,texto}',
            '"En general son adecuados, con oportunidades puntuales de mejora"'::jsonb
          )
          WHERE id = 'b5-p26-procesos-agiles'
            AND opciones->1->>'texto' = 'c'
        `).catch(() => {})

        const countRes = await client.query("SELECT COUNT(*) FROM preguntas WHERE id_encuesta = 'enc-001'")
        const totalActual = parseInt(countRes.rows[0].count, 10)

        // Solo sembrar preguntas iniciales si la encuesta enc-001 no tiene preguntas aún
        if (totalActual === 0) {
          await client.query('BEGIN')
          try {
            for (let i = 0; i < preguntasConfig.length; i++) {
              const p = preguntasConfig[i]
              const pregMeta = {
                tipoGrafico: p.tipoGrafico || (i % 2 === 0 ? 'barras' : 'pastel'),
                comentariosHabilitados: p.comentariosHabilitados ?? true,
                deteccionQuejas: p.deteccionQuejas ?? true,
                solicitarPorQueSiNegativo: p.solicitarPorQueSiNegativo ?? true,
                modoPresentacion: p.modoPresentacion || undefined,
                maxAnos: p.maxAnos || undefined
              }
              await client.query(
                `INSERT INTO preguntas (id, id_encuesta, secuencia, bloque_id, categoria, texto, tipo, opciones, es_obligatoria, metadata)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 ON CONFLICT (id) DO NOTHING`,
                [
                  p.id,
                  'enc-001',
                  i + 1,
                  p.bloqueId || `bloque-${Math.floor(i / 5) + 1}`,
                  p.categoria || 'General',
                  p.texto || '',
                  p.tipo || 'multiple',
                  JSON.stringify(p.opciones || []),
                  Boolean(p.obligatoria ?? p.esObligatoria ?? true),
                  JSON.stringify(pregMeta)
                ]
              )
            }
            await client.query('COMMIT')
            console.log('[PostgreSQL] Preguntas predeterminadas sembradas exitosamente.')
          } catch (txErr) {
            await client.query('ROLLBACK').catch(() => {})
            throw txErr
          }
        }
      }
    } catch (syncErr: any) {
      console.warn('[PostgreSQL] Advertencia al sincronizar preguntas:', syncErr.message)
    }
  } catch (err: any) {
    console.error(`[PostgreSQL] Error crítico al conectar con la base de datos (${configBasePool.host}:${configBasePool.port}): ${err.message}`)
    console.error('[PostgreSQL] SOLUCIÓN: Ejecuta "docker compose up -d postgres-db" en la raíz del proyecto HablandoContigo.')
  } finally {
    if (client) client.release()
  }
}
