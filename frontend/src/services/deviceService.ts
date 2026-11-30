/**
 * ============================================================================
 * SERVICIO DE DISPOSITIVO Y GEOLOCALIZACIÓN (src/services/deviceService.ts)
 * ============================================================================
 *
 * ¿QUÉ ES Y QUÉ HACE?
 * Actúa como fachada unificada (barrel file) para los servicios de identificación
 * anónima del dispositivo y captura de ubicación geográfica/sede durante el
 * diligenciamiento de encuestas.
 *
 * ¿CÓMO FUNCIONA?
 * - Re-exporta todas las funciones y tipos de `./uuidService` (generación y
 *   persistencia de UUID anónimo por navegador y sellos de fecha/hora).
 * - Re-exporta todas las funciones y tipos de `./ubicacionService` (lectura de
 *   coordenadas GPS mediante `navigator.geolocation`, geocodificación inversa y
 *   fallback por dirección IP).
 *
 * DEPENDENCIAS:
 * - `./uuidService`
 * - `./ubicacionService`
 *
 * CONEXIONES CON OTROS MÓDULOS:
 * - Importado por `useEncuestas.ts`, `ResponderEncuestaView.vue` y los módulos
 *   de auditoría de participación por sede.
 *
 * NOTAS PARA DESARROLLADORES:
 * - Importa siempre desde `@/services/deviceService` en las vistas para mantener
 *   desacoplada la implementación interna de UUID y GPS.
 */

export * from './uuidService'
export * from './ubicacionService'