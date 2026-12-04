import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';
import { iniciarSesion } from './sesion.js';

const base = __ENV.CONSTRUCTORA_URL || 'http://127.0.0.1:8080';
const segundos = Number(__ENV.CONSTRUCTORA_CONSULTAS_SEGUNDOS || 20);
function escritura(sesion) {
  return { ...sesion, headers: { ...sesion.headers, 'Content-Type': 'application/json' }, timeout: '5s' };
}
const niveles = __ENV.CONSTRUCTORA_CONSULTAS_VUS
  ? [Number(__ENV.CONSTRUCTORA_CONSULTAS_VUS)]
  : [10, 50, 100];

export const options = {
  scenarios: Object.fromEntries(niveles.map((vus, indice) => [
    'lectura_' + vus,
    { executor: 'constant-vus', vus, duration: segundos + 's',
      startTime: indice * (segundos + 2) + 's', gracefulStop: '2s' },
  ])),
  thresholds: Object.fromEntries(niveles.flatMap(vus => [
    ['http_req_duration{scenario:lectura_' + vus + '}', ['p(95)<=3000']],
    ['http_req_failed{scenario:lectura_' + vus + '}', ['rate<0.01']],
    ['checks{scenario:lectura_' + vus + '}', ['rate==1']],
  ])),
};

export function setup() {
  const proyectos = iniciarSesion(base, 'proyectos', __ENV.CONSTRUCTORA_CLAVE_PROYECTOS);
  const finanzas = iniciarSesion(base, 'finanzas', __ENV.CONSTRUCTORA_CLAVE_FINANZAS);
  const obra = http.post(base + '/api/proyectos',
    JSON.stringify({ nombre: 'Obra de prueba k6' }), escritura(proyectos));
  if (obra.status !== 201) fail('No se pudo crear la obra de prueba: ' + obra.status);

  const registros = [];
  for (let indice = 1; indice <= 128; indice++) {
    const respuesta = http.post(base + '/api/valorizaciones', JSON.stringify({
      proyectoId: obra.json('id'),
      inicioPeriodo: '2026-11-01',
      finPeriodo: '2026-11-30',
      partidas: [{ partida: 'Partida ' + indice, metradoEjecutado: indice, precioUnitario: 25 }],
    }), escritura(finanzas));
    if (respuesta.status !== 201) fail('No se pudo generar una valorización: ' + respuesta.status);
    registros.push({ id: respuesta.json('id'), total: String(indice * 25) });
  }
  return { registros, finanzas };
}

export default function ({ registros, finanzas }) {
  const indice = (exec.vu.idInTest + exec.vu.iterationInScenario) % registros.length;
  const registro = registros[indice];
  const respuesta = http.get(base + '/api/valorizaciones/' + registro.id, { ...finanzas, timeout: '5s' });
  check(respuesta, {
    'recupera el importe guardado': resultado =>
      resultado.status === 200 && resultado.json('valorizacion.importeTotal') === registro.total,
  });
  sleep(1);
}
