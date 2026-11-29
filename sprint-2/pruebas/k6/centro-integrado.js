import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';
import { iniciarSesion } from './sesion.js';

const base = __ENV.CONSTRUCTORA_URL || '';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base) || __ENV.CONSTRUCTORA_CARGA_AISLADA !== '1') {
  throw new Error('Usa una instancia aislada en 127.0.0.1 y confirma CONSTRUCTORA_CARGA_AISLADA=1.');
}
const usuarios = Number(__ENV.CONSTRUCTORA_VUS);
if (![10, 50, 100, 250, 500, 1000, 2000].includes(usuarios)) {
  throw new Error('Indica un nivel de carga admitido.');
}
export const options = {
  scenarios: { lectura: { executor: 'constant-vus', vus: usuarios,
    duration: __ENV.CONSTRUCTORA_TRAMO || '20s', gracefulStop: '5s' } },
  thresholds: {
    'http_req_duration{scenario:lectura}': ['p(95)<3000'],
    'http_req_failed{scenario:lectura}': ['rate<0.01'],
    'checks{scenario:lectura}': ['rate>0.99']
  }
};

export function setup() {
  const sesiones = Array.from({length: 6}, (_, i) =>
    iniciarSesion(base, i % 2 ? 'finanzas' : 'proyectos',
      i % 2 ? __ENV.CONSTRUCTORA_CLAVE_FINANZAS : __ENV.CONSTRUCTORA_CLAVE_PROYECTOS));
  const obras = http.get(base+'/api/proyectos/catalogo', { ...sesiones[0], timeout: '5s' });
  if (obras.status !== 200 || !obras.json().length) fail('Prepara al menos una obra sintética.');
  return {sesiones};
}

const rutas = [
  '/api/proyectos/catalogo',
  '/api/reportes/centro/proyectos',
  '/api/reportes/centro/actividades',
  '/api/reportes/centro/finanzas'
];
export default function ({sesiones}) {
  const indice = exec.vu.idInTest + exec.vu.iterationInScenario;
  const ruta = rutas[indice % rutas.length];
  const respuesta = http.get(base+ruta, { ...sesiones[indice % sesiones.length], timeout: '5s' });
  check(respuesta, { 'Consulta autorizada': r => r.status === 200 });
  sleep(0.5);
}
