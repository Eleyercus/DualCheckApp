/**
 * Migración para bases EXISTENTES: agrega las restricciones únicas que evitan
 * registros duplicados cuando llegan dos peticiones al mismo tiempo
 * (hallazgos QA-01 y QA-02 de la auditoría del 2026-12-03).
 *
 *   - asistencia:   UNIQUE (id_asignacion, semana)
 *   - asignaciones: columna generada `activa_unica` + UNIQUE (id_estudiante, activa_unica)
 *                   → un estudiante solo puede tener una asignación activa
 *
 * Una base creada con el schema.sql actual ya las trae; no hace falta correr esto.
 *
 * Uso (desde server/):
 *   node scripts/migrar_restricciones_unicas.js
 *   (usa la base de server/.env; para otra: $env:DB_NAME='dualcheck_qa'; node scripts/...)
 *
 * Qué hace con los datos:
 *   - Semanas duplicadas: las fusiona en la fila más antigua conservando las
 *     confirmaciones (si alguna copia tenía la confirmación, se conserva).
 *   - Estudiantes con más de una asignación activa: NO cambia nada; los lista
 *     y se detiene para que el administrador cancele o concluya las sobrantes
 *     desde la app. Después se vuelve a correr el script.
 *
 * Es seguro correrlo más de una vez.
 */
const path = require('path')
const mysql = require('mysql2/promise')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

async function existeIndice(conn, tabla, indice) {
  const [r] = await conn.query(
    'SELECT 1 FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ? LIMIT 1',
    [tabla, indice]
  )
  return r.length > 0
}

async function existeColumna(conn, tabla, columna) {
  const [r] = await conn.query(
    'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ? LIMIT 1',
    [tabla, columna]
  )
  return r.length > 0
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  console.log(`Base: ${process.env.DB_NAME}`)

  // ── asistencia ────────────────────────────────────────────────
  if (await existeIndice(conn, 'asistencia', 'uq_asignacion_semana')) {
    console.log('✓ asistencia ya tiene uq_asignacion_semana')
  } else {
    const [dups] = await conn.query(`
      SELECT id_asignacion, semana, COUNT(*) AS n FROM asistencia
      GROUP BY id_asignacion, semana HAVING n > 1
    `)
    if (dups.length > 0) {
      console.log(`→ Fusionando ${dups.length} semana(s) duplicada(s):`)
      dups.forEach(d => console.log(`    asignación ${d.id_asignacion}, semana ${d.semana} (${d.n} filas)`))
      await conn.beginTransaction()
      await conn.query(`
        UPDATE asistencia a JOIN (
          SELECT id_asignacion, semana, MIN(id) AS id_min,
                 MAX(confirmacion_docente) AS d, MIN(fecha_docente) AS fd,
                 MAX(confirmacion_estudiante) AS e, MIN(fecha_estudiante) AS fe
          FROM asistencia GROUP BY id_asignacion, semana HAVING COUNT(*) > 1
        ) g ON a.id = g.id_min
        SET a.confirmacion_docente = g.d, a.fecha_docente = g.fd,
            a.confirmacion_estudiante = g.e, a.fecha_estudiante = g.fe
      `)
      await conn.query(`
        DELETE a FROM asistencia a JOIN asistencia b
          ON a.id_asignacion = b.id_asignacion AND a.semana = b.semana AND a.id > b.id
      `)
      await conn.commit()
    }
    await conn.query('ALTER TABLE asistencia ADD UNIQUE KEY uq_asignacion_semana (id_asignacion, semana)')
    console.log('✓ asistencia: agregado uq_asignacion_semana')
  }

  // ── asignaciones ──────────────────────────────────────────────
  if (await existeIndice(conn, 'asignaciones', 'uq_estudiante_activa')) {
    console.log('✓ asignaciones ya tiene uq_estudiante_activa')
  } else {
    const [dups] = await conn.query(`
      SELECT e.matricula, e.nombre, e.apellido_p,
             GROUP_CONCAT(CONCAT('id ', a.id, ' / ', p.nombre) ORDER BY a.id SEPARATOR '; ') AS asignaciones
      FROM asignaciones a
      JOIN estudiantes e ON e.id = a.id_estudiante
      JOIN periodos p ON p.id = a.id_periodo
      WHERE a.estatus = 'activa'
      GROUP BY a.id_estudiante HAVING COUNT(*) > 1
    `)
    if (dups.length > 0) {
      console.log('\n✗ Estos estudiantes tienen más de una asignación activa. Cancela o concluye')
      console.log('  las sobrantes en Asignaciones y vuelve a correr el script:')
      dups.forEach(d => console.log(`    ${d.matricula} ${d.nombre} ${d.apellido_p}: ${d.asignaciones}`))
      await conn.end()
      process.exit(1)
    }
    if (!(await existeColumna(conn, 'asignaciones', 'activa_unica'))) {
      await conn.query(`
        ALTER TABLE asignaciones
          ADD COLUMN activa_unica tinyint GENERATED ALWAYS AS (IF(estatus = 'activa', 1, NULL)) STORED AFTER estatus
      `)
    }
    await conn.query('ALTER TABLE asignaciones ADD UNIQUE KEY uq_estudiante_activa (id_estudiante, activa_unica)')
    console.log('✓ asignaciones: agregado uq_estudiante_activa')
  }

  await conn.end()
  console.log('\nMigración completa.')
}

main().catch(err => {
  console.error('✗ Error en la migración:', err.message)
  process.exit(1)
})
