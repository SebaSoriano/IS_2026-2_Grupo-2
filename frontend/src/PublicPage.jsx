import { useEffect, useState } from 'react';
import './PublicPage.css';
import DonationPanels from './components/donaciones/DonationPanels.jsx';
import DonationInsumosForm from './components/donaciones/DonationFormInsumo.jsx';
import DonationMonetariaForm from './components/donaciones/DonationFormMonetaria.jsx';
import Modal from './schedule/Modal.jsx';
import perroImage from './assets/perro.png';
import gatoImage from './assets/cat.png';
import { getAnimalesPublicos } from './services/api.js';
import { SEXOS_ANIMAL } from './data/estados.js';
import AnimalCarrusel from './components/animales/AnimalCarrusel.jsx';
import { calcularEdad, textoEdad } from './utils/edad.js';
import AnimalSaludPublica from './components/animales/AnimalSaludPublica.jsx';
import EstadoSalud from './components/animales/EstadoSalud.jsx';
import { nombreCortoVacuna } from './data/saludPublica.js';

function fotoDeEjemplo(especie) {
  const especieNormalizada = especie.trim().toLowerCase();
  if (especieNormalizada.includes('perro')) return perroImage;
  if (especieNormalizada.includes('gato')) return gatoImage;
  return null;
}

function grupoDeEspecie(animal) {
  const especie = animal.especie_animal.trim().toLowerCase();
  if (especie.includes('perro')) return 'perros';
  if (especie.includes('gato')) return 'gatos';
  return 'otros';
}

function coincideEdad(animal, edadDesde, edadHasta) {
  const { anios, meses } = calcularEdad(animal.fecha_nacimiento_animal);
  const edadEnAnios = anios + meses / 12;

  return (edadDesde === '' || edadEnAnios >= Number(edadDesde))
    && (edadHasta === '' || edadEnAnios <= Number(edadHasta));
}

function TarjetaAnimal({ animal, onVerDetalles }) {
  const foto = animal.foto_animal || fotoDeEjemplo(animal.especie_animal);

  return (
    <article className="pet-card" key={animal.id_animal}>
      <div className="pet-card__photo">
        {foto ? (
          <img src={foto} alt={`Foto de ${animal.nombre_animal}`} />
        ) : (
          <span className="pet-card__photo-placeholder">Foto no disponible</span>
        )}
      </div>
      <div className="pet-card__details">
        <h3>{animal.nombre_animal}</h3>
        {/* Estado de las vacunas obligatorias de su especie (ej: Antirrábica y Óctuple en perros).
            El backend lo calcula cada vez que se carga la página, así que cambia apenas se registra una vacuna */}
        {animal.vacunas?.length > 0 && (
          <ul className="pet-card__vacunas" aria-label="Vacunas">
            {animal.vacunas.map((vacuna) => (
              <li key={vacuna.nombre}>
                <span>{nombreCortoVacuna(vacuna.nombre)}</span>
                <EstadoSalud estado={vacuna.estado} />
              </li>
            ))}
          </ul>
        )}
        <div className="pet-card__actions">
          <button
            className="pet-card__details-button"
            type="button"
            aria-haspopup="dialog"
            onClick={() => onVerDetalles(animal)}
          >
            Ver detalles
          </button>
          <a className="pet-card__adopt-button" href={`/adoptar?animal=${animal.id_animal}`}>
            Quiero adoptar
          </a>
        </div>
      </div>
    </article>
  );
}

