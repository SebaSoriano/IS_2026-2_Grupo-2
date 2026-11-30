// services/insumo.service.js

//este import hace que se ocupe una sola instancia
import prisma from '../config/prisma.js';
import { HttpError } from '../middlewares/error.middleware.js';
import { estaVencido, fechaChilena, hoy } from '../utils/fechas.js';

// estandarizacion de lo que se mostrar publicamente del usuario, esto para evitar volver a escribir las mismas lineas de codigo
// nunca incluir la contrasena
const usuarioPublico = {
  select: { rut_usuario: true, nombre_usuario: true, correo: true },
};

const normalizarTexto = (valor) =>
  String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

const claveLote = (insumo) => JSON.stringify([
  normalizarTexto(insumo.tipo_insumo),
  normalizarTexto(insumo.marca),
  insumo.unidad_medida ?? 'unidad',
  insumo.tipo_control ?? 'contable',
  normalizarTexto(insumo.descripcion),
  insumo.fecha_vencimiento
    ? new Date(insumo.fecha_vencimiento).toISOString().slice(0, 10)
    : '',
]);

// obtener todos los insumos activos (los dados de baja no aparecen), incluyendo el usuario que los registró
export async function getAllInsumos() {
  return prisma.insumo.findMany({
    where: { dado_de_baja_en: null },
    include: {
      usuario: usuarioPublico,
    },
  });
}

const DIAS_POR_VENCER = 7;

function estadoInventario(insumo, hoyIso, limiteIso) {
  if (insumo.cantidad === 0 || (insumo.tipo_control === 'estado' && insumo.estado_envase === 'terminado')) {
    return { clave: 'agotado', texto: 'Agotado' };
  }
  if (estaVencido(insumo.fecha_vencimiento)) {
    return { clave: 'vencido', texto: 'Vencido' };
  }
  if (insumo.fecha_vencimiento) {
    const vencimientoIso = insumo.fecha_vencimiento.toISOString().slice(0, 10);
    if (vencimientoIso > hoyIso && vencimientoIso <= limiteIso) {
      return { clave: 'por_vencer', texto: 'Por vencer' };
    }
  }
  return { clave: 'vigente', texto: 'Vigente' };
}

function coincideBusqueda(insumo, busqueda) {
  if (!busqueda) return true;

  const valores = [
    insumo.tipo_insumo,
    insumo.marca,
    insumo.descripcion,
    insumo.cantidad,
    insumo.fecha_ingreso?.toISOString(),
    insumo.fecha_vencimiento?.toISOString(),
    insumo.fecha_ingreso ? fechaChilena(insumo.fecha_ingreso) : null,
    insumo.fecha_vencimiento ? fechaChilena(insumo.fecha_vencimiento) : null,
    insumo.usuario?.nombre_usuario,
    insumo.usuario?.correo,
    insumo.usuario?.rut_usuario,
  ];

  return valores.some((valor) => normalizarTexto(valor).includes(busqueda));
}

function valorOrdenInsumo(insumo, orden) {
  if (orden === 'usuario') return insumo.usuario?.nombre_usuario ?? null;
  const valor = insumo[orden];
  if (orden === 'fecha_ingreso' || orden === 'fecha_vencimiento') {
    return valor ? valor.getTime() : null;
  }
  return valor ?? null;
}

export async function getInsumosParaPdf({ busqueda, estado, orden, direccion }) {
  const insumos = await getAllInsumos();
  const hoyIso = hoy().toISOString().slice(0, 10);
  const limite = new Date(hoy());
  limite.setUTCDate(limite.getUTCDate() + DIAS_POR_VENCER);
  const limiteIso = limite.toISOString().slice(0, 10);
  const busquedaNormalizada = normalizarTexto(busqueda);

  const filtrados = insumos
    .map((insumo) => ({
      ...insumo,
      estadoInventario: estadoInventario(insumo, hoyIso, limiteIso),
    }))
    .filter((insumo) => (
      (!estado || insumo.estadoInventario.clave === estado)
      && coincideBusqueda(insumo, busquedaNormalizada)
    ))
    .sort((primero, segundo) => {
      const valorPrimero = valorOrdenInsumo(primero, orden);
      const valorSegundo = valorOrdenInsumo(segundo, orden);

      if (valorPrimero == null || valorSegundo == null) {
        if (valorPrimero == null && valorSegundo == null) return 0;
        return valorPrimero == null ? 1 : -1;
      }

      const resultado = typeof valorPrimero === 'number' && typeof valorSegundo === 'number'
        ? valorPrimero - valorSegundo
        : String(valorPrimero).localeCompare(String(valorSegundo), 'es', {
          numeric: true,
          sensitivity: 'base',
        });

      return direccion === 'ascending' ? resultado : -resultado;
    });

  return { insumos: filtrados, total: filtrados.length };
}

