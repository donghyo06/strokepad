// The drawing surface at the top of the home page: drag to draw a line whose width
// follows pressure, the thing StrokePad passes on to the Mac. A pen's real pressure is
// used when the browser reports it (Apple Pencil in Safari, a pen tablet on a Mac).
// A mouse or a finger has none, so slow movement stands in for a heavy hand.
(function () {
  "use strict";

  var canvas = document.getElementById("surface");
  var text = document.getElementById("surface-text");
  var note = document.getElementById("surface-note");
  var clear = document.getElementById("surface-clear");
  var hint = document.getElementById("draw-hint");   // the moving "draw here" invitation, if the page has one
  if (!canvas || !canvas.getContext) return;

  var context = canvas.getContext("2d");
  var scale = 1;
  var strokes = [];        // finished and current strokes, kept so a resize can redraw them
  var current = null;
  var MIN_WIDTH = 1.5;
  var MAX_WIDTH = 30;

  function resize() {
    var box = canvas.getBoundingClientRect();
    scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    redraw();
  }

  function paint() {
    // The icon's lime, light where the stroke starts on the left and deeper to the right.
    var gradient = context.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, "#F6FFA6");
    gradient.addColorStop(0.55, "#D6FA4B");
    gradient.addColorStop(1, "#AEEB12");
    return gradient;
  }

  // One piece of a stroke: a line whose width goes from one reading to the next.
  function segment(a, b) {
    var steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 1.5));
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var width = a.w + (b.w - a.w) * t;
      context.beginPath();
      context.arc((a.x + (b.x - a.x) * t) * scale, (a.y + (b.y - a.y) * t) * scale, (width / 2) * scale, 0, 6.2832);
      context.fill();
    }
  }

  function redraw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = paint();
    strokes.forEach(function (points) {
      for (var i = 1; i < points.length; i++) segment(points[i - 1], points[i]);
    });
  }

  function pressureOf(event, previous) {
    if (event.pointerType === "pen" && event.pressure > 0) return event.pressure;
    // No real pressure: slower is heavier, eased so the width does not jitter.
    var last = previous || { x: event.offsetX, y: event.offsetY, time: event.timeStamp - 16, p: 0.15 };
    var elapsed = Math.max(event.timeStamp - last.time, 1);
    var speed = Math.hypot(event.offsetX - last.x, event.offsetY - last.y) / elapsed;   // px per ms
    var target = Math.max(0.08, Math.min(1, 1.05 - speed * 0.55));
    return last.p + (target - last.p) * 0.18;
  }

  function add(event) {
    var previous = current[current.length - 1];
    var pressure = pressureOf(event, previous);
    var point = {
      x: event.offsetX,
      y: event.offsetY,
      p: pressure,
      w: MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * Math.pow(pressure, 1.6),
      time: event.timeStamp
    };
    current.push(point);
    if (previous) segment(previous, point);
    text.textContent = note.dataset.label + " " + Math.round(pressure * 100) + "%";
  }

  canvas.addEventListener("pointerdown", function (event) {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    current = [];
    strokes.push(current);
    context.fillStyle = paint();
    add(event);
    clear.hidden = false;
    if (hint) hint.classList.add("is-used");   // the visitor is drawing: the invitation has done its job
  });

  canvas.addEventListener("pointermove", function (event) {
    if (!current) return;
    var events = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
    if (!events.length) events = [event];
    events.forEach(add);
  });

  function end(event) {
    if (!current) return;
    var wasMouse = event.pointerType === "mouse";
    current = null;
    text.textContent = wasMouse ? note.dataset.mouse : note.dataset.hint;
  }

  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  // A finger may still scroll the page (touch-action: pan-y), but a pencil always draws.
  canvas.addEventListener("touchstart", function (event) {
    var touch = event.changedTouches[0];
    if (touch && touch.touchType === "stylus") event.preventDefault();
  }, { passive: false });

  clear.addEventListener("click", function () {
    strokes = [];
    redraw();
    clear.hidden = true;
    text.textContent = note.dataset.hint;
    if (hint) hint.classList.remove("is-used");
  });

  window.addEventListener("resize", resize);
  resize();
})();
