import { BlockList, isIPv4 } from 'node:net';
import { HttpError } from './error.middleware.js';

// IPs o rangos desde donde se puede apretar "Llegué" (la "red del hogar"), separados por coma.
// ej: IPS_PERMITIDAS="200.1.2.3,10.5.0.0/16"
const IPS_PERMITIDAS = (process.env.IPS_PERMITIDAS ?? '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);

// Red de seguridad para la presentacion: si la IP no esta en la lista, igual deja marcar.
// Esta activado por defecto, solo se apaga si en el .env dice exactamente MODO_PRESENTACION="false"
const MODO_PRESENTACION = process.env.MODO_PRESENTACION !== 'false';

// se arma la lista una sola vez al iniciar el servidor
const listaPermitida = new BlockList();
for (const entrada of IPS_PERMITIDAS) {
    const [ip, prefijo] = entrada.split('/');
    if (prefijo) {
        listaPermitida.addSubnet(ip, Number(prefijo), 'ipv4'); // rango, ej: 10.5.0.0/16
    } else {
        listaPermitida.addAddress(ip, 'ipv4'); // una IP exacta
    }
}

// Node a veces entrega la IP en formato IPv6: "::ffff:10.5.3.21" o "::1" (localhost)
const normalizarIp = (ip = '') => {
    if (ip === '::1') return '127.0.0.1';
    return ip.replace(/^::ffff:/, '');
};

// Deja marcar la llegada solo si la peticion viene de una IP permitida.
// Se compara la IP de quien aprieta el boton (req.ip), no la del servidor.
// req.ip es la IP real aunque la peticion pase por el proxy de Vite: ver 'trust proxy' en app.js
export const requireRedPermitida = (req, res, next) => {
    const ip = normalizarIp(req.ip);

    // el control real: la IP esta en la lista
    if (isIPv4(ip) && listaPermitida.check(ip, 'ipv4')) {
        console.warn(`[LLEGADA] la IP ${ip} esta en IPS_PERMITIDAS se deja marcar asistencia`);
        return next();
    }

    // la red de seguridad: deja pasar igual y avisa en consola con la IP (sirve para saber que IP poner en la lista)
    if (MODO_PRESENTACION) {
        console.warn(`[LLEGADA] la IP ${ip} no esta en IPS_PERMITIDAS, se deja pasar por MODO_PRESENTACION`);
        return next();
    }

    console.warn(`[LLEGADA] la IP ${ip} no esta en el hogar y esta intentando marcar asistencia`);
    throw new HttpError(403, 'Solo puedes marcar tu llegada desde la red del hogar');
};
