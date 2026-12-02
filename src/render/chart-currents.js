const positiveMod = (value, length) => (value % length + length) % length;

// Particle positions are anchored to a world-space water lane, behind its solid banks.
export function drawChartCurrents(c, g, cam) {
  for (const reach of g.scene.chartCurrents ?? []) {
    const { x, y, tx, ty, length, radius, type, speed } = reach;
    if (!cam.visible(x + tx * length / 2, y + ty * length / 2, length / 2 + radius)) continue;
    const plume = type === 'plume', tide = type === 'tide';
    const travel = speed * (tide ? Math.sin(g.time * .14) / .14 : g.time);
    c.save();
    c.translate(x, y);
    c.transform(tx, ty, -ty, tx, 0, 0);
    if (plume) {
      const steam = c.createLinearGradient(0, -radius, 0, radius);
      steam.addColorStop(0, '#e8edf000');
      steam.addColorStop(.28, '#bdd3ce0c');
      steam.addColorStop(.55, '#fff1c526');
      steam.addColorStop(.72, '#e6ece81e');
      steam.addColorStop(1, '#d5ebef00');
      c.fillStyle = steam;
      c.fillRect(0, -radius, length, radius * 2);
    }
    const spacing = plume ? 29 : 73, count = Math.ceil(length / spacing);
    const tint = plume ? '#e7f1dd' : tide ? '#b0f4d2' : '#d6caaa';
    c.strokeStyle = tint;
    c.fillStyle = tint;
    for (let i = 0; i < count; i++) {
      const drift = .67 + (i % 7) * .08;
      const along = positiveMod(i * spacing * 1.71 + travel * drift, length);
      const across = radius * (.7 * Math.sin(i * 23.11 + x) + .12 * Math.sin(along / 100 + i));
      const worldX = x + tx * along - ty * across, worldY = y + ty * along + tx * across;
      if (!cam.visible(worldX, worldY, 55)) continue;
      const fade = Math.min(1, along / 65, (length - along) / 65);
      c.globalAlpha = fade * (plume ? .37 : .32);
      c.beginPath();
      if (plume) {
        const r = 2 + i % 4;
        c.ellipse(along, across, r * 1.35, r, 0, 0, 2 * Math.PI);
        c.lineWidth = 1.2;
        c.stroke();
      } else {
        c.ellipse(along, across, 1.7 + i % 3, 1.25, 0, 0, 2 * Math.PI);
        c.fill();
      }
    }
    c.restore();
  }
}
