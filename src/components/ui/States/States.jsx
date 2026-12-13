import { Component } from "react";
import { AlertTriangle, Inbox, Lock } from "lucide-react";
import { Button } from "../Button/Button";
import "./States.css";

export function EmptyState({ icon: Icon = Inbox, title, description, action, compact }) {
  return (
    <div className={`state ${compact ? "state--compact" : ""}`} role="status">
      <span className="state__icon">
        <Icon size={compact ? 16 : 20} aria-hidden />
      </span>
      <p className="state__title">{title}</p>
      {description && <p className="state__description">{description}</p>}
      {action && <div className="state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", description, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <span className="state__icon">
        <AlertTriangle size={20} aria-hidden />
      </span>
      <p className="state__title">{title}</p>
      {description && <p className="state__description">{description}</p>}
      {onRetry && (
        <div className="state__action">
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
    </div>
  );
}

export function AccessDenied({ description = "Your role doesn't include access to this area. Ask an owner to grant the permission." }) {
  return <EmptyState icon={Lock} title="Restricted area" description={description} />;
}

export function Skeleton({ height = 14, width = "100%", radius }) {
  return <span className="skeleton" style={{ height, width, borderRadius: radius }} aria-hidden />;
}

export function LoadingState({ rows = 6 }) {
  return (
    <div className="state-loading" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={i === 0 ? 22 : 14} width={i === 0 ? "40%" : `${90 - ((i * 13) % 35)}%`} />
      ))}
    </div>
  );
}

/** Per-screen error boundary so one failing module never takes down the shell. */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[ui]", error, info.componentStack);
  }

  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (this.state.error) {
      return <ErrorState description={this.state.error.message} onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}
