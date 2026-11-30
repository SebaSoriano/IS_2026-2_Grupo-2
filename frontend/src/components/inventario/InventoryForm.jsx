import { useEffect, useRef, useState } from 'react'
import { actualizarInsumo, crearInsumo, crearMarca } from '../../services/api.js'
import Autocompletar from '../Autocompletar.jsx'
import { useMarcas } from './useMarcas.js'
import './InventoryForm.css'

const TIPOS_INSUMO = [
  'Alimentación',
  'Higiene y aseo',
  'Salud',
  'Limpieza',
  'Accesorios y juguetes',
  'Otros',
]

const ESTADOS_INSUMO = [
  'Nuevo',
  'Recién usado',
  'A medio usar',
  'Usado',
  'Vencido',
]

const normalizarNombre = (texto) =>
  texto.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const contieneLetra = (texto) => /\p{L}/u.test(texto)

function claveProducto(insumo) {
  return JSON.stringify([
    normalizarNombre(insumo.tipo_insumo ?? ''),
    normalizarNombre(insumo.marca ?? ''),
    insumo.unidad_medida ?? 'unidad',
    insumo.tipo_control ?? 'contable',
    normalizarNombre(insumo.descripcion ?? ''),
  ])
}

function claveLote(insumo) {
  const fechaVencimiento = insumo.fecha_vencimiento
    ? new Date(insumo.fecha_vencimiento).toISOString().slice(0, 10)
    : ''
  return JSON.stringify([claveProducto(insumo), fechaVencimiento])
}

const EMPTY_FORM = {
  tipo_insumo: '',
  unidad_medida: '',
  marca: '',
  // por defecto el stock se controla por cantidad, como todos los insumos antes de este cambio
  tipo_control: 'contable',
  fecha_ingreso: '',
  fecha_vencimiento: '',
  descripcion: '',
  cantidad: '',
}

