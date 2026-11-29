const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const recursos = path.resolve(__dirname, '../../src/main/resources/static');
const modulos = path.resolve(__dirname, '../../src/main/java/com/constructora/modulos');
const rutas = yaml.load(fs.readFileSync(path.join(recursos, 'openapi.yaml'), 'utf8'));
const normalizar = ruta => ruta.replace(/\{[^}]+\}/g, '{}');

function archivosEn(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entrada => {
    const archivo = path.join(dir, entrada.name);
    return entrada.isDirectory() ? archivosEn(archivo) : [archivo];
  });
}

test('cada método y ruta de los controladores aparece en OpenAPI y viceversa', () => {
  const implementadas = new Set();
  for (const archivo of archivosEn(modulos).filter(f => f.endsWith('Controller.java'))) {
    const fuente = fs.readFileSync(archivo, 'utf8');
    const base = fuente.match(/@RequestMapping\("([^"]+)"\)/)?.[1] || '';
    for (const [, metodo, subruta = ''] of fuente.matchAll(/@(Get|Post|Put|Delete|Patch)Mapping(?:\("([^"]*)"\))?/g)) {
      implementadas.add(metodo.toLowerCase() + ' ' + normalizar(base + subruta));
    }
  }
  const documentadas = Object.entries(rutas.paths).flatMap(([ruta, operaciones]) =>
    Object.keys(operaciones).filter(m => /^(get|post|put|delete|patch)$/.test(m))
      .map(m => m + ' ' + normalizar(ruta)));
  expect(new Set(documentadas)).toEqual(implementadas);
});

test('el contrato resuelve sus referencias locales y Swagger apunta al contrato', () => {
  function verificar(objeto) {
    if (!objeto || typeof objeto !== 'object') return;
    if (typeof objeto.$ref === 'string') {
      expect(objeto.$ref).toMatch(/^#\//);
      const destino = objeto.$ref.slice(2).split('/').reduce((nodo, clave) =>
        nodo?.[clave.replaceAll('~1', '/').replaceAll('~0', '~')], rutas);
      expect(destino).toBeDefined();
    }
    Object.values(objeto).forEach(verificar);
  }
  verificar(rutas);
  expect(fs.readFileSync(path.join(recursos, 'swagger.html'), 'utf8')).toContain("url: '/openapi.yaml'");
});
