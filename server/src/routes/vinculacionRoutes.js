const express = require('express')
const router = express.Router()
const { verificarToken, soloAdmin } = require('../middleware/auth')
const {
  getPersonalVinculacion, crearPersonalVinculacion, bajaVinculacion, reactivarVinculacion
} = require('../controllers/vinculacionController')
const { crearHandlerRestablecer } = require('../utils/password')

// Gestión de las cuentas de Vinculación: solo el administrador
router.get('/', verificarToken, soloAdmin, getPersonalVinculacion)
router.post('/', verificarToken, soloAdmin, crearPersonalVinculacion)
router.patch('/:id/baja', verificarToken, soloAdmin, bajaVinculacion)
router.patch('/:id/reactivar', verificarToken, soloAdmin, reactivarVinculacion)
router.patch('/:id/restablecer-password', verificarToken, soloAdmin, crearHandlerRestablecer('personal_vinculacion', 'personal de vinculación'))

module.exports = router
