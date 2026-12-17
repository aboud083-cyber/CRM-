import { memo } from "react";
function noise(i: number) {
  const n = Math.sin(i * 84.62) * 9675;
  return n - Math.floor(n);
}
export default memo(function Horizon() {
  return (
    <svg
      className="horizon"
      viewBox="0 0 1100 220"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sky" cx="70%" cy="78%" r="66%">
          {[
            "#ffcc7b",
            "#ff8169",
            "#cf5380",
            "#77378b",
            "#352566",
            "#211b40",
          ].map((c, i) => (
            <stop key={c} offset={i / 5} stopColor={c} />
          ))}
        </radialGradient>
        <linearGradient id="veil">
          <stop stopColor="#211b40" />
          <stop offset="1" stopColor="#211b40" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fffac6" />
          <stop offset="1" stopColor="#ff9a63" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H1100V220H0Z" />
      {Array.from({ length: 112 }, (_, i) => (
        <circle
          key={i}
          cx={noise(i) * 1100}
          cy={noise(i + 120) * 135}
          r={noise(i + 42) * 1.1}
          fill="#ffffff85"
        />
      ))}
      <circle cx="770" cy="122" r="56" fill="url(#sun)" />
      {[72, 94, 121].map((r) => (
        <circle
          key={r}
          cx="770"
          cy="122"
          r={r}
          stroke="#fff4cc30"
          fill="none"
        />
      ))}
      {["#af487b", "#833676", "#55276b", "#351c51", "#201635", "#121022"].map(
        (fill, k) => {
          const points = Array.from({ length: 551 }, (_, i) => {
            const x = i * 2,
              y =
                153 +
                k * 16 -
                Math.abs(x - 770) * (0.23 + 0.04 * Math.sin(k)) +
                Math.sin(x / 44 + k * 3) * 16 +
                Math.sin(x / 15 + k) * 5 +
                noise(i + k) * 4;
            return (
              x +
              "," +
              (y -
                (k >= 3
                  ? noise(i + 45) * Math.min(24, Math.abs(x - 770) / 13)
                  : 0))
            );
          });
          return (
            <polygon
              key={k}
              points={"0,220 " + points.join(" ") + " 1100,220"}
              fill={fill}
            />
          );
        },
      )}
      <path fill="url(#veil)" d="M0 0H690V220H0Z" />
      <path
        stroke="#211738"
        strokeWidth="2"
        fill="none"
        d="M876 61q8 0 11 5q2-6 10-9m-45 21q4 0 7 3q2-5 7-6m38-28q4 0 6 3q2-4 7-6"
      />
    </svg>
  );
});
