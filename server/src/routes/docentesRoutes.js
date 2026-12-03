const express = require('express')
const router = express.Router()
const { verificarToken, soloAdmin } = require('../middleware/auth')
const { getDocentes, crearDocente, bajaDocente } = require('../controllers/docentesController')
const { crearHandlerRestablecer } = require('../utils/password')

router.get('/', verificarToken, soloAdmin, getDocentes)
router.post('/', verificarToken, soloAdmin, crearDocente)
router.patch('/:id/baja', verificarToken, soloAdmin, bajaDocente)
router.patch('/:id/restablecer-password', verificarToken, soloAdmin, crearHandlerRestablecer('docentes', 'docente'))

module.exports = router