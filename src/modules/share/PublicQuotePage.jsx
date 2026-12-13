import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, MessageSquareWarning, ShieldCheck, X } from "lucide-react";
import { QUOTE_STATUSES } from "@/config/statuses";
import { useCollection } from "@/hooks/useData";
import { errorMessage } from "@/lib/errors";
import { setPageTitle } from "@/lib/theme";
import { respondToQuote } from "@/services/finance.service";
import { formatDate, formatDateTime, toDayKey } from "@/utils/date";
import { FinanceDocument } from "@/components/finance/FinanceDocument/FinanceDocument";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button } from "@/components/ui/Button/Button";
import { Field, Textarea } from "@/components/ui/Field/Field";
import { EmptyState } from "@/components/ui/States/States";
import "./PublicQuotePage.css";

const AWAITING = ["SENT", "CHANGES_REQUESTED"];
const ACTIONS = {
  APPROVED: { label: "Approve quote", icon: Check, variant: "primary" },
  CHANGES_REQUESTED: { label: "Request changes", icon: MessageSquareWarning, variant: "secondary" },
  REJECTED: { label: "Decline", icon: X, variant: "ghost" },
};

/**
 * Client-facing quote opened from the share link. Runs without an internal session:
 * the unguessable token is the only credential, and only this quote and its client are rendered.
 */
export default function PublicQuotePage() {
  const { token } = useParams();
  const quotes = useCollection("quotes");
  const clients = useCollection("clients");
  const quote = quotes.find((q) => q.shareToken === token && q.status !== "DRAFT");
  const client = quote ? clients.find((c) => c.id === quote.clientId) : null;
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => setPageTitle(quote ? `Quote ${quote.number}` : "Quote"), [quote]);

  if (!quote) {
    return (
      <main className="public-quote">
        <EmptyState title="This link is invalid or has expired" description="Please contact your account manager for an updated quote." />
      </main>
    );
  }

  const expired = Boolean(quote.validUntil) && toDayKey(new Date()) > toDayKey(quote.validUntil);
  const awaiting = AWAITING.includes(quote.status) && !expired;
  const respond = (action) => {
    setError("");
    setSent(false);
    try {
      respondToQuote(token, action, note);
      setNote("");
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <main className="public-quote">
      <FinanceDocument
        kind="Quote"
        number={quote.number}
        title={quote.title}
        client={client}
        items={quote.items}
        notes={quote.notes}
        meta={[
          { label: "Issued", value: formatDate(quote.issueDate) },
          { label: "Valid until", value: quote.validUntil ? formatDate(quote.validUntil) : "—" },
          { label: "Status", value: <StatusBadge map={QUOTE_STATUSES} value={quote.status} /> },
        ]}
      />

      <section className="public-quote__respond" aria-labelledby="respond-title">
        {awaiting ? (
          <>
            <h2 id="respond-title">Your decision</h2>
            {quote.status === "CHANGES_REQUESTED" && quote.clientResponse && (
              <p className="subtle">You requested changes on {formatDateTime(quote.clientResponse.at)}. You can still respond to this version.</p>
            )}
            <Field label="Note to the agency (required to request changes or decline)">
              {(id) => <Textarea id={id} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}
            </Field>
            {sent && (
              <p className="text-success" role="status">
                Thank you — your account manager has been notified and will send a revised quote.
              </p>
            )}
            {error && (
              <p className="text-danger" role="alert">
                {error}
              </p>
            )}
            <div className="public-quote__actions">
              {Object.entries(ACTIONS).map(([action, a]) => (
                <Button key={action} variant={a.variant} icon={a.icon} onClick={() => respond(action)}>
                  {a.label}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <div className="public-quote__done" role="status">
            <StatusBadge map={QUOTE_STATUSES} value={quote.status} />
            <p>
              {expired && AWAITING.includes(quote.status)
                ? "This quote has expired. Please ask your account manager for an updated quote."
                : quote.clientResponse
                  ? `Response received on ${formatDateTime(quote.clientResponse.at)}. Thank you — your account manager has been notified.`
                  : "This quote is no longer awaiting a response."}
            </p>
          </div>
        )}
        <p className="public-quote__secure">
          <ShieldCheck size={13} aria-hidden /> Private link — only people with this link can view this quote.
        </p>
      </section>
    </main>
  );
}
