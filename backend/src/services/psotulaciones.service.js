import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { ROLES } from '../config/roles.js';
import { borrarCv, guardarCv, rutaCv } from '../utils/curriculums.js';
import { sendEntrevistaAgendada, sendPostulacionAceptada } from './email.service.js';

// Rol que recibe el postulante al ser aceptado, según el cargo al que postuló
const ROL_POR_CARGO = {
  voluntario: ROLES.VOLUNTARIO,
  veterinario: ROLES.VETERINARIA,
};

// Las postulaciones "abiertas" son las que todavía se pueden decidir
const ESTADOS_ABIERTOS = ['pendiente', 'entrevista_agendada'];

// Contraseña temporal aleatoria de 12 caracteres (letras, números, "-" y "_"), ej: "aZ3k-9Qx_P1m"
// randomBytes es aleatorio de verdad (sirve para contraseñas); Math.random no
const generarContrasenaTemporal = () => randomBytes(9).toString('base64url');

// Busca una postulación que siga abierta. 404 si no existe, 409 si ya se aceptó o rechazó.
// db puede ser prisma o la transacción (tx)
async function buscarAbierta(db, id_postulacion) {
  const postulacion = await db.postulaciones.findUnique({ where: { id_postulacion } });
  if (!postulacion) throw new HttpError(404, 'Postulación no encontrada');
  if (!ESTADOS_ABIERTOS.includes(postulacion.estado)) {
    throw new HttpError(409, `La postulación ya fue ${postulacion.estado}`);
  }
  return postulacion;
}

// ---------- Pública (página principal, sin sesión) ----------

// Crea la postulación en estado "pendiente". archivo es el CV que dejó recibirCv (o undefined)
export async function crearPostulacion(datos, archivo) {
  if (datos.cargo === 'veterinario' && !archivo) {
    throw new HttpError(400, 'Para postular como veterinario debes adjuntar tu currículum en PDF');
  }

  // Un RUT que ya tiene cuenta, o que ya tiene una postulación en revisión, no puede postular otra vez
  const [usuario, abierta] = await Promise.all([
    prisma.usuario.findUnique({ where: { rut_usuario: datos.rut_postulante }, select: { rut_usuario: true } }),
    prisma.postulaciones.findFirst({
      where: { rut_postulante: datos.rut_postulante, estado: { in: ESTADOS_ABIERTOS } },
      select: { id_postulacion: true },
    }),
  ]);
  if (usuario) throw new HttpError(409, 'Ya existe una cuenta de la intranet con este RUT');
  if (abierta) throw new HttpError(409, 'Ya tienes una postulación en revisión. Te contactaremos por correo');

  // 1) Se guarda el PDF (si viene). Si no es un PDF de verdad, responde 400
  const cv = archivo ? await guardarCv(archivo) : null;

  try {
    // 2) Se guarda la postulación
    return await prisma.postulaciones.create({ data: { ...datos, cv } });
  } catch (error) {
    // Si falló la base de datos, se borra el PDF para no dejar basura
    if (cv) await borrarCv(cv);
    throw error;
  }
}

// ---------- Intranet (solo Admin) ----------

// Todas las postulaciones, de la más nueva a la más antigua
export const getPostulaciones = () =>
  prisma.postulaciones.findMany({ orderBy: { fecha_postulacion: 'desc' } });

// Ruta del PDF del CV de una postulación
export async function getCv(id_postulacion) {
  const postulacion = await prisma.postulaciones.findUnique({
    where: { id_postulacion },
    select: { cv: true },
  });
  if (!postulacion) throw new HttpError(404, 'Postulación no encontrada');
  if (!postulacion.cv) throw new HttpError(404, 'Esta postulación no tiene currículum');
  return rutaCv(postulacion.cv);
}