export default function PublicPage() {
  const [vistaDonar, setVistaDonar] = useState(null);
  const [animalDetalles, setAnimalDetalles] = useState(null);
  // Animal cuyas fotos se están mirando en el carrusel (null = carrusel cerrado)
  const [animalFotos, setAnimalFotos] = useState(null);
  const [animales, setAnimales] = useState([]);
  const [filtros, setFiltros] = useState({
    especie: 'todas',
    sexo: 'todos',
    edadDesde: '',
    edadHasta: '',
  });
  const [estadoCarga, setEstadoCarga] = useState('cargando');
  const [errorCarga, setErrorCarga] = useState('');
  const cerrarDonar = () => setVistaDonar(null);
  const fotoAnimalDetalles = animalDetalles
    ? animalDetalles.foto_animal || fotoDeEjemplo(animalDetalles.especie_animal)
    : null;
  const opcionesEspecie = [
    {
      key: 'todas',
      titulo: 'Todas',
      cantidad: animales.length,
    },
    {
      key: 'perros',
      titulo: 'Perros',
      cantidad: animales.filter((animal) => grupoDeEspecie(animal) === 'perros').length,
    },
    {
      key: 'gatos',
      titulo: 'Gatos',
      cantidad: animales.filter((animal) => grupoDeEspecie(animal) === 'gatos').length,
    },
  ];
  const rangoEdadInvalido = (
    (filtros.edadDesde !== ''
      && (!Number.isInteger(Number(filtros.edadDesde)) || Number(filtros.edadDesde) < 0 || Number(filtros.edadDesde) > 20))
    || (filtros.edadHasta !== ''
      && (!Number.isInteger(Number(filtros.edadHasta)) || Number(filtros.edadHasta) < 0 || Number(filtros.edadHasta) > 20))
    || (filtros.edadDesde !== ''
      && filtros.edadHasta !== ''
      && Number(filtros.edadDesde) > Number(filtros.edadHasta))
  );
  const animalesFiltrados = animales.filter((animal) => {
    const coincideEspecie = filtros.especie === 'todas'
      || grupoDeEspecie(animal) === filtros.especie;
    const coincideSexo = filtros.sexo === 'todos' || animal.sexo_animal === filtros.sexo;

    return !rangoEdadInvalido
      && coincideEspecie
      && coincideSexo
      && coincideEdad(animal, filtros.edadDesde, filtros.edadHasta);
  });
  const gruposAnimales = [
    { key: 'gatos', titulo: 'Gatos' },
    { key: 'perros', titulo: 'Perros' },
  ]
    .map((grupo) => ({
      ...grupo,
      animales: animalesFiltrados.filter((animal) => grupoDeEspecie(animal) === grupo.key),
    }))
    .filter((grupo) => grupo.animales.length > 0);
  const filtrosActivos = filtros.especie !== 'todas'
    || filtros.sexo !== 'todos'
    || filtros.edadDesde !== ''
    || filtros.edadHasta !== '';

  function limpiarFiltros() {
    setFiltros({ especie: 'todas', sexo: 'todos', edadDesde: '', edadHasta: '' });
  }

  useEffect(() => {
    let cancelado = false;

    async function cargarAnimales() {
      try {
        const lista = await getAnimalesPublicos();
        if (cancelado) return;

        setAnimales(lista);
        setEstadoCarga('listo');
      } catch (error) {
        if (cancelado) return;

        setErrorCarga(
          error instanceof Error ? error.message : 'Ocurrió un error inesperado.',
        );
        setEstadoCarga('error');
      }
    }

    cargarAnimales();
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <div id="publicpage">
      <header className="navbar">
        <div className="mainlogo">
          <img src="/logo_straypaws.png" alt="Logo de Stray Paws" className="logo" />
          <h1 className="title">Huellas sin hogar</h1>
        </div>
        <div className="navbar-actions">
          <button type="button" className="btn-header btn-donar" onClick={() => setVistaDonar('opciones')}>
            DONAR
          </button>
          <button
            type="button"
            className="btn-header btn-volun"
            onClick={() => window.location.assign('/postular')}
          >
            SE VOLUNTARIO
          </button>
          <button
            type="button"
            className="btn-header btn-intranet"
            onClick={() => window.location.assign('/login')}
          >
            Acceder a Intranet
          </button>
        </div>
      </header>

      <main className="public-pets">
        <section className="public-pets__intro" aria-labelledby="public-pets-title">
          <img className="public-pets__mascot public-pets__mascot--dog" src={perroImage} alt="" aria-hidden="true" />
          <div className="public-pets__intro-copy">
            <span className="public-pets__eyebrow">ADOPTA CON EL CORAZÓN</span>
            <h2 id="public-pets-title">Descubre a tu nuevo compañero.</h2>
            <p>
              Ellos buscan una familia que los cuide y les brinde un hogar lleno de amor.
            </p>
          </div>
          <img className="public-pets__mascot public-pets__mascot--cat" src={gatoImage} alt="" aria-hidden="true" />
        </section>

        <section className="public-filters" aria-label="Buscar mascotas para adoptar">
          <fieldset className="public-filters__species">
            <legend>Especie</legend>
            <div className="public-filters__chips" role="group" aria-label="Filtrar por especie">
              {opcionesEspecie.map((especie) => (
                <button
                  className="public-filters__chip"
                  type="button"
                  key={especie.key}
                  aria-pressed={filtros.especie === especie.key}
                  onClick={() => setFiltros({ ...filtros, especie: especie.key })}
                >
                  {especie.titulo} <span>{especie.cantidad}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <label className="public-filters__select">
            Sexo
            <select
              value={filtros.sexo}
              onChange={(event) => setFiltros({ ...filtros, sexo: event.target.value })}
            >
              <option value="todos">Todos</option>
              <option value="hembra">Hembra</option>
              <option value="macho">Macho</option>
            </select>
          </label>

          <fieldset className="public-filters__age">
            <legend>Edad (años)</legend>
            <div className="public-filters__age-fields">
              <label>
                Desde
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="1"
                  value={filtros.edadDesde}
                  aria-invalid={rangoEdadInvalido}
                  aria-describedby={rangoEdadInvalido ? 'public-age-error' : undefined}
                  onChange={(event) => setFiltros({ ...filtros, edadDesde: event.target.value })}
                />
              </label>
              <span aria-hidden="true">–</span>
              <label>
                Hasta
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="1"
                  value={filtros.edadHasta}
                  aria-invalid={rangoEdadInvalido}
                  aria-describedby={rangoEdadInvalido ? 'public-age-error' : undefined}
                  onChange={(event) => setFiltros({ ...filtros, edadHasta: event.target.value })}
                />
              </label>
            </div>
            {rangoEdadInvalido && (
              <span className="public-filters__age-error" id="public-age-error" role="alert">
                Usa edades entre 0 y 20, con el mínimo menor o igual al máximo.
              </span>
            )}
          </fieldset>

          <div className="public-filters__summary">
            {estadoCarga === 'listo' && (
              <span className="public-filters__results" aria-live="polite">
                {rangoEdadInvalido
                  ? 'Rango inválido'
                  : `${animalesFiltrados.length} ${animalesFiltrados.length === 1 ? 'resultado' : 'resultados'}`}
              </span>
            )}
            {filtrosActivos && (
              <button className="public-filters__clear" type="button" onClick={limpiarFiltros}>
                Limpiar
              </button>
            )}
          </div>
        </section>

        <section className="pet-grid" aria-label="Mascotas disponibles para adopción">
          {estadoCarga === 'cargando' && (
            <p className="pet-grid__message" role="status">Cargando mascotas...</p>
          )}
          {estadoCarga === 'error' && (
            <p className="pet-grid__message pet-grid__message--error" role="alert">
              No se pudieron cargar las mascotas: {errorCarga}
            </p>
          )}
          {estadoCarga === 'listo' && animales.length === 0 && (
            <p className="pet-grid__message">
              Por el momento no hay mascotas disponibles para adopción.
            </p>
          )}
          {estadoCarga === 'listo'
            && animales.length > 0
            && animalesFiltrados.length === 0
            && !rangoEdadInvalido && (
            <div className="pet-grid__no-results">
              <h3>No encontramos mascotas con esos filtros</h3>
              <p>Prueba cambiar los filtros o ver todas las mascotas.</p>
              <button className="pet-card__details-button" type="button" onClick={limpiarFiltros}>
                Ver todas las mascotas
              </button>
            </div>
          )}
          {estadoCarga === 'listo' && animalesFiltrados.length > 0 && (
            <div className={`pet-groups${gruposAnimales.length === 1 ? ' pet-groups--single' : ''}`}>
              {gruposAnimales.map((grupo) => (
                <section className="pet-group" key={grupo.key} aria-labelledby={`pet-group-${grupo.key}`}>
                  <h3 id={`pet-group-${grupo.key}`}>{grupo.titulo}</h3>
                  <div className="pet-group__cards">
                    {grupo.animales.map((animal) => (
                      <TarjetaAnimal
                        animal={animal}
                        key={animal.id_animal}
                        onVerDetalles={setAnimalDetalles}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </main>

      {animalDetalles && (
        <Modal
          title={`Conoce a ${animalDetalles.nombre_animal}`}
          onClose={() => setAnimalDetalles(null)}
          className="public-pet-modal"
        >
          <div className="public-pet-details">
            {fotoAnimalDetalles ? (
              <img
                className="public-pet-details__photo"
                src={fotoAnimalDetalles}
                alt={`Foto de ${animalDetalles.nombre_animal}`}
              />
            ) : (
              <div className="public-pet-details__photo-placeholder">
                Foto no disponible
              </div>
            )}
            <dl className="public-pet-details__facts">
              <div>
                <dt>Especie</dt>
                <dd>{animalDetalles.especie_animal}</dd>
              </div>
              {animalDetalles.sexo_animal && (
                <div>
                  <dt>Sexo</dt>
                  <dd>{SEXOS_ANIMAL[animalDetalles.sexo_animal]}</dd>
                </div>
              )}
              <div>
                <dt>Edad</dt>
                <dd>{textoEdad(animalDetalles.fecha_nacimiento_animal)}</dd>
              </div>
              <div>
                <dt>Peso</dt>
                <dd>
                  {animalDetalles.peso_animal.toLocaleString('es-CL', {
                    maximumFractionDigits: 2,
                  })} kg
                </dd>
              </div>
            </dl>
          </div>
          {/* key: si se abre otro animal, el resumen se crea de nuevo y vuelve a pedir sus datos */}
          <AnimalSaludPublica key={animalDetalles.id_animal} animal={animalDetalles} />
          <div className="modal__actions">
            {animalDetalles.fotos?.length > 1 && (
              <button
                className="pet-card__details-button"
                type="button"
                onClick={() => {
                  setAnimalFotos(animalDetalles);
                  setAnimalDetalles(null);
                }}
              >
                Ver todas las fotos ({animalDetalles.fotos.length})
              </button>
            )}
            <a className="pet-card__adopt-button" href={`/adoptar?animal=${animalDetalles.id_animal}`}>
              Quiero adoptar a {animalDetalles.nombre_animal}
            </a>
          </div>
        </Modal>
      )}
      {animalFotos && (
        <AnimalCarrusel
          animal={animalFotos}
          puedeEliminar={false}
          onClose={() => {
            setAnimalDetalles(animalFotos);
            setAnimalFotos(null);
          }}
        />
      )}
      {vistaDonar === 'opciones' && (
        <DonationPanels onContinuar={setVistaDonar} onClose={cerrarDonar} />
      )}
      {vistaDonar === 'insumos' && (
        <DonationInsumosForm onVolver={() => setVistaDonar('opciones')} onClose={cerrarDonar} />
      )}
      {vistaDonar === 'monetaria' && (
        <DonationMonetariaForm onVolver={() => setVistaDonar('opciones')} onClose={cerrarDonar} />
      )}
    </div>
  );
}