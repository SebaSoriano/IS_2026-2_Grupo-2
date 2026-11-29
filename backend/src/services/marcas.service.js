import prisma from '../config/prisma.js';
import { HttpError } from '../middlewares/error.middleware.js';

const normalizarNombre = (nombre) =>
  nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export const getMarcas = () =>
  prisma.marca.findMany({ orderBy: { nombre: 'asc' } });

export const createMarca = async ({ nombre }) => {
  const marcas = await prisma.marca.findMany();
  const existente = marcas.find(
    (marca) => normalizarNombre(marca.nombre) === normalizarNombre(nombre),
  );
  if (existente) {
    throw new HttpError(409, `Ya existe la marca "${existente.nombre}"`);
  }
  return prisma.marca.create({ data: { nombre } });
};