export async function getInsumosVencenEntre(fechaInicio, fechaFin) {
  return prisma.insumo.findMany({
    where: {
      dado_de_baja_en: null,
      cantidad: { gt: 0 },
      fecha_vencimiento: {
        gte: fechaInicio,
        lt: fechaFin,
      },
    },
    orderBy: { fecha_vencimiento: 'asc' },
  });
}

//obtener insumo por id con la informacion del usuario que lo registro
export async function getInsumoById(id) {
  return prisma.insumo.findUnique({
    where: {id},
    include:{
      usuario: usuarioPublico,
     },
  });
}

// Un insumo de tipo "estado" empieza con su envase cerrado (o terminado, si se registra con 0 envases).
// Los de tipo "contable" no usan estado_envase, así que queda en null.
export async function createInsumo(data, rut_usuario) {
  const datosInsumo = {
    ...data,
    rut_usuario,
  };
  if (datosInsumo.tipo_control === 'estado') {
    datosInsumo.estado_envase = datosInsumo.cantidad > 0 ? 'cerrado' : 'terminado';
  }
  return prisma.insumo.create({
    data: datosInsumo,
    include: { usuario: usuarioPublico },
  });
}

// Al modificar un insumo de tipo "estado" desde Inventario, se mantiene su estado al día con la cantidad:
// - si se deja en 0 envases, queda "terminado" (no hay nada que usar);
// - si estaba "terminado" y se reponen envases (por ejemplo llegaron 4 frascos), vuelve a "cerrado".
// En los demás casos el estado no cambia: un frasco abierto sigue abierto aunque lleguen más.
export async function updateInsumo(id, data) {
  // El usuario que registró el insumo no se puede cambiar al modificar el registro.
  const { rut_usuario: _rutUsuario, sumar_stock, ...datosInsumo } = data;

  if (sumar_stock === true) {
    return prisma.$transaction(async (tx) => {
      const anterior = await tx.insumo.findUnique({ where: { id } });
      if (!anterior) throw new HttpError(404, 'Insumo no encontrado');
      if (anterior.id_donacion !== null) {
        throw new HttpError(409, 'No se puede sumar stock a un lote asociado a una donación');
      }
      if (anterior.tipo_control !== 'contable') {
        throw new HttpError(409, 'Solo se puede sumar stock a insumos controlados por cantidad');
      }
      if (claveLote(anterior) !== claveLote({ ...datosInsumo, tipo_control: 'contable' })) {
        throw new HttpError(409, 'Los datos del lote cambiaron; vuelve a seleccionar la coincidencia');
      }

      const cantidad = datosInsumo.cantidad;
      const maximo = anterior.unidad_medida === 'g' ? 99_999 : 1_000;
      if (anterior.cantidad + cantidad > maximo) {
        throw new HttpError(
          400,
          `La cantidad total superaría el máximo permitido (${maximo} ${anterior.unidad_medida})`,
        );
      }

      const { count } = await tx.insumo.updateMany({
        where: {
          id,
          id_donacion: null,
          tipo_control: 'contable',
          tipo_insumo: anterior.tipo_insumo,
          marca: anterior.marca,
          unidad_medida: anterior.unidad_medida,
          descripcion: anterior.descripcion,
          fecha_vencimiento: anterior.fecha_vencimiento,
          cantidad: { lte: maximo - cantidad },
        },
        data: { cantidad: { increment: cantidad } },
      });

      if (count === 0) {
        throw new HttpError(409, 'El lote cambió mientras se actualizaba; vuelve a intentarlo');
      }

      const actualizado = await tx.insumo.findUnique({
        where: { id },
        include: { usuario: usuarioPublico },
      });
      if (!actualizado) throw new HttpError(404, 'Insumo no encontrado');
      return actualizado;
    });
  }

  if (datosInsumo.cantidad !== undefined) {
    const anterior = await prisma.insumo.findUnique({ where: { id } });
    if (anterior?.tipo_control === 'estado') {
      if (datosInsumo.cantidad === 0) {
        datosInsumo.estado_envase = 'terminado';
        datosInsumo.fecha_apertura = null;
      } else if (anterior.estado_envase === 'terminado') {
        datosInsumo.estado_envase = 'cerrado';
      }
    }
  }
  return prisma.insumo.update({
    where: { id },
    data: datosInsumo,
    include: { usuario: usuarioPublico },
  });
}

