import { memo, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const tau = Math.PI * 2;
const sphere = Array.from({ length: 76 }, (_, j) => {
  const lat = (j / 75 - 0.5) * Math.PI;
  const radius = Math.cos(lat);
  return { radius, y: Math.sin(lat), count: Math.ceil(radius * 138) };
});
export default memo(function Horizon() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const angle = useRef(0);
  const [paused, setPaused] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let frame = 0,
      last = 0,
      tilt = 0;
    function paint(c: CanvasRenderingContext2D) {
      const w = el.clientWidth,
        h = el.clientHeight;
      const scale = Math.min(devicePixelRatio, 2);
      if (
        el.width !== Math.round(w * scale) ||
        el.height !== Math.round(h * scale)
      ) {
        el.width = Math.round(w * scale);
        el.height = Math.round(h * scale);
      }
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.clearRect(0, 0, w, h);
      const R = Math.min(h * 0.395, w * 0.184);
      c.translate(w * 0.5, h * 0.5);
      c.scale(R / 100, R / 100);
      c.rotate(-0.25 + tilt);
      function arc(
        r: number,
        color: string,
        width: number,
        start = 0,
        end = tau,
        ratio = 1,
      ) {
        c.beginPath();
        c.ellipse(0, 0, r, r * ratio, 0, start, end);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      }
      function orbit(front: boolean) {
        const a = front ? 0 : Math.PI;
        for (const r of [143, 162, 165, 208, 266]) {
          arc(r, "#f1c77866", 0.8, a, a + Math.PI, 0.22);
          const t = (angle.current * 2 + 10 * r) % tau;
          if (t < Math.PI === front) {
            c.save();
            c.translate(r * Math.cos(t), r * 0.22 * Math.sin(t));
            c.shadowColor = "#ffd27a";
            c.shadowBlur = 12;
            arc(2, "#fff3ca", 3);
            c.restore();
          }
        }
      }
      orbit(false);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, 101);
      glow.addColorStop(0, "#0f0b06");
      glow.addColorStop(0.8, "#53330c");
      glow.addColorStop(0.97, "#ce8622");
      glow.addColorStop(1, "#ffe3a1");
      c.beginPath();
      c.arc(0, 0, 100, 0, tau);
      c.fillStyle = glow;
      c.fill();
      const colors = c.createLinearGradient(-90, -45, 85, 20);
      colors.addColorStop(0, "#ffd27a");
      colors.addColorStop(0.5, "#fff0be");
      colors.addColorStop(1, "#efaa44");
      c.fillStyle = colors;
      for (const { radius, y, count } of sphere) {
        for (let i = 0; i < count; i++) {
          const a = (tau * i) / count + angle.current;
          const x = radius * Math.cos(a),
            z = radius * Math.sin(a);
          const depth = z * 0.96 - y * 0.28;
          if (depth < 0) continue;
          const band =
            Math.sin(a * 5 + y * 7 + Math.sin(7 * y + 2 * a) * 2) +
            Math.cos(a * 4 - 12 * y);
          c.globalAlpha = 0.35 + 0.6 * (1 - depth) + 0.05 * band;
          const size = band > 0.2 ? 1.95 : 1;
          c.fillRect(x * 100, (y * 0.96 + z * 0.28) * 100, size, size);
        }
      }
      c.globalAlpha = 1;
      arc(100, "#fff7ce", 1);
      arc(109, "#f2c46977", 0.6);
      for (let i = 0; i < 60; i++)
        arc(
          114,
          "#ffdb9199",
          i % 5 === 0 ? 5 : 1,
          (i * tau) / 60,
          (i * tau) / 60 + 0.009,
        );
      orbit(true);
    }
    function loop(now: number) {
      if (now - last > 42) {
        angle.current += Math.min(now - last, 80) * 0.00031;
        paint(ctx!);
        last = now;
      }
      frame = requestAnimationFrame(loop);
    }
    function move(e: PointerEvent) {
      if (paused) return;
      const rect = el.getBoundingClientRect();
      tilt = ((e.clientY - rect.top) / rect.height - 0.5) * 0.65;
      angle.current += e.movementX * 0.006;
    }
    const observer = new ResizeObserver(() => paint(ctx));
    observer.observe(el);
    el.addEventListener("pointermove", move);
    if (!paused) frame = requestAnimationFrame(loop);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
    };
  }, [paused]);
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" />
      <button
        className="motion"
        aria-label={paused ? "Animer le globe" : "Mettre le globe en pause"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </>
  );
});
