-- ============================================================================
-- SCRIPT DE INICIALIZACIÓN DE BASE DE DATOS POSTGRESQL 16 (docker/init/01-init.sql)
-- ============================================================================
-- 1. ¿QUÉ ES Y QUÉ HACE?
--    Script DDL y DML maestro que construye la arquitectura relacional y
--    documental (JSONB) de HablandoContigo en PostgreSQL 16+. Crea las
--    extensiones criptográficas, las 7 tablas del sistema, 1 vista segura,
--    10 índices B-Tree/GIN, 2 triggers automatizados y los datos semilla base.
--
-- 2. ¿CÓMO FUNCIONA PASO A PASO?
--    - Paso 1: Habilita las extensiones `uuid-ossp` (UUID v4) y `pgcrypto`
--      (encriptación Blowfish/bcrypt nativa en motor SQL).
--    - Paso 2: Crea las 7 tablas (`usuarios`, `encuestas`, `preguntas`,
--      `respuestas`, `historico_periodos`, `notificaciones`, `alertas_config`)
--      y la vista segura `cuentas` (que oculta `password_hash`).
--    - Paso 3: Crea índices B-Tree funcionales (`LOWER(email)`) e índices GIN
--      sobre columnas JSONB (`opciones`, `respuestas`, `alertas_detectadas`).
--    - Paso 4: Instala el trigger `trigger_hash_password` (encripta cualquier
--      contraseña en texto plano antes de INSERT/UPDATE en `usuarios`) y el
--      trigger `trigger_actualizar_metricas` (recalcula totales y promedios en
--      `encuestas` tras cada INSERT o DELETE en `respuestas`).
--    - Paso 5: Inserta de forma idempotente (`ON CONFLICT DO NOTHING`) el
--      Super Administrador inicial, la encuesta troncal `enc-001` y las 3
--      configuraciones base de alertas psicosociales.
--
-- 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
--    - Motor: PostgreSQL 16+ (imagen `postgres:16-alpine`).
--    - Extensiones nativas: `uuid-ossp`, `pgcrypto`, lenguaje procedural `plpgsql`.
--
-- 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
--    - Entradas: Montado automáticamente por `docker-compose.yml` dentro de
--      `/docker-entrypoint-initdb.d/01-init.sql`.
--    - Salidas: Esquema vivo consultado y mantenido en caliente por
--      `backend/src/config/db.ts` (`inicializarBaseDatos`) y los controladores.
--
-- 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
--    - Docker ejecuta `/docker-entrypoint-initdb.d/` ÚNICAMENTE cuando el
--      volumen `pgdata` está vacío por primera vez.
--    - Si el volumen ya existe, cualquier ajuste de esquema o migración se
--      aplica automáticamente al iniciar el backend en `backend/src/config/db.ts`.
-- ============================================================================

-- 1. EXTENSIONES ESENCIALES (Criptografía y UUIDs)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. TABLA: usuarios (con contraseñas blindadas mediante pgcrypto / Blowfish)
CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol VARCHAR(50) NOT NULL DEFAULT 'Administrador' CHECK (rol IN ('Super Administrador', 'Administrador', 'Supervisor', 'Analista RRHH', 'Auditor', 'Gestor')),
  departamento VARCHAR(150) DEFAULT 'General',
  avatar TEXT,
  foto_url TEXT,
  biografia TEXT,
  telefono VARCHAR(50),
  estado VARCHAR(20) DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Inactivo', 'Suspendido')),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Vista de compatibilidad con cuentas (sin exponer password_hash por seguridad)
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

