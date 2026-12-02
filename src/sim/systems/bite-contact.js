import { FORMS } from '../../data/forms.js';
import { TUNING as T } from '../../data/tuning.js';
import { SPECIES } from '../../data/species.js';

// The upright feeding cel is wider and taller than the radius used to swim
// through terrain. Food size, terrain clearance and the visual-only growth
// animation deliberately keep their own dimensions.
export function touchesBody(player, target) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const spec = SPECIES[target.kind];
  const size = spec?.size;
  const radius = target.r ?? 0;
  const form = FORMS[player.form];
  // Ordinary fish art is fitted to its longer axis. Habitat and boss callers
  // can instead pass a small disc on their own visible outline.
  const halfLong = size ? radius * (target.kind === 'manta' ? 1.6 : target.kind === 'guard' ? 1.225 : 1.4) : radius;
  const longest = size ? Math.max(size.w, size.h) : 1;
  const rx = player.r * T.feel.bodyHalfWidth * (form?.bodyX ?? 1) + (size ? halfLong * size.w / longest : radius);
  const ry = player.r * T.feel.bodyHalfHeight * (form?.bodyY ?? 1) + (size ? halfLong * size.h / longest : radius);
  const x = dx / rx, y = (dy + player.r * T.feel.bodyLift) / ry;
  if (x*x + y*y <= 1) return true;

  // Test the segment travelled by both bodies during the same simulation tick.
  // A respawn, gate jump or wrap resets the segment rather than hitting a trail.
  const px = player.x - (player.prevX ?? player.x), py = player.y - (player.prevY ?? player.y);
  const tx = target.x - (target.prevX ?? target.x), ty = target.y - (target.prevY ?? target.y);
  const limit = T.feel.maxContactStep ** 2;
  if (px*px + py*py > limit || tx*tx + ty*ty > limit) return false;
  const vx = (tx - px) / rx, vy = (ty - py) / ry;
  const speed2 = vx*vx + vy*vy;
  if (!speed2) return false;
  const t = Math.min(1, Math.max(0, (x*vx + y*vy) / speed2));
  return (x - t*vx)**2 + (y - t*vy)**2 <= 1;
}
