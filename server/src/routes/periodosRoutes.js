const express = require('express')
const router = express.Router()
const { verificarToken, soloAdmin, adminOVinculacion } = require('../middleware/auth')
const {
  getPeriodos,
  getPeriodoActivo,
  crearPeriodo,
  cambiarEstatusPeriodo,
  cerrarPeriodo
} = require('../controllers/periodosController')

// Vinculación solo consulta la lista (selector de periodo en Estudiantes)
router.get('/', verificarToken, adminOVinculacion, getPeriodos)
router.get('/activo', verificarToken, getPeriodoActivo)
router.post('/', verificarToken, soloAdmin, crearPeriodo)
router.patch('/:id/estatus', verificarToken, soloAdmin, cambiarEstatusPeriodo)
router.patch('/:id/cerrar', verificarToken, soloAdmin, cerrarPeriodo)

module.exports = router