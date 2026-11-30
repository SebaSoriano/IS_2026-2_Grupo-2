import nodemailer from 'nodemailer';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CARPETA_EMAILS } from '../config/uploads.js';

const LOW_STOCK_THRESHOLDS = {
  kg: 3,
  g: 2000,
  unidad: 5,
};
let transporter;

function getTransporter() {
  if (transporter) return transporter;

  const { SMTP_USER, SMTP_APP_PASSWORD } = process.env;
  if (!SMTP_USER || !SMTP_APP_PASSWORD) {
    throw new Error('Faltan SMTP_USER o SMTP_APP_PASSWORD en la configuración');
  }

  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: SMTP_USER,
      pass: SMTP_APP_PASSWORD.replace(/\s/g, ''),
    },
  });

  return transporter;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function renderTemplate(template, data) {
  const withSections = template.replace(
    /{{#(\w+)}}([\s\S]*?){{\/\1}}/g,
    (_match, key, content) => {
      const value = data[key];
      if (Array.isArray(value)) {
        return value.map((item) => renderTemplate(content, item)).join('');
      }
      return value ? renderTemplate(content, data) : '';
    },
  );

  return withSections.replace(/{{(\w+)}}/g, (_match, key) => (
    escapeHtml(data[key] ?? '')
  ));
}

async function loadEmailTemplate(fileName, data) {
  const template = await readFile(path.join(CARPETA_EMAILS, fileName), 'utf8');
  return renderTemplate(template, data);
}

function emailLogoAttachment() {
  return {
    filename: 'logo_straypaws.png',
    path: path.join(CARPETA_EMAILS, 'logo_straypaws.png'),
    cid: 'straypaws-logo',
  };
}

export async function sendLowStockNotification(insumo) {
  const recipient = process.env.LOW_STOCK_EMAIL_TO;
  if (!recipient) {
    throw new Error('Falta LOW_STOCK_EMAIL_TO en la configuración');
  }
  const unidad = insumo.unidad_medida === 'unidad' ? 'unidades' : insumo.unidad_medida;

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: recipient,
    subject: 'Aviso: stock bajo de insumos',
    attachments: [emailLogoAttachment()],
    text: [
      `El insumo "${insumo.tipo_insumo}" tiene stock bajo.`,
      `Cantidad disponible: ${insumo.cantidad} ${unidad}`,
      `ID del insumo: ${insumo.id}`,
      insumo.descripcion ? `Descripción: ${insumo.descripcion}` : null,
    ].filter(Boolean).join('\n'),
    html: await loadEmailTemplate('low-stock.html', {
      preheader: `El stock de ${insumo.tipo_insumo} necesita atención.`,
      nombre: insumo.tipo_insumo,
      cantidad: insumo.cantidad,
      unidad,
      id: insumo.id,
      descripcion: insumo.descripcion,
    }),
  });
}

export async function sendExpiringSuppliesNotification(insumos) {
  const recipient = process.env.LOW_STOCK_EMAIL_TO;
  if (!recipient) {
    throw new Error('Falta LOW_STOCK_EMAIL_TO en la configuración');
  }

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: recipient,
    subject: 'Aviso: insumos próximos a vencer',
    attachments: [emailLogoAttachment()],
    text: [
      'Los siguientes insumos vencen dentro de los próximos 7 días:',
      '',
      ...insumos.flatMap((insumo) => [
        `- "${insumo.tipo_insumo}" (ID: ${insumo.id})`,
        `  Fecha de vencimiento: ${insumo.fecha_vencimiento.toISOString().slice(0, 10)}`,
        `  Cantidad disponible: ${insumo.cantidad}`,
        insumo.descripcion ? `  Descripción: ${insumo.descripcion}` : null,
      ].filter(Boolean)),
    ].join('\n'),
    html: await loadEmailTemplate('expiring-supplies.html', {
      preheader: `${insumos.length} insumo(s) vencen dentro de los próximos 7 días.`,
      insumos: insumos.map((insumo) => ({
        nombre: insumo.tipo_insumo,
        id: insumo.id,
        vencimiento: insumo.fecha_vencimiento.toISOString().slice(0, 10),
        cantidad: insumo.cantidad,
        descripcion: insumo.descripcion,
      })),
    }),
  });
}

// Le avisa al adoptante la fecha y hora de su visita al refugio
export async function sendVisitaAgendada({ correo, nombre, animal, fechaVisita }) {
  // Ej: "martes, 1 de diciembre de 2026, 15:30"
  const fecha = fechaVisita.toLocaleString('es-CL', { dateStyle: 'full', timeStyle: 'short' });

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: correo,
    subject: `Visita agendada para conocer a ${animal}`,
    attachments: [emailLogoAttachment()],
    // Versión de solo texto, para los programas de correo que no muestran HTML
    text: [
      `Hola, ${nombre}:`,
      '',
      `Revisamos tu solicitud para adoptar a ${animal} y agendamos una visita al refugio.`,
      `Fecha y hora: ${fecha}`,
      '',
      'Si no puedes asistir, responde este correo para coordinar otra fecha.',
    ].join('\n'),
    html: await loadEmailTemplate('visita-agendada.html', {
      preheader: `Tu visita para conocer a ${animal} es el ${fecha}.`,
      nombre,
      animal,
      fecha,
    }),
  });
}