// Botón "Se terminó" de Inventario
export async function terminarEnvase(id, rut_usuario) {
  return prisma.$transaction(async (tx) => {
    const insumo = await tx.insumo.findUnique({ where: { id } });
    if (!insumo) throw new HttpError(404, 'Insumo no encontrado');
    if (insumo.tipo_control !== 'estado') {
      throw new HttpError(400, 'Este insumo se controla por cantidad: su stock se descuenta en cada procedimiento');
    }
    if (insumo.estado_envase === 'terminado' || insumo.cantidad === 0) {
      throw new HttpError(409, 'Este insumo ya no tiene envases en el inventario');
    }

    const quedan = insumo.cantidad - 1;
    const actualizado = await tx.insumo.update({
      where: { id },
      data: {
        cantidad: quedan,
        estado_envase: quedan > 0 ? 'cerrado' : 'terminado',
        fecha_apertura: null,
      },
      include: { usuario: usuarioPublico },
    });

    await tx.movimiento_insumo.create({
      data: {
        id_insumo: id,
        tipo: 'salida',
        cantidad: 1,
        rut_usuario,
        descripcion: insumo.estado_envase === 'abierto'
          ? 'Envase terminado (se había registrado su uso)'
          : 'Envase terminado (sin uso registrado)',
      },
    });

    return actualizado;
  });
}

export async function deleteInsumo(id, rut_usuario) {
  try {
    await prisma.insumo.delete({ where: { id } });
    return { dadoDeBaja: false };
  } catch (error) {
    if (error.code !== 'P2003') throw error;
  }

  const insumo = await darDeBaja(id, rut_usuario);
  return { dadoDeBaja: true, insumo };
}

async function darDeBaja(id, rut_usuario) {
  return prisma.$transaction(async (tx) => {
    const insumo = await tx.insumo.findUnique({ where: { id } });
    if (!insumo) throw new HttpError(404, 'Insumo no encontrado');
    if (insumo.dado_de_baja_en) throw new HttpError(409, 'El insumo ya fue dado de baja');

    const { count } = await tx.insumo.updateMany({
      where: { id, cantidad: insumo.cantidad, dado_de_baja_en: null },
      data: {
        cantidad: 0,
        dado_de_baja_en: new Date(),
        ...(insumo.tipo_control === 'estado' && { estado_envase: 'terminado', fecha_apertura: null }),
      },
    });
    if (count === 0) {
      throw new HttpError(409, 'El stock del insumo cambió mientras se daba de baja; vuelve a intentarlo');
    }

    if (insumo.cantidad > 0) {
      await tx.movimiento_insumo.create({
        data: {
          id_insumo: id,
          tipo: 'baja',
          cantidad: insumo.cantidad,
          rut_usuario,
          descripcion: estaVencido(insumo.fecha_vencimiento) ? 'Baja por vencimiento' : 'Baja del inventario',
        },
      });
    }

    return tx.insumo.findUnique({
      where: { id },
      include: { usuario: usuarioPublico },
    });
  });
}

export async function getMovimientos(limite = 100) {
  return prisma.movimiento_insumo.findMany({
    orderBy: [{ fecha: 'desc' }, { id_movimiento: 'desc' }],
    take: limite,
    include: {
      insumo: { select: { id: true, tipo_insumo: true, descripcion: true, unidad_medida: true } },
      usuario: { select: { rut_usuario: true, nombre_usuario: true } },
    },
  });
}