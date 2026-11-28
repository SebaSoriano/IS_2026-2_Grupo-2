import * as postulacionesService from '../services/postulaciones.service.js';

// POST /api/postulaciones (pública)
export const createPostulacion = async (req, res) => {
  // req.file es el PDF del CV que dejó recibirCv (puede no venir si es voluntario)
  const postulacion = await postulacionesService.crearPostulacion(req.body, req.file);
  res.status(201).json(postulacion);
};

// GET /api/postulaciones
export const getPostulaciones = async (req, res) => {
  res.json(await postulacionesService.getPostulaciones());
};

// GET /api/postulaciones/:id/cv (el navegador lo abre como PDF por la extensión)
export const getCv = async (req, res) => {
  res.sendFile(await postulacionesService.getCv(req.params.id));
};

// PATCH /api/postulaciones/:id/entrevista
export const agendarEntrevista = async (req, res) => {
  res.json(await postulacionesService.agendarEntrevista(req.params.id, req.body.fecha_entrevista));
};

// PATCH /api/postulaciones/:id/aceptar
export const aceptarPostulacion = async (req, res) => {
  res.json(await postulacionesService.aceptarPostulacion(req.params.id));
};

// PATCH /api/postulaciones/:id/rechazar
export const rechazarPostulacion = async (req, res) => {
  res.json(await postulacionesService.rechazarPostulacion(req.params.id));
};