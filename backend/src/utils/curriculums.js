import { randomUUID } from 'node:crypto';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError } from '../middlewares/error.middleware.js';

// backend/uploads/cvs: es privada, NO se publica con express.static
// (el currículum es un dato personal: solo lo ve el Admin desde la intranet)
const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../uploads/cvs');

// Todo PDF empieza con los bytes "%PDF-" (se revisa el contenido real, no la extensión)
const FIRMA_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d];
const esPdf = (buffer) => FIRMA_PDF.every((byte, posicion) => buffer[posicion] === byte);

// Guarda el PDF con un nombre aleatorio y devuelve ese nombre (va en la columna cv)
export async function guardarCv(archivo) {
  if (!esPdf(archivo.buffer)) {
    throw new HttpError(400, 'El currículum debe ser un archivo PDF');
  }
  await mkdir(CARPETA, { recursive: true });
  const nombre = `${randomUUID()}.pdf`;
  await writeFile(path.join(CARPETA, nombre), archivo.buffer);
  return nombre;
}

// Ruta completa del archivo, para enviarlo con res.sendFile
export async function rutaCv(nombre) {
  const ruta = path.join(CARPETA, path.basename(nombre));
  await access(ruta).catch(() => {
    throw new HttpError(404, 'El archivo del currículum no se encuentra');
  });
  return ruta;
}

// Borra el archivo (si no existe, no pasa nada)
export const borrarCv = (nombre) =>
  unlink(path.join(CARPETA, path.basename(nombre))).catch(() => {});