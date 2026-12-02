const holdDelay = 135;
const doubleTapDelay = 235;
const tapSlop = 18;
const doubleTapSlop = 48;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function bindExpeditionTouch({ canvas, stick, active, tap, onTapTarget, unlockAudio }) {
  const knob = stick.firstElementChild;
  const pointers = new Map();
  let joystick = null, pendingTap = null;
  const input = { x: 0, y: 0, dash: false };

  function clearTap() {
    clearTimeout(pendingTap?.timer);
    pendingTap = null;
  }

  function stopStick() {
    joystick = null;
    input.x = input.y = 0;
    stick.classList.remove('active');
    stick.style.left = stick.style.top = knob.style.transform = '';
  }

  function openWaterTap(pointer) {
    const previous = pendingTap;
    clearTap();
    if (previous) {
      if (Math.hypot(previous.x - pointer.x, previous.y - pointer.y) <= doubleTapSlop) {
        tap('sing');
        return;
      }
      if (previous.right) tap('bite');
    }
    pendingTap = { x: pointer.x, y: pointer.y, right: pointer.right, timer: setTimeout(() => {
      if (pendingTap.right) tap('bite');
      pendingTap = null;
    }, doubleTapDelay) };
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !active()) return;
    const box = canvas.getBoundingClientRect();
    const { clientX: x, clientY: y, pointerId: id } = event;
    const right = x >= box.left + box.width / 2;
    const pointer = { x, y, right, moved: false, dashing: false, began: performance.now() };
    pointers.set(id, pointer);
    canvas.setPointerCapture(id);
    event.preventDefault();
    unlockAudio();
    if (right) {
      pointer.timer = setTimeout(() => {
        pointer.dashing = true;
        input.dash = true;
      }, holdDelay);
    } else if (joystick === null) {
      const radius = stick.offsetWidth / 2;
      joystick = id;
      stick.style.left = clamp(x - box.left - radius, 0, box.width / 2 - 2 * radius) + 'px';
      stick.style.top = clamp(y - box.top - radius, 0, box.height - 2 * radius) + 'px';
      stick.classList.add('active');
    }
  });

  canvas.addEventListener('pointermove', event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    const distance = Math.hypot(dx, dy);
    if (distance > tapSlop) pointer.moved = true;
    if (event.pointerId !== joystick || (!pointer.moved && distance < 5)) return;
    const radius = Math.max(stick.offsetWidth * .38, distance);
    input.x = dx / radius;
    input.y = dy / radius;
    knob.style.transform = `translate(${input.x * 25}px,${input.y * 25}px)`;
  });

  function release(event) {
    const id = event.pointerId, pointer = pointers.get(id);
    if (!pointer) return;
    pointers.delete(id);
    clearTimeout(pointer.timer);
    if (id === joystick) stopStick();
    if (pointer.dashing) input.dash = [...pointers.values()].some(other => other.dashing);
    if (event.type !== 'pointerup' || pointer.moved || performance.now() - pointer.began >= holdDelay ||
        Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > tapSlop) return;
    if (onTapTarget(event.clientX, event.clientY)) clearTap();
    else openWaterTap(pointer);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, release);
  }

  return {
    input,
    clear() {
      for (const pointer of pointers.values()) clearTimeout(pointer.timer);
      pointers.clear();
      clearTap();
      stopStick();
      input.dash = false;
    },
  };
}