export function isLowStock(cantidad, unidadMedida) {
  const threshold = LOW_STOCK_THRESHOLDS[unidadMedida];
  if (threshold === undefined) {
    throw new Error(`Unidad de medida no válida para revisar stock bajo: ${unidadMedida}`);
  }
  return cantidad <= threshold;
}

const formatoPesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const formatoFecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' });

// Aviso al donante de que su transferencia (hecha por la web) ya fue recibida
export async function sendDonacionConfirmadaNotification(donacion) {
  const monto = formatoPesos.format(donacion.monto_donacion);
  const fecha = formatoFecha.format(donacion.fecha_donacion);
  const nombre = donacion.donante_nombre || 'donante';

  await getTransporter().sendMail({
    from: `"StrayPaws" <${process.env.SMTP_USER}>`,
    to: donacion.donante_correo,
    subject: '¡Recibimos tu donación! Gracias por apoyar a StrayPaws',
    attachments: [emailLogoAttachment()],
    text: [
      `Hola ${nombre},`,
      '',
      `Te confirmamos que recibimos tu transferencia de ${monto} realizada el ${fecha}.`,
      donacion.cuenta ? `Cuenta de destino: ${donacion.cuenta.banco} · ${donacion.cuenta.titular_nombre}` : null,
      '',
      'Gracias por ayudarnos a cuidar a los animales del refugio.',
      'Equipo StrayPaws',
    ].filter((linea) => linea !== null).join('\n'),
    html: await loadEmailTemplate('donation-confirmed.html', {
      preheader: `Recibimos tu donación de ${monto}. ¡Gracias!`,
      nombre,
      monto,
      fecha,
      banco: donacion.cuenta?.banco,
      titular: donacion.cuenta?.titular_nombre,
    }),
  });
}

// fecha_agendada se guarda como el día a las 00:00 UTC, por eso se formatea en UTC
const formatoFechaLarga = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
});

// Aviso al donante de insumos cuando un voluntario agenda la entrega
export async function sendDonationScheduledNotification(donacion) {
  if (!donacion.donante_correo) return; // sin correo no hay a quién avisar

  const fecha = formatoFechaLarga.format(donacion.fecha_agendada);
  const nombre = donacion.donante_nombre ?? 'donante';
  const direccion = process.env.REFUGIO_DIRECCION; // opcional

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: donacion.donante_correo,
    subject: 'Tu donación de insumos quedó agendada',
    attachments: [emailLogoAttachment()],
    text: [
      `Hola ${nombre}, ¡gracias por tu donación!`,
      `Agendamos la entrega de tus insumos para el ${fecha}.`,
      `Insumos: ${donacion.descripcion_insumos}`,
      direccion ? `Dirección: ${direccion}` : null,
      'Si necesitas cambiar la fecha, responde a este correo.',
    ].filter(Boolean).join('\n'),
    html: await loadEmailTemplate('donation-scheduled.html', {
      preheader: `Entrega agendada para el ${fecha}.`,
      nombre,
      fecha,
      insumos: donacion.descripcion_insumos,
      direccion,
    }),
  });
}

// Texto del cargo para el correo
const CARGOS = { voluntario: 'voluntario/a', veterinario: 'veterinario/a' };

// Le avisa al postulante la fecha y hora de su entrevista
export async function sendEntrevistaAgendada({ correo, nombre, cargo, fechaEntrevista }) {
  // Ej: "martes, 1 de diciembre de 2026, 15:30" (mismo formato que la visita de adopción)
  const fecha = fechaEntrevista.toLocaleString('es-CL', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Santiago' })
  const textoCargo = CARGOS[cargo] ?? cargo;
  const direccion = process.env.REFUGIO_DIRECCION; // opcional

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: correo,
    subject: 'Tienes una entrevista en StrayPaws',
    attachments: [emailLogoAttachment()],
    text: [
      `Hola, ${nombre}:`,
      '',
      `Revisamos tu postulación como ${textoCargo} y queremos conocerte.`,
      `Tu entrevista es el ${fecha}.`,
      direccion ? `Dirección: ${direccion}` : null,
      '',
      'Si no puedes asistir, responde este correo para coordinar otra fecha.',
    ].filter((linea) => linea !== null).join('\n'),
    html: await loadEmailTemplate('postulacion-entrevista.html', {
      preheader: `Tu entrevista es el ${fecha}.`,
      nombre,
      cargo: textoCargo,
      fecha,
      direccion,
    }),
  });
}

// Le avisa al postulante que fue aceptado y le manda sus datos para entrar a la intranet
export async function sendPostulacionAceptada({ correo, nombre, cargo, rut, contrasena }) {
  const textoCargo = CARGOS[cargo] ?? cargo;

  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: correo,
    subject: '¡Bienvenido/a a StrayPaws! Tus datos para entrar a la intranet',
    attachments: [emailLogoAttachment()],
    text: [
      `Hola, ${nombre}:`,
      '',
      `¡Tu postulación como ${textoCargo} fue aceptada! Ya tienes una cuenta en la intranet del refugio.`,
      '',
      `RUT: ${rut}`,
      `Contraseña temporal: ${contrasena}`,
      '',
      'Entra desde la página del refugio con el botón "Acceder a Intranet".',
      'No compartas esta contraseña con nadie.',
    ].join('\n'),
    html: await loadEmailTemplate('postulacion-aceptada.html', {
      preheader: `Tu postulación como ${textoCargo} fue aceptada.`,
      nombre,
      cargo: textoCargo,
      rut,
      contrasena,
    }),
  });
}