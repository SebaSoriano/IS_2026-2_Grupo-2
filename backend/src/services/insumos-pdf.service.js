import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { fechaChilena } from '../utils/fechas.js';

const COLORES = {
  titulo: '#10494b',
  texto: '#173d3e',
  gris: '#536d6e',
  encabezado: '#1f5f61',
  filaPar: '#f0fbfa',
  borde: '#c3eeee',
};

const carpetaDeEsteArchivo = path.dirname(fileURLToPath(import.meta.url));
const RUTA_LOGO = path.join(carpetaDeEsteArchivo, '..', '..', '..', 'frontend', 'public', 'logo_straypaws.png');
const hayLogo = fs.existsSync(RUTA_LOGO);
const RELLENO = 5;

const COLUMNAS = [
  { titulo: 'Tipo', ancho: 70, valor: (insumo) => insumo.tipo_insumo },
  { titulo: 'Marca', ancho: 70, valor: (insumo) => insumo.marca || '—' },
  { titulo: 'Descripción', ancho: 120, valor: (insumo) => insumo.descripcion || '—' },
  {
    titulo: 'Cantidad',
    ancho: 60,
    valor: (insumo) => `${insumo.cantidad} ${insumo.unidad_medida === 'kg'
      ? 'kg'
      : insumo.unidad_medida === 'g'
        ? 'g'
        : insumo.cantidad === 1 ? 'unidad' : 'unidades'}`,
  },
  { titulo: 'Ingreso', ancho: 65, valor: (insumo) => fechaChilena(insumo.fecha_ingreso) },
  { titulo: 'Vencimiento', ancho: 70, valor: (insumo) => insumo.fecha_vencimiento ? fechaChilena(insumo.fecha_vencimiento) : '—' },
  { titulo: 'Registrado por', ancho: 100, valor: (insumo) => insumo.usuario?.nombre_usuario || '—' },
  { titulo: 'Estado', ancho: 70, valor: (insumo) => insumo.estadoInventario.texto },
  { titulo: 'Envase', ancho: 145, valor: (insumo) => textoEnvase(insumo) },
];

const ESTADOS = {
  vigente: 'Vigente',
  por_vencer: 'Por vencer',
  vencido: 'Vencido',
  agotado: 'Agotado',
};

function textoEnvase(insumo) {
  if (insumo.tipo_control !== 'estado') return '—';
  if (insumo.estado_envase === 'terminado') return 'Terminado';
  if (insumo.estado_envase === 'abierto') {
    if (!insumo.fecha_apertura) return 'Abierto';
    const fecha = new Intl.DateTimeFormat('es-CL', {
      dateStyle: 'short',
      timeZone: 'America/Santiago',
    }).format(insumo.fecha_apertura);
    return `Abierto desde ${fecha}`;
  }
  return 'Cerrado';
}

function dibujarEncabezado(doc, { total, fechaGeneracion, filtros }) {
  const { left, top } = doc.page.margins;
  const xTexto = hayLogo ? left + 50 : left;
  if (hayLogo) doc.image(RUTA_LOGO, left, top, { width: 40, height: 40 });

  doc.font('Helvetica-Bold').fontSize(18).fillColor(COLORES.titulo)
    .text('Inventario de insumos', xTexto, top + 2);
  doc.font('Helvetica').fontSize(9).fillColor(COLORES.gris)
    .text(`Generado el ${fechaGeneracion} · ${total} ${total === 1 ? 'insumo' : 'insumos'}`, xTexto);

  const descripciones = [];
  if (filtros.tipo_insumo) descripciones.push(`Tipo: ${filtros.tipo_insumo}`);
  if (filtros.estado) descripciones.push(`Estado: ${ESTADOS[filtros.estado]}`);
  doc.text(descripciones.length > 0 ? `Filtros: ${descripciones.join(' · ')}` : 'Sin filtros: todos los insumos activos', xTexto);
  doc.y = Math.max(doc.y, top + 44) + 12;
}

function dibujarFila(doc, textos, y, { encabezado = false, fondo = null } = {}) {
  doc.font(encabezado ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
  const alto = Math.max(
    ...textos.map((texto, indice) => (
      doc.heightOfString(texto, { width: COLUMNAS[indice].ancho - RELLENO * 2 })
    )),
  ) + RELLENO * 2;
  const xInicial = doc.page.margins.left;
  const anchoTotal = COLUMNAS.reduce((suma, columna) => suma + columna.ancho, 0);

  if (encabezado) doc.rect(xInicial, y, anchoTotal, alto).fill(COLORES.encabezado);
  else if (fondo) doc.rect(xInicial, y, anchoTotal, alto).fill(fondo);

  doc.fillColor(encabezado ? '#ffffff' : COLORES.texto);
  let x = xInicial;
  textos.forEach((texto, indice) => {
    doc.text(texto, x + RELLENO, y + RELLENO, {
      width: COLUMNAS[indice].ancho - RELLENO * 2,
    });
    x += COLUMNAS[indice].ancho;
  });
  doc.moveTo(xInicial, y + alto)
    .lineTo(xInicial + anchoTotal, y + alto)
    .lineWidth(0.5)
    .strokeColor(COLORES.borde)
    .stroke();
  return alto;
}

function numerarPaginas(doc) {
  const { start, count } = doc.bufferedPageRange();
  for (let indice = start; indice < start + count; indice += 1) {
    doc.switchToPage(indice);
    const { left, right, bottom } = doc.page.margins;
    const ancho = doc.page.width - left - right;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(COLORES.gris)
      .text(`Stray Paws · Página ${indice + 1} de ${count}`, left, doc.page.height - bottom + 12, {
        width: ancho,
        align: 'center',
      });
    doc.page.margins.bottom = bottom;
  }
}

export function enviarPdfInsumos(res, datos) {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: 36,
    bufferPages: true,
  });
  doc.pipe(res);
  dibujarEncabezado(doc, datos);

  const titulos = COLUMNAS.map((columna) => columna.titulo);
  const limite = () => doc.page.height - doc.page.margins.bottom;
  let y = doc.y;
  y += dibujarFila(doc, titulos, y, { encabezado: true });

  if (datos.insumos.length === 0) {
    doc.font('Helvetica').fontSize(10).fillColor(COLORES.gris)
      .text('No hay insumos que coincidan con los filtros.', doc.page.margins.left, y + 10);
  }

  datos.insumos.forEach((insumo, posicion) => {
    const textos = COLUMNAS.map((columna) => columna.valor(insumo));
    doc.font('Helvetica').fontSize(8);
    const alto = Math.max(
      ...textos.map((texto, indice) => (
        doc.heightOfString(texto, { width: COLUMNAS[indice].ancho - RELLENO * 2 })
      )),
    ) + RELLENO * 2;

    if (y + alto > limite()) {
      doc.addPage();
      y = doc.page.margins.top;
      y += dibujarFila(doc, titulos, y, { encabezado: true });
    }

    y += dibujarFila(doc, textos, y, {
      fondo: posicion % 2 === 0 ? COLORES.filaPar : null,
    });
  });

  numerarPaginas(doc);
  doc.end();
}
