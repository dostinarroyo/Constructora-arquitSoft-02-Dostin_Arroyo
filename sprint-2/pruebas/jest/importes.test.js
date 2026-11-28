const { mostrarImporte } = require('../../src/main/resources/static/importes');

test.each([
  ['570', 'S/ 570.00'],
  ['13.1', 'S/ 13.10'],
  ['13.125', 'S/ 13.125'],
])('muestra %s sin perder precisión', (importe, esperado) => {
  expect(mostrarImporte(importe)).toBe(esperado);
});