// Agenda (o cambia) la entrevista y le manda un correo al postulante con la fecha
export async function agendarEntrevista(id_postulacion, fecha_entrevista) {
  // 1) Se guarda en la base de datos
  const postulacion = await prisma.$transaction(async (tx) => {
    await buscarAbierta(tx, id_postulacion);
    return tx.postulaciones.update({
      where: { id_postulacion },
      data: { estado: 'entrevista_agendada', fecha_entrevista },
    });
  });

  // 2) El correo va FUERA de la transacción: si Gmail falla, la entrevista igual queda agendada
  let correo_enviado = true;
  try {
    await sendEntrevistaAgendada({
      correo: postulacion.correo,
      nombre: postulacion.nombre_postulante,
      cargo: postulacion.cargo,
      fechaEntrevista: postulacion.fecha_entrevista,
    });
  } catch (error) {
    console.error('No se pudo enviar el correo de la entrevista:', error.message);
    correo_enviado = false;
  }

  return { ...postulacion, correo_enviado };
}

// Rechaza una postulación abierta (con o sin entrevista)
export const rechazarPostulacion = (id_postulacion) =>
  prisma.$transaction(async (tx) => {
    await buscarAbierta(tx, id_postulacion);
    return tx.postulaciones.update({
      where: { id_postulacion },
      data: { estado: 'rechazada', fecha_resolucion: new Date() },
    });
  });

// Acepta una postulación abierta (con o sin entrevista):
// 1. genera una contraseña temporal
// 2. crea el Usuario (con esa contraseña encriptada y el rol que corresponde al cargo)
//    y la postulación pasa a "aceptada", todo en una transacción
// 3. le manda un correo al postulante con su RUT y la contraseña temporal
export async function aceptarPostulacion(id_postulacion) {
  const contrasenaTemporal = generarContrasenaTemporal();
  // En la base de datos solo se guarda encriptada, igual que en /auth/register
  const contrasenaEncriptada = await bcrypt.hash(contrasenaTemporal, 10);

  const postulacion = await prisma.$transaction(async (tx) => {
    const abierta = await buscarAbierta(tx, id_postulacion);

    const nombreRol = ROL_POR_CARGO[abierta.cargo];
    const rol = await tx.rol.findUnique({ where: { nombre: nombreRol } });
    if (!rol) throw new HttpError(500, `No existe el rol "${nombreRol}" en la base de datos`);

    // Pudo haberse creado una cuenta con ese RUT a mano después de que llegó la postulación
    const existente = await tx.usuario.findUnique({
      where: { rut_usuario: abierta.rut_postulante },
      select: { rut_usuario: true },
    });
    if (existente) throw new HttpError(409, 'Ya existe una cuenta de la intranet con este RUT');

    await tx.usuario.create({
      data: {
        rut_usuario: abierta.rut_postulante,
        nombre_usuario: abierta.nombre_postulante,
        correo: abierta.correo,
        telefono: abierta.telefono,
        fecha_nacimiento: abierta.fecha_nacimiento,
        contrasena: contrasenaEncriptada,
        rol_id: rol.id,
      },
    });

    return tx.postulaciones.update({
      where: { id_postulacion },
      data: { estado: 'aceptada', fecha_resolucion: new Date() },
    });
  });

  // El correo va FUERA de la transacción: si Gmail falla, la cuenta igual queda creada
  let correo_enviado = true;
  try {
    await sendPostulacionAceptada({
      correo: postulacion.correo,
      nombre: postulacion.nombre_postulante,
      cargo: postulacion.cargo,
      rut: postulacion.rut_postulante,
      contrasena: contrasenaTemporal,
    });
  } catch (error) {
    console.error('No se pudo enviar el correo de aceptación:', error.message);
    correo_enviado = false;
  }

  // Si el correo NO salió, se le devuelve la contraseña temporal a la Admin (solo esta vez,
  // no queda guardada en ninguna parte) para que se la entregue en persona o por teléfono
  return correo_enviado
    ? { ...postulacion, correo_enviado }
    : { ...postulacion, correo_enviado, contrasena_temporal: contrasenaTemporal };
}