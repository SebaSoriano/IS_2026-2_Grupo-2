// Cantidad de caracteres que se muestran antes de cortar el texto con "Ver más"
const LARGO_VISIBLE = 50

// Muestra un texto largo cortado en LARGO_VISIBLE caracteres, con un botón para verlo completo.
// Este componente NO guarda si está abierto o cerrado: lo recibe de HistorialTabla
// (expandido y onAlternar). Así, el "Ver más" de Insumos y el de Observaciones de una misma
// fila comparten el mismo estado, y apretar cualquiera de los dos abre y cierra ambos.
export default function TextoExpandible({ texto, expandido, onAlternar }) {
  if (texto.length <= LARGO_VISIBLE) return texto

  // trimEnd quita el espacio que podría quedar justo antes de los puntos suspensivos
  const textoVisible = expandido ? texto : `${texto.slice(0, LARGO_VISIBLE).trimEnd()}…`

  return (
    <>
      {textoVisible}{' '}
      <button
        className="historial-texto-expandible__boton"
        type="button"
        // aria-expanded le dice al lector de pantalla si el texto está abierto o cerrado
        aria-expanded={expandido}
        onClick={(event) => {
          // stopPropagation: el click en "Ver más" no debe llegar a la fila (tr),
          // porque la fila se seleccionaría o deseleccionaría al mismo tiempo
          event.stopPropagation()
          onAlternar()
        }}
      >
        {expandido ? 'Ver menos' : 'Ver más'}
      </button>
    </>
  )
}