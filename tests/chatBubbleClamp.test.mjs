import test from 'node:test';
import assert from 'node:assert/strict';
import { clampTextX } from '../js/ui/textLayout.js';

// ctx mínimo: 10 px por carácter, canvas de 200 px con escala 2 (DPR) → 100 px lógicos
const ctx = (scale = 1, width = 200) => ({
    canvas: { width },
    measureText: (t) => ({ width: t.length * 10 }),
    getTransform: () => ({ a: scale, e: 0 }),
});

test('el texto sobre un jugador en el borde izquierdo no se corta', () => {
    assert.equal(clampTextX(ctx(), 'Hola', 0), 22); // mitad 20 + margen 2
});

test('el texto en el borde derecho se mete dentro', () => {
    assert.equal(clampTextX(ctx(), 'Hola', 199), 178);
});

test('en el centro no se mueve y respeta la escala del DPR', () => {
    assert.equal(clampTextX(ctx(), 'Hola', 100), 100);
    assert.equal(clampTextX(ctx(2), 'Hola', 95), 78); // ancho lógico 100
});

test('si el texto es más ancho que el canvas se centra', () => {
    assert.equal(clampTextX(ctx(1, 50), 'Hola mundo', 0), 25);
});
