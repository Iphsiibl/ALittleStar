window.bindSkyControls = function bindSkyControls(canvas, api) {
  "use strict";

  const pointers = new Map();
  let dragging = false;
  let saveTimer;

  function position(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function begin() {
    clearTimeout(saveTimer);
    api.stop();
    api.hover(null, null);
  }

  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!pointers.size) api.save();
    }, 180);
  }

  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, position(event));
    begin();
    // 双指操作后，最后一根手指抬起时也不能触发选星。
    dragging = pointers.size > 1;
    canvas.style.cursor = "grabbing";
  });

  function move(event, point) {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if (!pointers.size && !event.buttons && event.pointerType !== "touch") {
        api.hover(point.x, point.y);
      }
      return;
    }
    const dx = point.x - previous.x, dy = point.y - previous.y;
    if (!dx && !dy) return;
    // 保持按下时的原点，直至累计位移超过轻触容差。
    if (!dragging && Math.hypot(dx, dy) < (event.pointerType === "touch" ? 8 : 4)) return;
    dragging = true;
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      api.pan(dx, dy);
    } else if (pointers.size === 2) {
      // 先平移双指中点，再以新中点为锚点缩放。
      const [a, b] = pointers.values();
      const other = a === point ? b : a;
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(point.x - other.x, point.y - other.y);
      api.pan(dx / 2, dy / 2);
      if (Math.min(before, after) > 4) {
        api.zoom(after / before, (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    }
  }

  canvas.addEventListener("pointermove", event => move(event, position(event)));
  canvas.addEventListener("pointerleave", () => api.hover(null, null));

  function finish(event) {
    if (!pointers.has(event.pointerId)) return;
    const released = event.type === "pointerup";
    const point = released && position(event);
    if (released) move(event, point);
    pointers.delete(event.pointerId);
    if (pointers.size) return;
    canvas.style.cursor = "";
    if (released && !dragging) api.pick(point.x, point.y);
    api.save();
  }

  // 浏览器会在 pointerup 或 pointercancel 后自动释放指针捕获。
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
  canvas.addEventListener("lostpointercapture", finish);
  window.addEventListener("blur", () => {
    api.hover(null, null);
    if (!pointers.size) return;
    pointers.clear();
    canvas.style.cursor = "";
    api.save();
  });

  canvas.addEventListener("wheel", event => {
    if (!event.deltaY) return;
    event.preventDefault();
    if (pointers.size) dragging = true;
    begin();
    const { x, y } = position(event);
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const delta = Math.max(-300, Math.min(300, event.deltaY * unit));
    api.zoom(Math.exp(-delta * 0.002), x, y);
    saveSoon();
  }, { passive: false });

  window.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.isContentEditable || event.target.closest?.("input, select, textarea, button, a") ||
        document.querySelector("dialog[open]")) return;

    const step = event.shiftKey ? 100 : 36;
    const zoom = factor => api.zoom(factor, canvas.clientWidth / 2, canvas.clientHeight / 2);
    let action;
    switch (event.key.toLowerCase()) {
      case "arrowleft": action = () => api.pan(step, 0); break;
      case "arrowright": action = () => api.pan(-step, 0); break;
      case "arrowup": action = () => api.pan(0, step); break;
      case "arrowdown": action = () => api.pan(0, -step); break;
      case "+": case "=": action = () => zoom(1.2); break;
      case "-": case "_": action = () => zoom(1 / 1.2); break;
      case "r": action = () => api.reset(); break;
      default: return;
    }
    event.preventDefault();
    if (pointers.size) dragging = true;
    begin();
    action();
    saveSoon();
  });
};
