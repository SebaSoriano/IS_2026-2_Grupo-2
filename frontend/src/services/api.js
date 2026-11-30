export const API_BASE_URL = '/api'

// Si el backend responde 401 es porque no hay sesión o el token venció.
// En ese caso se manda a la persona al login, en vez de mostrar un error en la sección.
// (window.location.assign recarga la página, así que lo que venía después no alcanza a mostrarse)
function revisarSesion(response) {
  if (response.status === 401) {
    window.location.assign('/login')
  }
}

// credentials: 'include' hace que el navegador mande la cookie con el token en cada petición.
// Con el proxy de Vite el frontend y el backend parecen el mismo sitio y la cookie se mandaría igual,
// pero así queda explícito y sigue funcionando si se despliegan en dominios distintos.
async function getJson(path) {
  const response = await fetch(`${API_BASE_URL}${path}`, { credentials: 'include' })
  revisarSesion(response)
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error ?? `Error HTTP ${response.status}`)
  }

  return data
}

export function getApiHealth() {
  return getJson('/health')
}

export async function getInsumos() {
  const insumos = await getJson('/insumos')

  if (!Array.isArray(insumos)) {
    throw new Error('La respuesta de la API de inventario no es válida.')
  }

  return insumos
}

async function postJson(path, body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  })
  revisarSesion(response)
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const data = await response.json()

  if (!response.ok) {
    const error = new Error(data.error ?? `Error HTTP ${response.status}`)
    error.details = data.details ?? []
    throw error
  }

  return data
}
// Para PUT y DELETE. Igual que postJson, pero el método se elige
// y el body es opcional (DELETE no lleva body).
async function sendJson(method, path, body) {
  const options = { method, credentials: 'include' }

  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, options)
  revisarSesion(response)

  // 204 significa "todo bien, pero no hay nada que devolver" (lo que responde el DELETE)
  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const data = await response.json()

  if (!response.ok) {
    const error = new Error(data.error ?? `Error HTTP ${response.status}`)
    error.details = data.details ?? []
    throw error
  }

  return data
}

// filtros (opcional): { nombre, especie, via_ingreso, estado, edad_min, edad_max }
// Los campos vacíos no se envían. Ej: { especie: 'perro', edad_max: '3' } → /animales?especie=perro&edad_max=3
export async function getAnimales(filtros = {}) {
  const parametros = new URLSearchParams()

  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== '' && valor !== null && valor !== undefined) {
      parametros.append(clave, valor)
    }
  }

  const query = parametros.toString()
  const animales = await getJson(query ? `/animales?${query}` : '/animales')

  if (!Array.isArray(animales)) {
    throw new Error('La respuesta de la API de animales no es válida.')
  }

  return animales
}

export async function getAnimalesPublicos() {
  const response = await fetch(`${API_BASE_URL}/animalesPublicos/animales`, {
    credentials: 'omit',
  })
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const animales = await response.json()

  if (!response.ok) {
    throw new Error(animales.error ?? `Error HTTP ${response.status}`)
  }

  if (!Array.isArray(animales)) {
    throw new Error('La respuesta de la API pública de animales no es válida.')
  }

  return animales
}

export function actualizarAnimal(id, animal) {
  return sendJson('PUT', `/animales/${id}`, animal)
}

export function crearAnimal(animal) {
  return postJson('/animales', animal)
}

export function crearInsumo(insumo) {
  return postJson('/insumos', insumo)
}

export function actualizarInsumo(id, insumo) {
  return sendJson('PUT', `/insumos/${id}`, insumo)
}

export function eliminarInsumo(id) {
  return sendJson('DELETE', `/insumos/${id}`)
}

// horario de una semana (lunes "AAAA-MM-DD"): los 7 dias (1 = Lunes ... 7 = Domingo) con su fecha y sus turnos
export async function getHorarios(semana) {
  const horarios = await getJson(`/horarios?semana=${semana}`)

  if (!Array.isArray(horarios)) {
    throw new Error('La respuesta de la API de horario no es válida.')
  }

  return horarios
}

// todos los usuarios ordenados por nombre, para elegir a quien se le asigna un turno
// solo trae rut, nombre y correo (no los datos personales de /usuarios)
export async function getUsuariosHorario() {
  const usuarios = await getJson('/horarios/usuarios')

  if (!Array.isArray(usuarios)) {
    throw new Error('La respuesta de la API de usuarios no es válida.')
  }

  return usuarios
}

