const holdDelay = 135;
const doubleTapDelay = 235;
const tapSlop = 18;
const doubleTapSlop = 48;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function bindExpeditionTouch({ canvas, stick, canvasPoint, active, tap, onTapTarget, unlockAudio }) {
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

  function start(contact) {
    const { x, y, width, height } = canvasPoint(contact.clientX, contact.clientY);
    const id = contact.identifier, right = x >= width / 2;
    const pointer = { x, y, right, moved: false, dashing: false, began: performance.now() };
    pointers.set(id, pointer);
    if (right) {
      pointer.timer = setTimeout(() => {
        pointer.dashing = true;
        input.dash = true;
      }, holdDelay);
    } else if (joystick === null) {
      const radius = stick.offsetWidth / 2;
      joystick = id;
      pointer.travel = radius * .76;
      stick.style.left = clamp(x - radius, 0, width / 2 - 2 * radius) + 'px';
      stick.style.top = clamp(y - radius, 0, height - 2 * radius) + 'px';
      stick.classList.add('active');
    }
  }

  function move(contact) {
    const pointer = pointers.get(contact.identifier);
    if (!pointer) return;
    const { x, y } = canvasPoint(contact.clientX, contact.clientY);
    const dx = x - pointer.x, dy = y - pointer.y;
    const distance = Math.hypot(dx, dy);
    if (distance > tapSlop) pointer.moved = true;
    if (contact.identifier !== joystick) return;
    const radius = Math.max(pointer.travel, distance, 1);
    const scale = distance < 5 ? 0 : 1 / radius;
    input.x = dx * scale;
    input.y = dy * scale;
    knob.style.transform = `translate(${input.x * 25}px,${input.y * 25}px)`;
  }

  function release(contact, cancelled) {
    const id = contact.identifier, pointer = pointers.get(id);
    if (!pointer) return;
    pointers.delete(id);
    clearTimeout(pointer.timer);
    if (id === joystick) stopStick();
    if (pointer.dashing) input.dash = [...pointers.values()].some(other => other.dashing);
    if (cancelled || pointer.moved || performance.now() - pointer.began >= holdDelay) return;
    const { x, y } = canvasPoint(contact.clientX, contact.clientY);
    if (Math.hypot(x - pointer.x, y - pointer.y) > tapSlop) return;
    if (onTapTarget(contact.clientX, contact.clientY)) clearTap();
    else openWaterTap(pointer);
  }
  // Keep following each finger on its original target, including drags across
  // the center of the canvas and browsers that cancel touch pointer events.
  const touchOptions = { passive: false };
  canvas.addEventListener('touchstart', event => {
    if (!active()) return;
    event.preventDefault();
    for (const contact of Array.from(event.changedTouches)) start(contact);
    unlockAudio();
  }, touchOptions);
  canvas.addEventListener('touchmove', event => {
    if (!pointers.size) return;
    if (event.cancelable) event.preventDefault();
    for (const contact of Array.from(event.changedTouches)) move(contact);
  }, touchOptions);
  for (const type of ['touchend', 'touchcancel']) {
    canvas.addEventListener(type, event => {
      if (!pointers.size) return;
      if (event.cancelable) event.preventDefault();
      for (const contact of Array.from(event.changedTouches)) release(contact, type === 'touchcancel');
    }, touchOptions);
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
