import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Activity, Copy, ExternalLink, FileOutput, MessageSquareQuote, Receipt, Send } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { QUOTE_STATUSES } from "@/config/statuses";
import { useAction } from "@/hooks/useAction";
import { useActivityLogs, useEntity, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useIsClientVisible } from "@/hooks/useScopedData";
import { toast } from "@/lib/realtime/eventBus";
import { convertQuoteToInvoice, sendQuote } from "@/services/finance.service";
import { formatDate, formatDateTime } from "@/utils/date";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { FinanceDocument } from "@/components/finance/FinanceDocument/FinanceDocument";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import "./QuoteDetailPage.css";

const RESPONSE_TONE = { APPROVED: "success", CHANGES_REQUESTED: "warning", REJECTED: "danger" };

export default function QuoteDetailPage() {
  const { quoteId } = useParams();
  const navigate = useNavigate();
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const quote = useEntity("quotes", quoteId);
  const visible = useIsClientVisible(quote?.clientId);
  const { client, employee } = useLookups();
  const logs = useActivityLogs();
  const quoteLogs = useMemo(() => logs.filter((l) => l.entityId === quoteId), [logs, quoteId]);

  if (!quote) return <EmptyState title="Quote not found" description="It may have been deleted or the link is incorrect." />;
  if (!visible) return <AccessDenied description="This quote belongs to a client outside your accounts." />;

  const shareUrl = `${window.location.origin}/share/quote/${quote.shareToken}`;
  const shared = quote.status !== "DRAFT";
  const copyLink = () => navigator.clipboard?.writeText(shareUrl).then(() => toast("Client link copied", "success"));
  const convert = () => {
    const result = run(() => convertQuoteToInvoice(user.id, quote.id), "Invoice created from quote");
    if (result.ok) navigate(`/invoices/${result.value.id}`);
  };

  return (
    <div className="page">
      <PageHeader
        title={quote.title}
        breadcrumbs={[{ label: "Quotes", to: "/quotes" }, { label: quote.number }]}
        description={
          <span className="quote-detail__meta">
            <Link to={`/clients/${quote.clientId}`}>{client.get(quote.clientId)?.companyName}</Link>
            <span>·</span>
            <span>by {employee.get(quote.createdById)?.name}</span>
            <StatusBadge map={QUOTE_STATUSES} value={quote.status} />
          </span>
        }
        actions={
          <>
            {can(P.QUOTES_MANAGE) && ["DRAFT", "CHANGES_REQUESTED"].includes(quote.status) && (
              <Button variant="primary" icon={Send} onClick={() => run(() => sendQuote(user.id, quote.id), "Quote sent to client")}>
                {quote.status === "DRAFT" ? "Send to client" : "Resend revised quote"}
              </Button>
            )}
            {can(P.INVOICES_MANAGE) && quote.status === "APPROVED" && (
              <Button variant="primary" icon={FileOutput} onClick={convert}>
                Convert to invoice
              </Button>
            )}
            {quote.invoiceId && (
              <ButtonLink icon={Receipt} to={`/invoices/${quote.invoiceId}`}>
                View invoice
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="layout-grid">
        <div className="span-8">
          <FinanceDocument
            kind="Quote"
            number={quote.number}
            title={quote.title}
            client={client.get(quote.clientId)}
            items={quote.items}
            notes={quote.notes}
            meta={[
              { label: "Issued", value: formatDate(quote.issueDate) },
              { label: "Valid until", value: quote.validUntil ? formatDate(quote.validUntil) : "—" },
            ]}
          />
        </div>
        <div className="span-4 stack">
          <Panel title="Client link" subtitle={shared ? "The client can approve, reject or request changes" : "Available once the quote is sent"} icon={ExternalLink}>
            <div className="quote-detail__share">
              <Input value={shared ? shareUrl : "—"} readOnly aria-label="Shareable quote link" onFocus={(e) => e.target.select()} />
              <Button icon={Copy} disabled={!shared} onClick={copyLink}>
                Copy
              </Button>
            </div>
            {shared && (
              <a className="quote-detail__preview" href={shareUrl} target="_blank" rel="noreferrer">
                Open client view <ExternalLink size={12} aria-hidden />
              </a>
            )}
          </Panel>
          <Panel title="Client response" icon={MessageSquareQuote}>
            {quote.clientResponse ? (
              <div className="quote-detail__response" data-tone={RESPONSE_TONE[quote.clientResponse.action]}>
                <StatusBadge map={QUOTE_STATUSES} value={quote.clientResponse.action} />
                {quote.clientResponse.note && <p>“{quote.clientResponse.note}”</p>}
                <span className="subtle">{formatDateTime(quote.clientResponse.at)}</span>
              </div>
            ) : (
              <p className="subtle">{shared ? "Waiting for the client." : "Not sent yet."}</p>
            )}
          </Panel>
          {can(P.ACTIVITY_VIEW) && (
            <Panel title="History" icon={Activity}>
              <ActivityTimeline logs={quoteLogs} emptyTitle="No activity yet" />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