-- 3. TABLA: encuestas (Campañas y periodos)
CREATE TABLE IF NOT EXISTS encuestas (
  id VARCHAR(100) PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  descripcion TEXT,
  departamento VARCHAR(150) NOT NULL DEFAULT 'General',
  creado_por VARCHAR(150) NOT NULL DEFAULT 'Super Administrador',
  fecha_creacion VARCHAR(50) NOT NULL,
  estado VARCHAR(50) NOT NULL DEFAULT 'Activa' CHECK (estado IN ('Activa', 'Borrador', 'Cerrada', 'Archivada')),
  total_respuestas INT DEFAULT 0,
  alertas_registradas INT DEFAULT 0,
  puntaje_promedio NUMERIC(5,2) DEFAULT 5.0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. TABLA: preguntas (Las preguntas de clima con JSONB y opciones)
CREATE TABLE IF NOT EXISTS preguntas (
  id VARCHAR(100) PRIMARY KEY,
  id_encuesta VARCHAR(100) NOT NULL REFERENCES encuestas(id) ON DELETE CASCADE,
  secuencia INT NOT NULL DEFAULT 1,
  bloque_id VARCHAR(50) NOT NULL,
  categoria VARCHAR(150) NOT NULL,
  texto TEXT NOT NULL,
  tipo VARCHAR(50) NOT NULL DEFAULT 'multiple' CHECK (tipo IN ('multiple', 'escala', 'texto', 'abierta', 'booleano')),
  opciones JSONB NOT NULL DEFAULT '[]'::jsonb,
  es_obligatoria BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLA: respuestas (Envíos de colaboradores anónimos o identificados)
CREATE TABLE IF NOT EXISTS respuestas (
  id_respuesta VARCHAR(100) PRIMARY KEY,
  id_encuesta VARCHAR(100) NOT NULL REFERENCES encuestas(id) ON DELETE CASCADE,
  id_usuario UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  titulo_encuesta VARCHAR(255) NOT NULL,
  dispositivo_uuid VARCHAR(100) NOT NULL,
  nombre_equipo_pc VARCHAR(150),
  cuenta_usuario_pc VARCHAR(150),
  ubicacion JSONB DEFAULT '{}'::jsonb,
  fecha VARCHAR(50) NOT NULL,
  hora VARCHAR(50) NOT NULL,
  duracion_segundos INT DEFAULT 0,
  timestamp_iso VARCHAR(100) NOT NULL,
  puntaje_general NUMERIC(5,2) DEFAULT 5.0,
  alertas_detectadas JSONB DEFAULT '[]'::jsonb,
  categorias_alerta JSONB DEFAULT '[]'::jsonb,
  respuestas JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABLA: historico_periodos (Comparativas anuales)
CREATE TABLE IF NOT EXISTS historico_periodos (
  id VARCHAR(100) PRIMARY KEY,
  id_encuesta VARCHAR(100) REFERENCES encuestas(id) ON DELETE SET NULL,
  titulo_periodo VARCHAR(255) NOT NULL,
  anio INT NOT NULL,
  fecha_cierre VARCHAR(100) NOT NULL,
  total_respuestas INT DEFAULT 0,
  alertas_registradas INT DEFAULT 0,
  puntaje_promedio NUMERIC(5,2) DEFAULT 0.0,
  porcentaje_satisfaccion NUMERIC(5,2) DEFAULT 0.0,
  desglose_bloques JSONB DEFAULT '[]'::jsonb,
  cerrado_por VARCHAR(150) DEFAULT 'Super Administrador',
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. TABLA: notificaciones
CREATE TABLE IF NOT EXISTS notificaciones (
  id VARCHAR(100) PRIMARY KEY,
  tipo VARCHAR(50) NOT NULL,
  titulo VARCHAR(255) NOT NULL,
  descripcion TEXT,
  mensaje TEXT,
  departamento VARCHAR(150),
  tipo_alerta VARCHAR(150),
  severidad VARCHAR(50) DEFAULT 'Moderada',
  estado VARCHAR(50) DEFAULT 'Detectada',
  fecha VARCHAR(50),
  leida BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABLA: alertas_config
CREATE TABLE IF NOT EXISTS alertas_config (
  id VARCHAR(100) PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  nivel INT NOT NULL DEFAULT 1,
  severidad VARCHAR(50) NOT NULL DEFAULT 'Crítica',
  icono VARCHAR(50) DEFAULT 'AlertTriangle',
  color_hex VARCHAR(20) DEFAULT '#ef4444',
  activa BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- ÍNDICES DE ALTO RENDIMIENTO (B-TREE & GIN PARA JSONB)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_email_lower ON usuarios (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_preguntas_encuesta_secuencia ON preguntas(id_encuesta, secuencia);
CREATE INDEX IF NOT EXISTS idx_preguntas_bloque ON preguntas(bloque_id);
CREATE INDEX IF NOT EXISTS idx_preguntas_opciones_gin ON preguntas USING GIN (opciones);
CREATE INDEX IF NOT EXISTS idx_respuestas_encuesta ON respuestas(id_encuesta);
CREATE INDEX IF NOT EXISTS idx_respuestas_encuesta_created ON respuestas (id_encuesta, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_respuestas_dispositivo ON respuestas(dispositivo_uuid);
CREATE INDEX IF NOT EXISTS idx_respuestas_gin ON respuestas USING GIN (respuestas);
CREATE INDEX IF NOT EXISTS idx_respuestas_alertas_gin ON respuestas USING GIN (alertas_detectadas);

-- ============================================================================
-- FUNCIÓN Y TRIGGER: ENCRIPTACIÓN AUTOMÁTICA DE CONTRASEÑAS (Blowfish / bcrypt)
-- ============================================================================
CREATE OR REPLACE FUNCTION trg_hash_password_usuarios()
RETURNS TRIGGER AS $$
BEGIN
  -- Si el password_hash no comienza con un hash válido bcrypt ($2a$ o $2b$), se encripta automáticamente
  IF NEW.password_hash IS NOT NULL AND NEW.password_hash NOT LIKE '$2%' THEN
    NEW.password_hash := crypt(NEW.password_hash, gen_salt('bf', 10));
  END IF;
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_hash_password ON usuarios;
CREATE TRIGGER trigger_hash_password
BEFORE INSERT OR UPDATE OF password_hash ON usuarios
FOR EACH ROW
EXECUTE FUNCTION trg_hash_password_usuarios();

-- Trigger para actualizar total_respuestas en encuestas al ingresar o eliminar una respuesta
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

DROP TRIGGER IF EXISTS trigger_actualizar_metricas ON respuestas;
CREATE TRIGGER trigger_actualizar_metricas
AFTER INSERT OR DELETE ON respuestas
FOR EACH ROW
EXECUTE FUNCTION trg_actualizar_metricas_encuesta();

-- ============================================================================
-- SEED DATA INICIAL
-- ============================================================================

-- 1. Insertar Usuario Super Administrador inicial
-- El trigger la encriptará con pgcrypto blowfish automáticamente
INSERT INTO usuarios (id, nombre, email, password_hash, rol, departamento, biografia, estado)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Juan Sebastián Candela',
  'Jscandela@ontime.es',
  '1012332747Js',
  'Super Administrador',
  'Tecnología & Soporte TI',
  'Administración y gestión integral de clima organizacional.',
  'Activo'
) ON CONFLICT (email) DO NOTHING;

-- 2. Encuesta Base Troncal (DO NOTHING para no sobrescribir personalizaciones previas)
INSERT INTO encuestas (id, titulo, descripcion, departamento, creado_por, fecha_creacion, estado, total_respuestas, alertas_registradas, puntaje_promedio)
VALUES (
  'enc-001',
  'Contigo Te Escucha: Construyendo Juntos Nuestro Entorno',
  'Espacio 100% confidencial y seguro. Tu opinión sincera es fundamental para identificar oportunidades de bienestar, apoyo y desarrollo continuo en nuestro equipo.',
  'Operaciones & Clima Laboral',
  'Super Administrador',
  '15 Sep 2026',
  'Activa',
  0,
  0,
  5.0
) ON CONFLICT (id) DO NOTHING;

-- 3. Configuración de alertas base
INSERT INTO alertas_config (id, nombre, nivel, severidad, icono, color_hex, activa)
VALUES 
  ('alt-1', 'Acoso o Conflicto Laboral', 1, 'Crítica', 'AlertTriangle', '#ef4444', TRUE),
  ('alt-2', 'Sobrecarga y Burnout', 2, 'Alta', 'Zap', '#f97316', TRUE),
  ('alt-3', 'Insatisfacción Salarial / Beneficios', 3, 'Moderada', 'TrendingDown', '#eab308', TRUE)
ON CONFLICT (id) DO NOTHING;
