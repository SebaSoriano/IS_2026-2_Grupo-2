import { useCallback, useEffect, useState } from 'react'
import { getMarcas } from '../../services/api.js'

export function useMarcas() {
  const [marcas, setMarcas] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [error, setError] = useState('')

  const recargar = useCallback(
    () =>
      getMarcas()
        .then((lista) => {
          setMarcas(lista)
          setEstado('listo')
          setError('')
        })
        .catch((errorCarga) => {
          setError(errorCarga.message)
          setEstado('error')
        }),
    [],
  )

  useEffect(() => {
    recargar()
  }, [recargar])

  return { marcas, estado, error, recargar }
}
