import "./Sparkline.css";

export function Sparkline({ values, tone = "primary", width = 72, height = 24 }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const step = width / (values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - ((v - min) / range) * (height - 4)).toFixed(1)}`);
  return (
    <svg className="sparkline" data-tone={tone} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline className="sparkline__area" points={`0,${height} ${points.join(" ")} ${width},${height}`} />
      <polyline className="sparkline__line" points={points.join(" ")} />
    </svg>
  );
}
