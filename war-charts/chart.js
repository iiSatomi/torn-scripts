/* A self-contained, exportable war graphic. All artwork is drawn locally. */
(function () {
  'use strict';

  const ink = '#f5fbff', muted = '#adbed2', rule = '#23394f';
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const amount = n => Math.abs(n) < 1e7 ? number.format(n) : compact.format(n);
  const finite = n => Number.isFinite(+n) ? +n : 0;
  const rgb = hex => hex.slice(1).match(/../g).map(c => parseInt(c, 16));
  const tint = (hex, a) => 'rgba(' + rgb(hex).join(',') + ',' + a + ')';
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) =>
    Math.round(v * (1 - t) + rgb(b)[i] * t).toString(16).padStart(2, '0')).join('');

  window.drawWarChart = function drawWarChart(canvas, options = {}) {
    const { kind = 'bars', title, subtitle, metric, series = [], note, demo } = options;
    const data = (options.data || []).map(d => ({
      label: String(d.label ?? ''), value: finite(d.value),
      secondary: d.secondary == null ? null : finite(d.secondary)
    }));
    const accent = /^#[a-f\d]{6}$/i.test(options.accent) ? options.accent : '#58d7ff';
    const [r, g, b] = rgb(accent);
    const color = .21 * r + .72 * g + .07 * b < 120 ? mix(accent, '#ffffff', .38) : accent;
    const contrast = r > b + 25 ? '#66d9ff' : '#ffb577';
    const row = data.length <= 6 ? 45 : data.length <= 12 ? 39 : 35;
    const empty = !data.length || (kind === 'donut' && data.every(d => d.value <= 0));
    const height = empty ? 360 : kind === 'line' ? 496 :
      kind === 'donut' ? Math.max(492, 248 + 34 * data.length) : 240 + data.length * row;
    const ctx = canvas.getContext('2d');
    canvas.width = 1600;
    canvas.height = height * 2;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.display = 'block';
    ctx.scale(2, 2);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', [demo ? 'Demo' : '', title, subtitle, metric,
      empty ? 'No data' : data.length + ' data points', note].filter(Boolean).join('. '));

    function text(str, x, y, size, fill, weight = 500, align = 'left', width = 740, spacing = 0) {
      str = String(str ?? '');
      ctx.font = weight + ' ' + size + 'px Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
      if (ctx.measureText(str).width > width) {
        const chars = Array.from(str.slice(0, 200));
        do { chars.pop(); str = chars.join('') + '…'; }
        while (chars.length && ctx.measureText(str).width > width);
      }
      ctx.fillStyle = fill;
      ctx.fillText(str, x, y);
    }
    function rect(x, y, w, h, fill, radius = 0) {
      ctx.fillStyle = fill;
      if (!radius) return ctx.fillRect(x, y, w, h);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
    }
    function gradient(x1, y1, x2, y2, ...stops) {
      const paint = ctx.createLinearGradient(x1, y1, x2, y2);
      stops.forEach((c, i) => paint.addColorStop(i / (stops.length - 1), c));
      return paint;
    }
    function poly(points, fill) {
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    function header() {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 800, 136);
      ctx.clip();
      rect(0, 0, 800, 136, gradient(0, 0, 0, 120, '#081628', '#183356', mix('#123050', color, .58)));
      // A deterministic aurora and ridgeline keep the downloaded graphic reproducible.
      for (let x = 335; x < 800; x += 2) {
        const h = 64 + 21 * Math.sin(x / 36) - 12 * Math.cos(x / 20);
        rect(x, 0, 2, h, gradient(x, 0, x - 20, h, tint(color, 0), tint(color, .06),
          tint(color, .2 + Math.sin(x * 13) * .05), tint(color, 0)));
      }
      for (let i = 1; i < 85; i++) {
        rect(350 + i * 83 % 450, (i * i * 17) % 79, i % 3 ? 1 : 1.6, 1, tint(ink, .5));
      }
      function mountain(x, y, w, brightness) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(w, w);
        ctx.globalAlpha = brightness;
        poly([-159,120,-60,39,-44,36,-30,19,-25,21,0,0,22,25,29,21,70,64,89,72,155,130],
          gradient(0, 0, 0, 103, mix(color, ink, .75), '#457398', '#122740'));
        poly([0,0,22,25,29,21,70,64,89,72,155,130,36,115,8,51,14,48,2,22,6,23],
          gradient(0, 0, 0, 96, '#487399', '#142e50', '#0c1d31'));
        poly([0,0,-25,21,-30,19,-44,36,-60,39,-107,78,-53,42,-62,54,-30,31,-41,48,-12,18,-18,31], '#c8e7f7');
        poly([-8,17,-33,55,-65,85,-19,55,-15,41,-5,37,0,11], '#40658b');
        poly([29,21,22,25,15,18,31,46,26,32,40,43], '#7fa4c3');
        poly([0,0,6,23,2,22,14,48,8,51,26,88,-1,53,5,47,-6,32], '#8bafcc');
        ctx.restore();
      }
      mountain(491, 59, .82, .7);
      mountain(567, 42, .83, .8);
      mountain(767, 58, 1, .85);
      mountain(650, 16, 1.25, 1);
      mountain(727, 72, .75, 1);
      mountain(537, 79, .76, 1);
      rect(0, 0, 800, 136, gradient(0, 43, 0, 136, '#09192a00', '#09192a44', '#0a1b2d'));
      rect(0, 0, 800, 136, gradient(350, 0, 627, 0, '#0a1b2d', '#0a1b2dbb', '#0a1b2d00'));
      // Six-armed Frostbite emblem.
      ctx.save();
      ctx.translate(42, 29);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -11);
        ctx.moveTo(-3, -9); ctx.lineTo(0, -6); ctx.lineTo(3, -9);
        ctx.stroke();
      }
      ctx.restore();
      text('FROSTBITE', 64, 30, 14, color, 700, 'left', 190, 2.6);
      if (demo) {
        rect(709, 17, 61, 24, '#112338', 5);
        text('DEMO', 740, 30, 12, '#ffcf8e', 700, 'center', 60, 1.2);
      }
      const heading = title || metric || 'War report';
      const size = String(heading).length > 31 ? 25 : String(heading).length > 23 ? 30 : 36;
      text(heading, 30, 73, size, ink, 700, 'left', 537, -.55);
      text(subtitle, 31, 108, 17, '#c9daeb', 500, 'left', 652);
      rect(30, 135, 740, 1, gradient(30, 0, 770, 0, tint(color, .7), '#304a63', '#1f3549'));
      ctx.restore();
    }
    function caption(str, x, align, limit) {
      text(String(str ?? '').toUpperCase(), x, 162, 12, muted, 700, align, limit, 1.4);
    }
    function bars() {
      caption('#', 43, 'center', 24);
      caption('Member', 72, 'left', 150);
      caption(metric, 770, 'right', 440);
      const peak = Math.max(...data.map(d => Math.abs(d.value)), .001);
      data.forEach(({ label, value }, i) => {
        const y = 183 + row * (i + .5);
        const width = Math.abs(value) / peak * 439;
        const lead = i === 0 && value > 0;
        const hue = value < 0 ? contrast : color;
        if (lead) rect(19, y - row / 2, 762, row, tint(color, .075), 7);
        text(i + 1, 43, y + 1, 14, lead ? color : muted, 700, 'center', 35);
        text(label, 72, y + 1, 17, ink, lead ? 700 : 500, 'left', 147);
        rect(233, y - 7, 439, 14, '#1b3046', 4);
        if (width) {
          rect(233, y - 7, width, 14, gradient(233, 0, 233 + width, 0,
            mix('#11436d', hue, lead ? .55 : .23), lead ? mix(hue, ink, .56) : hue), 4);
        }
        text(amount(value), 769, y + 1, 17, lead ? color : ink, 700, 'right', 90);
      });
    }
    function line() {
      const dual = data.some(d => d.secondary !== null);
      const values = data.flatMap(d => [d.value, d.secondary ?? 0]);
      const hi = Math.max(0, ...values), lo = Math.min(0, ...values);
      const target = (hi - lo || 4) / 4;
      const unit = 10 ** Math.floor(Math.log10(target));
      const ticks = values.every(Number.isInteger) ? [1, 2, 3, 4, 5, 6, 8, 10] : [1, 2, 2.5, 3, 4, 5, 6, 8, 10];
      let step = unit * (ticks.find(n => n * unit >= target) || 10);
      if (values.every(Number.isInteger)) step = Math.max(1, Math.ceil(step));
      const bottom = Math.floor(lo / step), top = hi || lo ? Math.ceil(hi / step) : 4;
      const x = i => data.length > 1 ? 87 + i / (data.length - 1) * 653 : 413;
      const y = v => 400 - 196 * (v / step - bottom) / (top - bottom);
      caption(metric, 30, 'left', dual ? 395 : 540);
      const legend = (x, name, fill) => {
        rect(x, 157, 10, 10, fill, 5);
        text(name, x + 17, 163, 14, ink, 600, 'left', 136);
      };
      if (dual || series[0]) legend(dual ? 460 : 621, series[0] || 'Outgoing', color);
      if (dual) legend(621, series[1] || 'Incoming', contrast);
      for (let i = bottom; i <= top; i++) {
        const v = i * step;
        rect(87, y(v), 653, 1, rule);
        text(amount(v), 70, y(v), 14, muted, 500, 'right', 63);
      }
      const maxLength = Math.max(...data.map(d => d.label.length));
      const labelCount = Math.min(data.length, maxLength > 12 ? 4 : maxLength > 7 ? 5 : 7);
      const stride = Math.floor((data.length - 1) / Math.max(1, labelCount - 1));
      const limit = labelCount === 1 ? 580 : Math.min(150, 653 * stride / (data.length - 1) - 8);
      for (let i = 0; i < labelCount; i++) {
        const idx = Math.round(i * (data.length - 1) / Math.max(1, labelCount - 1));
        const center = Math.max(limit / 2 + 12, Math.min(788 - limit / 2, x(idx)));
        text(data[idx].label, center, 422, 14, muted, 500, 'center', limit);
      }
      function plot(key, hue) {
        const path = new Path2D();
        data.forEach((d, i) => path.lineTo(x(i), y(d[key] || 0)));
        const shape = new Path2D(path);
        shape.lineTo(x(data.length - 1), y(0));
        shape.lineTo(x(0), y(0));
        shape.closePath();
        ctx.fillStyle = gradient(0, 204, 0, 400, tint(hue, .25), tint(hue, .01));
        ctx.fill(shape);
        ctx.lineWidth = data.length > 150 ? 1.6 : 2.8;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = hue;
        ctx.stroke(path);
        if (data.length <= 25) data.forEach((d, i) => {
          rect(x(i) - 4, y(d[key] || 0) - 4, 8, 8, hue, 4);
          rect(x(i) - 2, y(d[key] || 0) - 2, 4, 4, '#102135', 2);
        });
      }
      if (dual) plot('secondary', contrast);
      plot('value', color);
    }
    function donut() {
      const total = data.reduce((s, d) => s + Math.max(0, d.value), 0);
      const others = ['#a39aff', '#4fd0ae', '#ef82ab', '#5689d4', '#efd36f', '#a8bfd3', '#ed7854', '#99cc63'];
      const colors = [color, contrast, ...others.filter(hex => {
        const base = rgb(color);
        return Math.hypot(...rgb(hex).map((v, i) => v - base[i])) > 65;
      })];
      const cy = 136 + (height - 181) / 2;
      const cx = 173, tau = 2 * Math.PI;
      let start = -Math.PI / 2;
      caption('Breakdown', 348, 'left', 217);
      caption('Count', 671, 'right', 80);
      caption('Share', 770, 'right', 80);
      data.forEach(({ value, label }, i) => {
        const hue = colors[i % colors.length];
        const share = Math.max(0, value) / total;
        const arc = tau * share;
        const gap = share === 1 ? 0 : Math.min(.015, arc * .12);
        if (arc) {
          ctx.beginPath();
          ctx.arc(cx, cy, 105, start + gap, start + arc - gap);
          ctx.strokeStyle = hue;
          ctx.lineWidth = 29;
          ctx.stroke();
        }
        start += arc;
        const y = 186 + (height - 238) * (i + .5) / data.length;
        rect(348, y - 6, 12, 12, hue, 3);
        text(label, 373, y + 1, 16, ink, 500, 'left', 184);
        text(amount(value), 671, y + 1, 16, ink, 700, 'right', 103);
        text((share > 0 && share < .001 ? '<0.1' : +(share * 100).toFixed(1)) + '%',
          770, y + 1, 15, muted, 500, 'right', 90);
      });
      text(amount(total), cx, cy - 9, amount(total).length > 7 ? 23 : 34, ink, 700, 'center', 165);
      text(metric || 'Total', cx, cy + 23, 14, muted, 600, 'center', 156);
    }

    rect(0, 0, 800, height, gradient(0, 136, 0, height, '#0a1b2d', '#06111f'));
    header();
    if (empty) text('No data for this selection', 400, 222, 18, muted, 600, 'center');
    else if (kind === 'line') line();
    else if (kind === 'donut') donut();
    else bars();
    rect(30, height - 45, 740, 1, rule);
    text(note, 30, height - 21, 14, muted, 500, 'left', 735);
  };
})();
