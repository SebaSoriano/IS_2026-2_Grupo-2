import * as marcasService from '../services/marcas.service.js';

export const getMarcas = async (req, res) => {
  res.json(await marcasService.getMarcas());
};

export const createMarca = async (req, res) => {
  const marca = await marcasService.createMarca(req.body);
  res.status(201).json(marca);
};
