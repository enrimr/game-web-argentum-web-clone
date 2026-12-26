// Cámara suave: el jugador se desliza entre casillas y la cámara lo sigue sin saltos.
// Ejecutar: node tests/smoothCamera.test.mjs
import assert from 'assert';
import { createStepTween, splitCamera } from '../js/graphics/SmoothCamera.js';

const T = 32;

// Primer fotograma: se coloca sin animar
{
    const tw = createStepTween({ quantum: 1 / T });
    assert.deepStrictEqual(tw.update(10, 5, 'm', 0, 150), { x: 10, y: 5 });
    // Un paso a la derecha: a mitad del paso se ve a mitad de camino, al final en la casilla
    assert.deepStrictEqual(tw.update(11, 5, 'm', 1000, 150), { x: 10, y: 5 });
    assert.deepStrictEqual(tw.update(11, 5, 'm', 1075, 150), { x: 10.5, y: 5 });
    assert.deepStrictEqual(tw.update(11, 5, 'm', 1150, 150), { x: 11, y: 5 });
    assert.deepStrictEqual(tw.update(11, 5, 'm', 5000, 150), { x: 11, y: 5 });
    assert.strictEqual(tw.moving(5000), false);
}

// Caminar seguido: avance continuo y monótono, sin desfase acumulado al parar
{
    const tw = createStepTween({ quantum: 1 / T });
    tw.update(0, 0, 'm', 0, 150);
    let x = 0, last = 0, t = 0, nextStep = 0;
    for (; t <= 3000; t += 16) {
        if (t >= nextStep && x < 15) { x++; nextStep = t + 150; }
        const v = tw.update(x, 0, 'm', t, 150);
        assert.ok(v.x >= last, `retrocede en t=${t}`);
        // Nunca avanza más de lo que corresponde a un fotograma (sin saltos de casilla)
        assert.ok(v.x - last <= 16 / 150 + 1 / T + 1e-9, `salto de ${v.x - last} en t=${t}`);
        last = v.x;
    }
    assert.strictEqual(last, 15);
}

// Pasos más rápidos que lo esperado (super velocidad): se adapta y acaba en la casilla real
{
    const tw = createStepTween();
    tw.update(0, 0, 'm', 0, 150);
    for (let i = 1; i <= 10; i++) tw.update(i, 0, 'm', i * 30, 150);
    assert.strictEqual(tw.update(10, 0, 'm', 300 + 150, 150).x, 10);
}

// Teletransporte, puerta o cambio de mapa: al instante
{
    const tw = createStepTween();
    tw.update(5, 5, 'a', 0, 150);
    assert.deepStrictEqual(tw.update(40, 7, 'a', 10, 150), { x: 40, y: 7 });
    assert.deepStrictEqual(tw.update(41, 7, 'b', 20, 150), { x: 41, y: 7 });
}

// Cámara entera + píxeles enteros de desplazamiento
assert.deepStrictEqual(splitCamera(3, -2, T), { x: 3, y: -2, shiftX: 0, shiftY: 0 });
assert.deepStrictEqual(splitCamera(3.5, -2.25, T), { x: 3, y: -3, shiftX: 16, shiftY: 24 });
assert.deepStrictEqual(splitCamera(3.999, 0, T), { x: 4, y: 0, shiftX: 0, shiftY: 0 });

console.log('smoothCamera ok');