export function crearTurno(turno) {
  return postJson('/turnos', turno)
}

export function actualizarTurno(id, turno) {
  return sendJson('PUT', `/turnos/${id}`, turno)
}

export function eliminarTurno(id) {
  return sendJson('DELETE', `/turnos/${id}`)
}

// asistencia de un mes ("AAAA-MM"): todos los usuarios con sus turnos de ese mes
// cada turno trae hora_llegada y estado ('a-tiempo', 'tarde', 'ausente' o 'pendiente')
export async function getAsistencias(mes) {
  const usuarios = await getJson(`/asistencias?mes=${mes}`)

  if (!Array.isArray(usuarios)) {
    throw new Error('La respuesta de la API de asistencia no es válida.')
  }

  return usuarios
}

// el Admin corrige la asistencia a mano: true la deja como llegada a la hora, false borra la llegada
export function marcarAsistenciaTurno(id, llego) {
  return sendJson('PATCH', `/turnos/${id}/asistencia`, { llego })
}

// turno en que la persona de la sesion puede apretar "Llegué" ahora, o null si no tiene ninguno
export async function getTurnoParaLlegada() {
  const { turno } = await getJson('/turnos/llegada')
  return turno
}

// registra la llegada de la persona de la sesion a su turno actual (la hora la pone el servidor)
export function registrarLlegada() {
  return postJson('/turnos/llegada', {})
}

// filtros: { estado, tipo_donacion, origen }; los vacíos no se mandan
export async function getDonaciones(filtros = {}) {
  const params = new URLSearchParams()
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor) params.set(clave, valor)
  }
  const query = params.toString()
  const donaciones = await getJson(`/donaciones${query ? `?${query}` : ''}`)

  if (!Array.isArray(donaciones)) {
    throw new Error('La respuesta de la API de donaciones no es válida.')
  }

  return donaciones
}

// las de abajo se usarán en los pasos 2 y 3, las dejo listas
export function crearDonacionPresencial(donacion) {
  return postJson('/donaciones', donacion)
}

export function crearDonacionWeb(donacion) {
  return postJson('/donaciones/web', donacion)
}

export function actualizarDonacion(id, cambios) {
  return sendJson('PATCH', `/donaciones/${id}`, cambios)
}

export function agendarDonacion(id, fecha_agendada) {
  return sendJson('PATCH', `/donaciones/${id}/agendar`, { fecha_agendada })
}

// datos: { rut_usuario, insumos? }
export function confirmarDonacion(id, datos) {
  return sendJson('PATCH', `/donaciones/${id}/confirmar`, datos)
}
export function rechazarDonacion(id) {
  return sendJson('PATCH', `/donaciones/${id}/rechazar`)
}

export function eliminarDonacion(id) {
  return sendJson('DELETE', `/donaciones/${id}`)
}
// Formulario con archivo: el navegador arma solo el Content-Type (incluye un "boundary"), por eso NO se escribe ese header
async function postFormData(path, formData, method = 'POST') {
  const response = await fetch(`${API_BASE_URL}${path}`, { method, credentials: 'include', body: formData })
  revisarSesion(response) // ← nueva
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const data = await response.json()

  if (!response.ok) {
    const error = new Error(data.error ?? `Error HTTP ${response.status}`)
    error.details = data.details ?? []
    throw error
  }

  return data
}

export async function getCuentasPublicas() {
  const cuentas = await getJson('/cuentas-transferencia/publicas')

  if (!Array.isArray(cuentas)) {
    throw new Error('La respuesta de la API de cuentas no es válida.')
  }

  return cuentas
}

// ---------- Cuentas de transferencia (gestión interna, solo Admin) ----------
export async function getCuentas() {
  const cuentas = await getJson('/cuentas-transferencia')

  if (!Array.isArray(cuentas)) {
    throw new Error('La respuesta de la API de cuentas no es válida.')
  }

  return cuentas
}

// cuenta: { banco, tipo_cuenta, numero_cuenta, titular_nombre, titular_rut, correo?, rut_usuario }
export function crearCuenta(cuenta) {
  return postJson('/cuentas-transferencia', cuenta)
}

// cambios: solo los campos que cambiaron (correo: null para borrarlo)
export function actualizarCuenta(id, cambios) {
  return sendJson('PATCH', `/cuentas-transferencia/${id}`, cambios)
}

