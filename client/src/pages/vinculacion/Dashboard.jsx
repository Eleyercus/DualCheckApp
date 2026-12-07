import { useState } from 'react'
import PanelLayout from '../../components/PanelLayout'
import Estudiantes from '../admin/Estudiantes'

// Panel del personal de Vinculación: inicia el proceso de estadía de los
// estudiantes (registro individual y masivo, datos, requisitos y empresa).
// Estatus, bajas y contraseñas de estudiantes quedan con el administrador.
export default function VinculacionDashboard() {
  const [seccion, setSeccion] = useState('estudiantes')

  const navItems = [
    { key: 'estudiantes', label: 'Estudiantes', icon: 'ti-users' },
  ]

  return (
    <PanelLayout subtitulo="Panel Vinculación" navItems={navItems} seccion={seccion} onSeccion={setSeccion}>
      {seccion === 'estudiantes' && <Estudiantes esAdmin={false} />}
    </PanelLayout>
  )
}
