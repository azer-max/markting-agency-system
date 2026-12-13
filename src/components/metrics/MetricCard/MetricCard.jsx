import { TrendingDown, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Sparkline } from "@/components/charts/Sparkline/Sparkline";
import { cx } from "@/utils/classNames";
import "./MetricCard.css";

export function MetricCard({ label, value, icon: Icon, tone = "primary", hint, delta, trend, to, alert }) {
  const good = delta ? (delta.positiveIsGood ?? true) === delta.value >= 0 : true;
  const body = (
    <>
      <div className="metric__top">
        <span className="metric__label">{label}</span>
        {Icon && <Icon size={14} className="metric__icon" aria-hidden />}
      </div>
      <div className="metric__value-row">
        <span className="metric__value">{value}</span>
        {trend && trend.length > 1 && <Sparkline values={trend} tone={tone} />}
      </div>
      <div className="metric__foot">
        {delta && (
          <span className={cx("metric__delta", good ? "metric__delta--good" : "metric__delta--bad")}>
            {delta.value >= 0 ? <TrendingUp size={12} aria-hidden /> : <TrendingDown size={12} aria-hidden />}
            {delta.value >= 0 ? "+" : ""}
            {delta.value.toFixed(0)}%{delta.label && <span className="subtle"> {delta.label}</span>}
          </span>
        )}
        {hint && <span className="metric__hint">{hint}</span>}
      </div>
    </>
  );
  const className = cx("metric", alert && "metric--alert", to && "metric--link");
  return to ? (
    <Link to={to} className={className} data-tone={tone}>
      {body}
    </Link>
  ) : (
    <div className={className} data-tone={tone}>
      {body}
    </div>
  );
}

export function MetricGrid({ children, columns = 5 }) {
  return <div className={`metric-grid metric-grid--${columns}`}>{children}</div>;
}