// responde { resultado: 'eliminada' | 'desactivada' }
export function eliminarCuenta(id) {
  return sendJson('DELETE', `/cuentas-transferencia/${id}`)
}

// formData lleva los campos de texto y el archivo en el campo "comprobante"
export function crearDonacionWebConComprobante(formData) {
  return postFormData('/donaciones/web', formData)
}
// formData lleva los campos de texto y el archivo en el campo "comprobante"
export function crearDonacionPresencialConComprobante(formData) {
  return postFormData('/donaciones', formData)
}
// Confirmar una monetaria web: formData lleva la captura en el campo "comprobante"
export function confirmarDonacionConComprobante(id, formData) {
  return postFormData(`/donaciones/${id}/confirmar`, formData, 'PATCH')
}

// ---------- Historial medico ----------
export function getHistoriales(filtros = {}) {
  const parametros = new URLSearchParams()

  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== '' && valor !== null && valor !== undefined) {
      parametros.append(clave, valor)
    }
  }

  const query = parametros.toString()
  return getJson(query ? `/historial?${query}` : '/historial')
}

export function crearHistorial(registro) {
  return postJson('/historial', registro)
}

export function actualizarHistorial(id, registro) {
  return sendJson('PUT', `/historial/${id}`, registro)
}

export function eliminarHistorial(id) {
  return sendJson('DELETE', `/historial/${id}`)
}

// Descarga un archivo (por ejemplo un PDF) que genera el backend.
// No sirve getJson porque la respuesta no es JSON: se lee como "blob" (datos binarios),
// se crea una dirección temporal para ese blob (URL.createObjectURL) y se "hace click"
// en un enlace invisible con el atributo download, que es lo que inicia la descarga.
// El nombre del archivo se toma del header Content-Disposition que manda el backend.
async function descargarArchivo(path, nombrePorDefecto) {
  const response = await fetch(`${API_BASE_URL}${path}`, { credentials: 'include' })
  revisarSesion(response)

  if (!response.ok) {
    // si el backend respondió con un error, viene en JSON como siempre
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error ?? `Error HTTP ${response.status}`)
  }

  const disposicion = response.headers.get('content-disposition') ?? ''
  const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? nombrePorDefecto
  const url = URL.createObjectURL(await response.blob())
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.append(enlace)
  enlace.click()
  enlace.remove()
  // se libera la dirección temporal para no dejar el archivo ocupando memoria
  URL.revokeObjectURL(url)
}

// PDF de la tabla del historial médico con los filtros aplicados (no las tarjetas).
// Arma la parte "?animal=...&desde=..." igual que getHistoriales, sin los filtros vacíos.
export function descargarHistorialPdf(filtros = {}) {
  const parametros = new URLSearchParams()

  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== '' && valor !== null && valor !== undefined) {
      parametros.append(clave, valor)
    }
  }

  const query = parametros.toString()
  return descargarArchivo(query ? `/historial/pdf?${query}` : '/historial/pdf', 'historial-medico.pdf')
}

export function descargarInsumosPdf(filtros = {}) {
  const parametros = new URLSearchParams()

  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== '' && valor !== null && valor !== undefined) {
      parametros.append(clave, valor)
    }
  }

  const query = parametros.toString()
  return descargarArchivo(query ? `/insumos/pdf?${query}` : '/insumos/pdf', 'inventario-insumos.pdf')
}

export async function getUsuarios() {
  const usuarios = await getJson('/usuarios')

  if (!Array.isArray(usuarios)) {
    throw new Error('La respuesta de la API de voluntarios no es válida.')
  }

  return usuarios
}

// Crear usa la ruta de registro que ya existe.
// Esa ruta responde { status, data: { user } }, por eso se devuelve respuesta.data.user
export async function crearUsuario(usuario) {
  const respuesta = await postJson('/auth/register', usuario)
  return respuesta.data.user
}

export function actualizarUsuario(rut, datos) {
  return sendJson('PUT', `/usuarios/${rut}`, datos)
}

export function eliminarUsuario(rut) {
  return sendJson('DELETE', `/usuarios/${rut}`)}


// Historial de adopciones, de la más reciente a la más antigua
export async function getAdopciones() {
  const adopciones = await getJson('/adopciones')

  if (!Array.isArray(adopciones)) {
    throw new Error('La respuesta de la API de adopciones no es válida.')
  }

  return adopciones
}

