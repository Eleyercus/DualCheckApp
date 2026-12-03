import { useState } from 'react'

// Muestra una contraseña recién generada (inicial o temporal) para que el
// administrador se la comunique al usuario. Solo se ve una vez.
export default function AvisoPassword({ titulo, password, nota, onCerrar }) {
  const [copiado, setCopiado] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(password)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch { /* sin permiso de portapapeles: el admin la copia a mano */ }
  }

  return (
    <div role="status" style={{
      background: '#fefce8', border: '1px solid #fde047',
      padding: '10px 16px', borderRadius: '6px',
      fontSize: '13px', color: '#854d0e', marginBottom: '1rem',
      display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap'
    }}>
      <div style={{ flex: 1, minWidth: '220px' }}>
        <strong>{titulo}: </strong>
        <code style={{ fontSize: '15px', fontWeight: '700', letterSpacing: '0.05em', background: '#fff', padding: '1px 8px', borderRadius: '4px' }}>
          {password}
        </code>
        {nota && <><br /><span style={{ fontSize: '11px' }}>{nota}</span></>}
      </div>
      {navigator.clipboard && (
        <button type="button" className="btn-secundario" style={{ fontSize: '12px' }} onClick={copiar}>
          {copiado ? 'Copiada' : 'Copiar'}
        </button>
      )}
      {onCerrar && (
        <button type="button" onClick={onCerrar} aria-label="Cerrar aviso"
          style={{ background: 'none', border: 'none', color: '#854d0e', cursor: 'pointer', fontSize: '16px' }}>
          ×
        </button>
      )}
    </div>
  )
}
