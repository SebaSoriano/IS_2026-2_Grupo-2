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