// ----- Solicitudes de adopción -----

// Pública: datos de un animal disponible, para mostrarlo en el formulario de la página pública
export function getAnimalParaAdoptar(idAnimal) {
  return getJson(`/adopciones/animales/${idAnimal}`)
}

// Pública: envía los datos del adoptante, el animal que le interesa y el PDF del certificado.
// formData es un FormData (texto + archivo); por eso usa postFormData y no postJson
export function enviarSolicitudAdopcion(formData) {
  return postFormData('/adopciones/solicitudes', formData)
}

// Intranet (solo Admin): dirección para abrir el PDF del certificado en una pestaña nueva
export function urlCertificado(idAdoptante) {
  return `${API_BASE_URL}/adopciones/adoptantes/${idAdoptante}/certificado`
}

// Intranet: solicitudes abiertas (pendientes y en proceso)
export async function getSolicitudesAdopcion() {
  const solicitudes = await getJson('/adopciones/solicitudes')

  if (!Array.isArray(solicitudes)) {
    throw new Error('La respuesta de la API de solicitudes no es válida.')
  }

  return solicitudes
}

// Intranet: añade a mano un adoptante; si trae id_animal, también crea la solicitud "en proceso"
export function registrarSolicitudManual(datos) {
  return postJson('/adopciones/solicitudes/manual', datos)
}

// Intranet: adoptantes registrados en la base de datos
export async function getAdoptantes() {
  const adoptantes = await getJson('/adopciones/adoptantes')

  if (!Array.isArray(adoptantes)) {
    throw new Error('La respuesta de la API de adoptantes no es válida.')
  }

  return adoptantes
}

// Intranet (solo Admin): modifica los datos de un adoptante. Devuelve el adoptante actualizado
export function actualizarAdoptante(idAdoptante, datos) {
  return sendJson('PUT', `/adopciones/adoptantes/${idAdoptante}`, datos)
}

// Intranet: inicia una adopción con un adoptante existente. datos: { id_adoptante, id_animal }
export function registrarSolicitudExistente(datos) {
  return postJson('/adopciones/solicitudes/existente', datos)
}

// Intranet: agenda (o cambia) la hora de visita. fecha_visita: "2026-11-20T15:30"
export function agendarVisita(idSolicitud, fecha_visita) {
  return sendJson('PATCH', `/adopciones/solicitudes/${idSolicitud}/visita`, { fecha_visita })
}

// Intranet: rechaza una solicitud
export function rechazarSolicitud(idSolicitud) {
  return sendJson('PATCH', `/adopciones/solicitudes/${idSolicitud}/rechazar`)
}

// Intranet: marca la adopción como hecha (crea la adopción con la fecha de hoy)
export function marcarAdoptado(idSolicitud) {
  return sendJson('PATCH', `/adopciones/solicitudes/${idSolicitud}/adoptar`)
}

// Sube una o varias fotos de un animal. Se envía como formulario (multipart/form-data), no como JSON.
// archivos: arreglo de File (los que entrega un <input type="file" multiple>)
export async function subirFotosAnimal(idAnimal, archivos) {
  const formulario = new FormData()
  for (const archivo of archivos) {
    formulario.append('fotos', archivo) // el mismo nombre de campo que espera multer: .array('fotos')
  }

  // No se pone 'Content-Type': el navegador lo arma solo con el separador que necesita
  const response = await fetch(`${API_BASE_URL}/animales/${idAnimal}/fotos`, {
    method: 'POST',
    credentials: 'include',
    body: formulario,
  })
  revisarSesion(response)
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const data = await response.json()

  if (!response.ok) {
    const error = new Error(data.error ?? `Error HTTP ${response.status}`)
    error.details = data.details ?? []
    throw error
  }

  return data
}

// rankings de quienes más han donado (solo donaciones confirmadas)
export async function getEstadisticasDonaciones() {
  const datos = await getJson('/donaciones/estadisticas')

  if (!Array.isArray(datos?.porMonto) || !Array.isArray(datos?.porCantidad)) {
    throw new Error('La respuesta de estadísticas no es válida.')
  }

  return datos
}

// Nombres de veterinarios (texto) para sugerirlos mientras se escribe en el historial médico
export async function getVeterinariosHistorial() {
  const veterinarios = await getJson('/historial/veterinarios')

  if (!Array.isArray(veterinarios)) {
    throw new Error('La respuesta de la API de veterinarios no es válida.')
  }

  return veterinarios
}

