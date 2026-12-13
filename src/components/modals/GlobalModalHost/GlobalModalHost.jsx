import { globalModals, useGlobalModal } from "@/lib/ui/globalModals";
import { CommandPalette } from "@/components/command/CommandPalette/CommandPalette";
import { CreateCampaignModal } from "../CreateCampaignModal/CreateCampaignModal";
import { CreateClientModal } from "../CreateClientModal/CreateClientModal";
import { CreateInvoiceModal } from "../CreateInvoiceModal/CreateInvoiceModal";
import { CreateProjectModal } from "../CreateProjectModal/CreateProjectModal";
import { CreateQuoteModal } from "../CreateQuoteModal/CreateQuoteModal";
import { CreateTaskModal } from "../CreateTaskModal/CreateTaskModal";
import { RequestLeaveModal } from "../RequestLeaveModal/RequestLeaveModal";
import { ScheduleMeetingModal } from "../ScheduleMeetingModal/ScheduleMeetingModal";

/** Renders whichever global dialog is open (header Create menu, ⌘K, page actions). */
export function GlobalModalHost() {
  const modal = useGlobalModal();
  const close = globalModals.close;
  if (!modal) return null;

  switch (modal.kind) {
    case "commandPalette":
      return <CommandPalette onClose={close} />;
    case "createTask":
      return <CreateTaskModal onClose={close} defaults={modal.defaults} />;
    case "scheduleMeeting":
      return <ScheduleMeetingModal onClose={close} defaults={modal.defaults} />;
    case "createClient":
      return <CreateClientModal onClose={close} />;
    case "createProject":
      return <CreateProjectModal onClose={close} defaults={modal.defaults} />;
    case "createCampaign":
      return <CreateCampaignModal onClose={close} defaults={modal.defaults} />;
    case "createQuote":
      return <CreateQuoteModal onClose={close} defaults={modal.defaults} />;
    case "createInvoice":
      return <CreateInvoiceModal onClose={close} defaults={modal.defaults} />;
    case "requestLeave":
      return <RequestLeaveModal onClose={close} />;
  }
}
