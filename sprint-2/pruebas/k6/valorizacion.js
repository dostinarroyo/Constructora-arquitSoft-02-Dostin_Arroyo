import http from 'k6/http';
import { check, sleep } from 'k6';
import { iniciarSesion } from './sesion.js';

const maximo = Number(__ENV.CONSTRUCTORA_VUS || 50);
const url = __ENV.CONSTRUCTORA_URL || 'http://127.0.0.1:8080';
const tramo = __ENV.CONSTRUCTORA_TRAMO || '30s';

export const options = {
  thresholds: { checks: ['rate==1'], http_req_failed: ['rate==0'] },
  stages: [
    { duration: tramo, target: Math.min(10, maximo) },
    { duration: tramo, target: Math.min(50, maximo) },
    { duration: tramo, target: Math.min(100, maximo) },
    { duration: tramo, target: Math.min(500, maximo) },
    { duration: tramo, target: Math.min(1000, maximo) },
    { duration: tramo, target: maximo },
    { duration: tramo, target: maximo },
    { duration: tramo, target: 0 },
  ],
};

const solicitud = JSON.stringify({
  proyectoId: 1,
  inicioPeriodo: '2026-11-01',
  finPeriodo: '2026-11-30',
  partidas: [
    { partida: 'Partida en m²', metradoEjecutado: 10, precioUnitario: 25 },
    { partida: 'Partida en m³', metradoEjecutado: 4, precioUnitario: 80 },
  ],
});

export function setup() {
  return iniciarSesion(url, 'finanzas', __ENV.CONSTRUCTORA_CLAVE_FINANZAS);
}

export default function (sesion) {
  const respuesta = http.post(url + '/api/valorizaciones/calculo', solicitud, {
    ...sesion,
    headers: { ...sesion.headers, 'Content-Type': 'application/json' },
    timeout: '5s',
  });
  check(respuesta, {
    'cálculo correcto': respuesta => respuesta.status === 200 && respuesta.json('importeTotal') === '570',
  });
  sleep(1);
}
