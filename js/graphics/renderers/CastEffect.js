const CAST_COLORS = {
    damage: '#ff886a',
    heal: '#9aef95',
    effect: '#8fdcf4',
    summon: '#dcb6ff'
};
const CAST_DURATION = 660;
const SUMMON_DURATION = 950;
const casts = new WeakMap();
const TAU = Math.PI * 2;

export function markCast(entity, kind, now = Date.now()) {
    casts.set(entity, { kind, now });
}

/** Ground ring and rising motes follow the caster (or the arriving companion). */
export function drawCastEffect(ctx, entity, pos, tile, now = Date.now()) {
    const cast = casts.get(entity);
    if (!cast) return;
    const summon = cast.kind === 'summon';
    const p = (now - cast.now) / (summon ? SUMMON_DURATION : CAST_DURATION);
    if (p < 0) return;
    if (p >= 1) {
        casts.delete(entity);
        return;
    }

    const x = pos.x + tile * 0.5;
    const y = pos.y + tile * 0.92;
    const radius = tile * ((summon ? 0.68 : 0.50) - 0.32 * (1 - p) ** 2);
    const color = CAST_COLORS[cast.kind];
    const alpha = ctx.globalAlpha * (1 - p);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 0.36, 0, 0, TAU);
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = '#211b30';
    ctx.lineWidth = tile * 0.12;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = tile * 0.045;
    ctx.stroke();

    for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + p * (summon ? 3 : 1.5);
        const px = x + Math.cos(a) * radius;
        const py = y + Math.sin(a) * radius * 0.36 - p * tile * (0.45 + (i % 3) * 0.25);
        const size = tile * (0.05 + (i % 3) * 0.012) * (1 - p * 0.55);
        ctx.fillStyle = color;
        ctx.fillRect(px - size, py - size, size * 2, size * 2);
        ctx.fillStyle = '#fff3d9';
        ctx.fillRect(px - size / 2, py - size, size, size);
    }
    ctx.restore();
}