function getTodayDateString() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Santiago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date()).map(({ type, value }) => [type, value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

function getTomorrowDateString() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const day = String(tomorrow.getDate()).padStart(2, '0')
  return `${tomorrow.getFullYear()}-${month}-${day}`
}

function formFromInsumo(insumo) {
  const dateForInput = (value) =>
    value ? new Date(value).toISOString().slice(0, 10) : ''

  return {
    tipo_insumo: insumo.tipo_insumo ?? '',
    unidad_medida: insumo.unidad_medida ?? 'unidad',
    marca: insumo.marca ?? '',
    tipo_control: insumo.tipo_control ?? 'contable',
    fecha_ingreso: dateForInput(insumo.fecha_ingreso),
    fecha_vencimiento: dateForInput(insumo.fecha_vencimiento),
    descripcion: insumo.descripcion ?? '',
    cantidad: String(insumo.cantidad ?? ''),
  }
}

export default function InventoryForm({
  isOpen,
  insumo = null,
  onClose,
  insumos = [],
  onCreated,
  onUpdated,
}) {
  const isEditing = insumo != null
  const originalExpirationDate = isEditing
    ? formFromInsumo(insumo).fecha_vencimiento
    : ''
  const [form, setForm] = useState(() =>
    isEditing ? formFromInsumo(insumo) : EMPTY_FORM,
  )
  const todayDateString = getTodayDateString()
  const tomorrowDateString = getTomorrowDateString()
  const unchangedNonFutureExpiration =
    isEditing &&
    form.fecha_vencimiento === originalExpirationDate &&
    originalExpirationDate <= todayDateString
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loteSeleccionado, setLoteSeleccionado] = useState('')
  const {
    marcas,
    estado: estadoMarcas,
    error: errorMarcas,
    recargar: recargarMarcas,
  } = useMarcas()
  const [agregandoMarca, setAgregandoMarca] = useState(false)
  const dialogRef = useRef(null)
  const opcionesMarcas = marcas.map((marca) => ({
    valor: marca.id_marca,
    texto: marca.nombre,
  }))
  const productosExistentes = [
    ...new Map(
      insumos
        .filter((item) => item.descripcion?.trim())
        .map((item) => [claveProducto(item), item]),
    ).values(),
  ]
  const opcionesDescripciones = productosExistentes.map((item) => ({
    valor: item.id,
    texto: `${item.descripcion}${item.marca ? ` — ${item.marca}` : ''} (${item.tipo_insumo})`,
  }))
  const lotesCoincidentes = !isEditing && form.descripcion.trim() && Number(form.cantidad) > 0
    ? insumos.filter((item) => (
      item.id_donacion == null
      && item.tipo_control === 'contable'
      && claveLote(item) === claveLote({
        ...form,
        fecha_vencimiento: form.fecha_vencimiento || null,
        tipo_control: 'contable',
      })
    ))
    : []
  const loteSeleccionadoExiste = lotesCoincidentes.some(
    (lote) => String(lote.id) === loteSeleccionado,
  )
  const textoMarca = normalizarNombre(form.marca)
  const haySugerencias =
    textoMarca !== '' &&
    marcas.some((marca) => normalizarNombre(marca.nombre).includes(textoMarca))
  const puedeAgregarMarca =
    form.marca.trim() !== '' &&
    estadoMarcas === 'listo' &&
    !haySugerencias &&
    !agregandoMarca

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  const updateFormField = (event) => {
    const { name, value } = event.target
    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
      ...(name === 'tipo_insumo'
        ? { unidad_medida: value === 'Alimentación' && currentForm.tipo_control === 'contable' ? '' : 'unidad' }
        : {}),
      // un insumo por estado de envase se cuenta en envases, así que la unidad pasa a "unidad"
      ...(name === 'tipo_control' && value === 'estado' ? { unidad_medida: 'unidad' } : {}),
    }))
    setFormErrors((currentErrors) => ({
      ...currentErrors,
      [name]: '',
      ...(name === 'tipo_insumo' ? { unidad_medida: '' } : {}),
    }))
  }

  const updateTextField = (name, value) => {
    setForm((currentForm) => ({ ...currentForm, [name]: value }))
    setFormErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
  }

  const agregarMarca = async () => {
    const nombre = form.marca.trim()
    if (!contieneLetra(nombre)) {
      setFormErrors((currentErrors) => ({
        ...currentErrors,
        marca: 'Debe contener al menos una letra',
      }))
      return
    }

    const confirmado = window.confirm(`Se agregará la marca: ${nombre}`)
    if (!confirmado) return

    setFormError('')
    setAgregandoMarca(true)
    try {
      const creada = await crearMarca(nombre)
      await recargarMarcas()
      setForm((currentForm) => ({ ...currentForm, marca: creada.nombre }))
    } catch (error) {
      setFormError(error.details ? error.message : 'No se pudo conectar con el servidor')
    } finally {
      setAgregandoMarca(false)
    }
  }

  const closeForm = () => {
    if (isSubmitting) return
    onClose()
  }

  const submitInsumo = async (event) => {
    event.preventDefault()
    setFormErrors({})
    setFormError('')

    const errorsByField = {}
    if (form.marca.trim() && !contieneLetra(form.marca)) {
      errorsByField.marca = 'Debe contener al menos una letra'
    }
    if (form.descripcion.trim() && !contieneLetra(form.descripcion)) {
      errorsByField.descripcion = 'Debe contener al menos una letra'
    }
    if (Object.keys(errorsByField).length > 0) {
      setFormErrors(errorsByField)
      setFormError('Revisa los campos marcados.')
      return
    }

    setIsSubmitting(true)

    const payload = {
      tipo_insumo: form.tipo_insumo.trim(),
      unidad_medida: form.unidad_medida,
      marca: form.marca.trim() || null,
      fecha_ingreso: form.fecha_ingreso,
      fecha_vencimiento: form.fecha_vencimiento || null,
      descripcion: form.descripcion.trim() || null,
      cantidad: Number(form.cantidad),
    }

    if (unchangedNonFutureExpiration) {
      delete payload.fecha_vencimiento
    }

    // tipo_control solo se manda al registrar: el backend no deja cambiarlo después
    if (!isEditing) {
      payload.tipo_control = form.tipo_control
    }

    try {
      if (isEditing) {
        const insumoGuardado = await actualizarInsumo(insumo.id, payload)
        onUpdated(insumoGuardado)
      } else {
        const loteExistente = lotesCoincidentes.find(
          (lote) => String(lote.id) === loteSeleccionado,
        )
        if (loteExistente) {
          const insumoActualizado = await actualizarInsumo(loteExistente.id, {
            sumar_stock: true,
            tipo_insumo: payload.tipo_insumo,
            unidad_medida: payload.unidad_medida,
            marca: payload.marca,
            fecha_vencimiento: payload.fecha_vencimiento,
            descripcion: payload.descripcion,
            cantidad: payload.cantidad,
          })
          onUpdated(insumoActualizado, {
            stockSumado: true,
            cantidad: payload.cantidad,
          })
        } else {
          const insumoGuardado = await crearInsumo(payload)
          onCreated(insumoGuardado)
        }
      }
      onClose()
    } catch (submitError) {
      const errorsByField = {}
      for (const detail of submitError.details ?? []) {
        if (detail.campo) errorsByField[detail.campo] = detail.mensaje
      }
      setFormErrors(errorsByField)
      setFormError(
        submitError.details?.length
          ? 'Revisa los campos marcados.'
          : submitError.message,
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      className="inventory-dialog"
      ref={dialogRef}
      aria-labelledby="inventory-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        closeForm()
      }}
      onClose={() => {
        if (isOpen) onClose()
      }}
    >
      <form className="inventory-form" onSubmit={submitInsumo}>
        <div className="inventory-dialog-header">
          <h2 id="inventory-dialog-title">
            {isEditing ? `Modificar insumo ${insumo.id}` : 'Registrar insumo'}
          </h2>
          <button
            className="inventory-dialog-close"
            type="button"
            aria-label="Cerrar"
            onClick={closeForm}
            disabled={isSubmitting}
          >
            ×
          </button>
        </div>

        {formError && (
          <p className="inventory-form-error" role="alert">
            {formError}
          </p>
        )}

        <label className="inventory-form-field">
          Tipo de insumo
          <select
            name="tipo_insumo"
            value={form.tipo_insumo}
            onChange={updateFormField}
            required
            aria-invalid={Boolean(formErrors.tipo_insumo)}
          >
            <option value="" disabled>Selecciona un tipo</option>
            {TIPOS_INSUMO.map((tipo) => (
              <option key={tipo} value={tipo}>{tipo}</option>
            ))}
          </select>
          {formErrors.tipo_insumo && (
            <span className="inventory-form-error">
              {formErrors.tipo_insumo}
            </span>
          )}
        </label>

        {/* Cómo se controla el stock. Solo se elige al registrar el insumo; al modificar se muestra como texto */}
        {isEditing ? (
          <span className="inventory-form-field">
            Control de stock: {form.tipo_control === 'estado' ? 'por estado de envase' : 'por cantidad'}
          </span>
        ) : (
          <label className="inventory-form-field">
            Control de stock
            <select
              name="tipo_control"
              value={form.tipo_control}
              onChange={updateFormField}
              aria-describedby="inventory-control-help"
            >
              <option value="contable">Por cantidad (cada procedimiento descuenta lo que usa)</option>
              <option value="estado">Por estado de envase (frascos, bidones, botellas)</option>
            </select>
            <span id="inventory-control-help">
              {form.tipo_control === 'estado'
                ? 'La cantidad es el número de envases. Se descuenta uno al marcar "Se terminó".'
                : 'Ej: gasas o jeringas, donde se sabe cuántas se usaron.'}
            </span>
          </label>
        )}

        {form.tipo_insumo === 'Alimentación' && form.tipo_control === 'contable' ? (
          <label className="inventory-form-field">
            Unidad de medida
            <select
              name="unidad_medida"
              value={form.unidad_medida}
              onChange={updateFormField}
              required
              aria-invalid={Boolean(formErrors.unidad_medida)}
            >
              <option value="" disabled>Selecciona una unidad</option>
              <option value="kg">Kilogramos (kg)</option>
              <option value="g">Gramos (g)</option>
              <option value="unidad">Unidades (sacos, latas, etc.)</option>
            </select>
            {formErrors.unidad_medida && (
              <span className="inventory-form-error">{formErrors.unidad_medida}</span>
            )}
          </label>
        ) : (
          <span className="inventory-form-field">Unidad: Unidades</span>
        )}

        <label className="inventory-form-field">
          Marca (opcional)
          <Autocompletar
            name="marca"
            opciones={opcionesMarcas}
            texto={form.marca}
            onCambiarTexto={(texto) => updateTextField('marca', texto)}
            onElegir={(opcion) => updateTextField('marca', opcion.texto)}
            placeholder="Escribe o busca una marca"
            maxLength={100}
            error={formErrors.marca}
            extra={
              <button
                className="inventory-form-add-brand"
                type="button"
                onClick={agregarMarca}
                disabled={!puedeAgregarMarca}
                title={
                  haySugerencias
                    ? 'Elige una marca de las sugerencias'
                    : 'Escribe una marca nueva para agregarla a la lista'
                }
              >
                {agregandoMarca ? 'Agregando...' : 'Agregar marca'}
              </button>
            }
          />
          {estadoMarcas === 'error' && (
            <span className="inventory-form-error">
              No se pudieron cargar las marcas: {errorMarcas}
            </span>
          )}
        </label>

        <label className="inventory-form-field">
          {form.tipo_control === 'estado'
            ? 'Cantidad de envases'
            : form.tipo_insumo === 'Alimentación'
            ? `Cantidad (${form.unidad_medida === 'unidad' ? 'unidades' : form.unidad_medida || 'kg, g o unidades'})`
            : 'Cantidad'}
          <input
            name="cantidad"
            type="number"
            min="0"
            max={form.unidad_medida === 'g' ? '99999' : '1000'}
            step="1"
            value={form.cantidad}
            onChange={updateFormField}
            required
            aria-invalid={Boolean(formErrors.cantidad)}
          />
          {formErrors.cantidad && (
            <span className="inventory-form-error">{formErrors.cantidad}</span>
          )}
        </label>

        <label className="inventory-form-field">
          Fecha de ingreso
          <input
            name="fecha_ingreso"
            type="date"
            max={todayDateString}
            value={form.fecha_ingreso}
            onChange={updateFormField}
            required
            aria-invalid={Boolean(formErrors.fecha_ingreso)}
          />
          {formErrors.fecha_ingreso && (
            <span className="inventory-form-error">
              {formErrors.fecha_ingreso}
            </span>
          )}
        </label>

        <label className="inventory-form-field">
          Fecha de vencimiento (opcional)
          <input
            name="fecha_vencimiento"
            type="date"
            min={unchangedNonFutureExpiration ? undefined : tomorrowDateString}
            value={form.fecha_vencimiento}
            onChange={updateFormField}
            aria-invalid={Boolean(formErrors.fecha_vencimiento)}
          />
          {formErrors.fecha_vencimiento && (
            <span className="inventory-form-error">
              {formErrors.fecha_vencimiento}
            </span>
          )}
        </label>

        <label className="inventory-form-field">
          Descripción (opcional)
          <Autocompletar
            name="descripcion"
            opciones={opcionesDescripciones}
            texto={form.descripcion}
            onCambiarTexto={(texto) => updateTextField('descripcion', texto)}
            onElegir={(opcion) => {
              const producto = productosExistentes.find((item) => item.id === opcion.valor)
              if (!producto) return
              setForm((currentForm) => isEditing
                ? { ...currentForm, descripcion: producto.descripcion }
                : {
                  ...currentForm,
                  tipo_insumo: producto.tipo_insumo,
                  unidad_medida: producto.unidad_medida,
                  marca: producto.marca ?? '',
                  tipo_control: producto.tipo_control,
                  descripcion: producto.descripcion,
                })
            }}
            placeholder="Escribe o busca una descripción"
            maxLength={255}
            error={formErrors.descripcion}
            label="Descripción"
          />
        </label>

        {lotesCoincidentes.length > 0 && (
          <fieldset className="inventory-lot-match">
            <legend className="inventory-lot-match__legend">Lotes coincidentes</legend>
            <p className="inventory-lot-match__intro">
              Encontré el mismo producto con este vencimiento. Elige un lote para sumar
              el stock o crea uno separado.
            </p>
            <div className="inventory-lot-match__options">
              <label className={`inventory-lot-match__option${loteSeleccionado === '' ? ' is-selected' : ''}`}>
              <input
                type="radio"
                name="lote_existente"
                value=""
                checked={loteSeleccionado === ''}
                onChange={() => setLoteSeleccionado('')}
              />
                <span className="inventory-lot-match__content">
                  <strong>Crear un lote separado</strong>
                  <small>El stock nuevo quedará en un registro distinto.</small>
                </span>
              </label>
              {lotesCoincidentes.map((lote) => (
                <label
                  className={`inventory-lot-match__option${loteSeleccionado === String(lote.id) ? ' is-selected' : ''}`}
                  key={lote.id}
                >
                  <input
                    type="radio"
                    name="lote_existente"
                    value={lote.id}
                    checked={loteSeleccionado === String(lote.id)}
                    onChange={() => setLoteSeleccionado(String(lote.id))}
                  />
                  <span className="inventory-lot-match__content">
                    <span className="inventory-lot-match__heading">
                      <strong>Lote #{lote.id}</strong>
                      <span className="inventory-lot-match__quantity">
                        {lote.cantidad} {lote.unidad_medida}
                      </span>
                    </span>
                    <small>
                      {lote.fecha_vencimiento
                        ? `Vence el ${new Date(lote.fecha_vencimiento).toISOString().slice(0, 10)}`
                        : 'Sin fecha de vencimiento'}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="inventory-form-actions">
          <button
            className="inventory-form-cancel"
            type="button"
            onClick={closeForm}
            disabled={isSubmitting}
          >
            Cancelar
          </button>
          <button
            className="inventory-form-submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? isEditing
                ? 'Guardando...'
                : loteSeleccionadoExiste
                  ? 'Sumando...'
                : 'Registrando...'
              : isEditing
                ? 'Guardar cambios'
                : loteSeleccionadoExiste
                  ? 'Sumar al lote'
                : 'Registrar insumo'}
          </button>
        </div>
      </form>
    </dialog>
  )
}