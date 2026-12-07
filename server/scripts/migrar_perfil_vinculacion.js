/**
 * Migración para bases EXISTENTES: agrega el perfil "vinculacion".
 *
 *   - usuarios.perfil: agrega 'vinculacion' al ENUM
 *   - crea la tabla personal_vinculacion (nombre y apellidos del personal)
 *
 * Una base creada con el schema.sql actual ya lo trae; no hace falta correr esto.
 *
 * Uso (desde server/):
 *   node scripts/migrar_perfil_vinculacion.js
 *   (usa la base de server/.env; para otra: $env:DB_NAME='dualcheck_qa'; node scripts/...)
 *
 * No borra ni modifica datos. Es seguro correrlo más de una vez.
 */
const path = require('path')
const mysql = require('mysql2/promise')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  console.log(`Base: ${process.env.DB_NAME}`)

  try {
    const [col] = await conn.query(
      "SELECT COLUMN_TYPE AS tipo FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'usuarios' AND column_name = 'perfil'"
    )
    if (col.length === 0) throw new Error('No existe la tabla usuarios; crea la base con schema.sql.')

    if (col[0].tipo.includes("'vinculacion'")) {
      console.log('✓ usuarios.perfil ya incluye vinculacion')
    } else {
      await conn.query(`
        ALTER TABLE usuarios MODIFY perfil
          ENUM('administrador','docente','estudiante','vinculacion')
          COLLATE utf8mb4_unicode_ci NOT NULL
      `)
      console.log('✓ usuarios.perfil: se agregó vinculacion')
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS personal_vinculacion (
        id int NOT NULL AUTO_INCREMENT,
        id_usuario int NOT NULL,
        nombre varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
        apellido_p varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
        apellido_m varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY id_usuario (id_usuario),
        CONSTRAINT personal_vinculacion_ibfk_1 FOREIGN KEY (id_usuario) REFERENCES usuarios (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `)
    console.log('✓ tabla personal_vinculacion lista')
    console.log('\nMigración terminada. Reinicia el servidor (pm2 restart all) si estaba corriendo.')
  } finally {
    await conn.end()
  }
}

main().catch(err => {
  console.error('✗ La migración falló:', err.message)
  process.exit(1)
})