// Elimina una foto de un animal. Devuelve el animal con las fotos que le quedan
export function eliminarFotoAnimal(idAnimal, idFoto) {
  return sendJson('DELETE', `/animales/${idAnimal}/fotos/${idFoto}`)
}

// Botón "Se terminó" de Inventario: descuenta 1 envase de un insumo de tipo "estado"
// y anota la salida en los movimientos. Devuelve el insumo actualizado.
export function terminarEnvase(id) {
  return sendJson('PATCH', `/insumos/${id}/terminar`)
}

// Salidas y devoluciones del inventario, de la más reciente a la más antigua
export function getMovimientosInventario() {
  return getJson('/insumos/movimientos')
}

// Registra y consulta los lotes de insumos utilizados durante el día.
export function crearConsumoDiario(insumos) {
  return postJson('/insumos/consumos-diarios', { insumos })
}

export async function getConsumosDiarios() {
  const consumos = await getJson('/insumos/consumos-diarios')

  if (!Array.isArray(consumos)) {
    throw new Error('La respuesta de consumos diarios no es válida.')
  }

  return consumos
}

// ---------- Procedimientos médicos (catálogo) ----------
// Lista de procedimientos comunes (vacunas, controles, cirugías...) que el formulario
// del historial médico sugiere mientras se escribe el tipo de tratamiento.
export async function getProcedimientos() {
  const procedimientos = await getJson('/procedimientos')

  if (!Array.isArray(procedimientos)) {
    throw new Error('La respuesta de la API de procedimientos no es válida.')
  }

  return procedimientos
}

// Agrega un procedimiento al catálogo. Devuelve el procedimiento creado, con su id
export function crearProcedimiento(nombre) {
  return postJson('/procedimientos', { nombre })
}

// Borra un procedimiento del catálogo (solo Admin y Veterinaria).
// Los registros médicos que ya lo usaban no cambian, porque guardan el nombre como texto.
export function eliminarProcedimiento(id) {
  return sendJson('DELETE', `/procedimientos/${id}`)
}

// ---------- Marcas del inventario ----------
export async function getMarcas() {
  const marcas = await getJson('/marcas')

  if (!Array.isArray(marcas)) {
    throw new Error('La respuesta de la API de marcas no es válida.')
  }

  return marcas
}

export function crearMarca(nombre) {
  return postJson('/marcas', { nombre })
}

// Resumen de salud de un animal para el "Ver detalles" de la página pública
export async function getSaludAnimalPublico(id) {
  const response = await fetch(`${API_BASE_URL}/animalesPublicos/animales/${id}/salud`, {
    credentials: 'omit',
  })
  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    throw new Error('La API devolvió una respuesta que no es JSON.')
  }

  const salud = await response.json()

  if (!response.ok) {
    throw new Error(salud.error ?? `Error HTTP ${response.status}`)
  }

  return salud
}

// ---------- Postulaciones (voluntarios y veterinarios) ----------

// Pública: envía la postulación. formData lleva los datos y, si hay, el PDF en el campo "cv"
export function enviarPostulacion(formData) {
  return postFormData('/postulaciones', formData)
}

// Intranet (solo Admin): todas las postulaciones, de la más nueva a la más antigua
export async function getPostulaciones() {
  const postulaciones = await getJson('/postulaciones')

  if (!Array.isArray(postulaciones)) {
    throw new Error('La respuesta de la API de postulaciones no es válida.')
  }

  return postulaciones
}

// Intranet (solo Admin): dirección para abrir el CV en una pestaña nueva
export function urlCv(idPostulacion) {
  return `${API_BASE_URL}/postulaciones/${idPostulacion}/cv`
}

// fecha_entrevista: "2026-12-01T15:30". Responde la postulación + correo_enviado (true/false)
export function agendarEntrevista(idPostulacion, fecha_entrevista) {
  return sendJson('PATCH', `/postulaciones/${idPostulacion}/entrevista`, { fecha_entrevista })
}

// Acepta la postulación: el backend crea la cuenta de la intranet
export function aceptarPostulacion(idPostulacion) {
  return sendJson('PATCH', `/postulaciones/${idPostulacion}/aceptar`)
}

export function rechazarPostulacion(idPostulacion) {
  return sendJson('PATCH', `/postulaciones/${idPostulacion}/rechazar`)
}