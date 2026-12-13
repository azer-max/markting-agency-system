import { SYSTEM_CONFIG } from "@/config/system";
import { DAY } from "@/utils/date";
import { entity } from "./helpers";

const TAX = SYSTEM_CONFIG.finance.defaultTaxPct;
let lineId = 0;
const line = (service, quantity, unitPrice, discountPct = 0) => ({
  id: `li_${++lineId}`,
  service,
  quantity,
  unitPrice,
  discountPct,
  taxPct: TAX,
});

const grossOf = (items) =>
  items.reduce((acc, i) => {
    const net = i.quantity * i.unitPrice * (1 - i.discountPct / 100);
    return acc + net * (1 + i.taxPct / 100);
  }, 0);

export function seedFinance(ctx, clients) {
  const year = ctx.now.getFullYear();
  const monthStart = (offset) => {
    const d = new Date(ctx.now.getFullYear(), ctx.now.getMonth() + offset, 1, 10);
    return d;
  };
  const monthName = (d) => d.toLocaleDateString("en-GB", { month: "long" });

  const invoices = [];
  const payments = [];
  let invNo = 40;
  let payNo = 0;

  const addInvoice = (clientId, projectId, items, issue, status, paidRatio, paymentStatus = "RECONCILED") => {
    const terms = clients.find((c) => c.id === clientId)?.paymentTermsDays ?? 30;
    const id = `inv_${++invNo}`;
    const invoice = entity(id, issue.toISOString(), {
      number: `INV-${year}-${String(invNo).padStart(4, "0")}`,
      clientId,
      projectId,
      quoteId: null,
      items,
      issueDate: issue.toISOString(),
      dueDate: new Date(issue.getTime() + terms * DAY).toISOString(),
      status,
      notes: "Bank transfer to Amara Creative Group — CIB account 1002 3344 5566.",
      remindersSent: status === "OVERDUE" ? 2 : 0,
    });
    invoices.push(invoice);
    if (paidRatio > 0) {
      const receivedAt = new Date(Math.min(issue.getTime() + (terms - 6) * DAY, ctx.now.getTime() - DAY));
      payments.push(
        entity(`pay_${++payNo}`, receivedAt.toISOString(), {
          invoiceId: id,
          amount: Math.round(grossOf(items) * paidRatio),
          method: payNo % 4 === 0 ? "CHEQUE" : "BANK_TRANSFER",
          reference: `TRX-${880000 + payNo * 137}`,
          receiptName: `receipt-${invoice.number.toLowerCase()}.pdf`,
          receivedAt: receivedAt.toISOString(),
          status: paymentStatus,
          verifiedById: paymentStatus === "PENDING" ? null : "emp_khaled",
          reconciledById: paymentStatus === "RECONCILED" ? "emp_khaled" : null,
          note: "",
        }),
      );
    }
    return invoice;
  };

  const retainers = clients.filter((c) => c.monthlyRetainer > 0);
  for (const offset of [-2, -1, 0]) {
    const issue = monthStart(offset);
    for (const client of retainers) {
      const items = [line(`${monthName(issue)} retainer — social & content`, 1, client.monthlyRetainer)];
      if (offset === -2) addInvoice(client.id, null, items, issue, "PAID", 1);
      else if (offset === -1) {
        if (client.id === "cli_kemet") addInvoice(client.id, null, items, issue, "OVERDUE", 0);
        else if (client.id === "cli_lumen") addInvoice(client.id, null, items, issue, "PARTIALLY_PAID", 0.5);
        else addInvoice(client.id, null, items, issue, "PAID", 1);
      } else {
        if (client.id === "cli_nilebites") addInvoice(client.id, null, items, issue, "PAID", 1, "VERIFIED");
        else addInvoice(client.id, null, items, issue, "SENT", 0);
      }
    }
  }

  addInvoice("cli_delta", "prj_delta_launch", [line("New Capital launch — 50% upfront", 1, 240000)], new Date(ctx.now.getTime() - 35 * DAY), "PAID", 1);
  addInvoice("cli_delta", "prj_delta_launch", [line("New Capital launch — 50% on delivery", 1, 240000)], new Date(ctx.now.getTime() - 3 * DAY), "SENT", 0);
  addInvoice(
    "cli_orbit",
    "prj_orbit_5g",
    [line("5G campaign — creative production milestone", 1, 325000), line("Hero film production crew", 2, 45000, 10)],
    new Date(ctx.now.getTime() - 22 * DAY),
    "SENT",
    0.6,
    "PENDING",
  );
  addInvoice("cli_pyramid", "prj_pyramid_ev", [line("EV launch — strategy & creative (50%)", 1, 270000)], new Date(ctx.now.getTime() - 40 * DAY), "OVERDUE", 0);
  addInvoice("cli_nilebites", "prj_nb_web", [line("Website refresh — final milestone", 1, 110000)], new Date(ctx.now.getTime() - 40 * DAY), "PAID", 1);
  addInvoice("cli_saffron", "prj_saffron_winter", [line("Winter campaign — strategy & content (40%)", 1, 160000)], new Date(ctx.now.getTime() - 9 * DAY), "SENT", 0);
  addInvoice("cli_pyramid", "prj_pyramid_ev", [line("EV teaser production — additional edits", 3, 12000)], new Date(ctx.now.getTime() - 1 * DAY), "DRAFT", 0);

  const quote = (id, number, title, clientId, projectId, items, status, daysAgo, response = null, invoiceId = null) =>
    entity(id, ctx.at(-24 * daysAgo), {
      number: `QT-${year}-${String(number).padStart(4, "0")}`,
      title,
      clientId,
      projectId,
      items,
      status,
      shareToken: `share${id.replace("quo_", "")}${number}x7k2`,
      issueDate: ctx.at(-24 * daysAgo),
      validUntil: ctx.at(24 * (30 - daysAgo)),
      notes: "50% upfront, 50% on delivery. Prices exclude media spend.",
      createdById: clients.find((c) => c.id === clientId)?.accountManagerId ?? "emp_laila",
      clientResponse: response,
      invoiceId,
    });

  const saffronInvoice = invoices.find((i) => i.projectId === "prj_saffron_winter");
  const quotes = [
    quote(
      "quo_atlas",
      21,
      "Brand Discovery Sprint",
      "cli_atlas",
      "prj_atlas_brand",
      [line("Discovery workshops (2 days)", 2, 30000), line("Brand strategy & positioning", 1, 90000), line("Visual identity system", 1, 100000, 5)],
      "SENT",
      3,
    ),
    quote(
      "quo_delta2",
      22,
      "New Capital — Phase 2 Always-on",
      "cli_delta",
      "prj_delta_launch",
      [line("Monthly content production", 3, 55000), line("Paid media management", 3, 25000), line("Quarterly video", 1, 80000)],
      "APPROVED",
      6,
      { action: "APPROVED", note: "Approved by Hesham. Please send the invoice.", at: ctx.at(-30) },
    ),
    quote(
      "quo_kemet",
      23,
      "Ramadan 2027 Capsule Campaign",
      "cli_kemet",
      null,
      [line("Campaign concept", 1, 45000), line("Photoshoot direction", 1, 35000), line("Reels package (x6)", 6, 9000)],
      "DRAFT",
      1,
    ),
    quote(
      "quo_saffron",
      19,
      "Winter Getaway Campaign",
      "cli_saffron",
      "prj_saffron_winter",
      [line("Winter campaign — strategy & content (40%)", 1, 160000)],
      "CONVERTED",
      14,
      { action: "APPROVED", note: "Go ahead.", at: ctx.at(-24 * 10) },
      saffronInvoice?.id ?? null,
    ),
    quote(
      "quo_lumen",
      20,
      "Lumen — Patient Testimonial Series",
      "cli_lumen",
      "prj_lumen_social",
      [line("Testimonial video (x4)", 4, 22000), line("Editing & subtitles", 4, 6000)],
      "CHANGES_REQUESTED",
      8,
      { action: "CHANGES_REQUESTED", note: "Can we do 3 videos and add Arabic + English subtitles?", at: ctx.at(-24 * 5) },
    ),
  ];
  if (saffronInvoice) saffronInvoice.quoteId = "quo_saffron";

  const expense = (id, category, description, vendor, amount, daysAgo, projectId, clientId, status = "APPROVED", submittedById = "emp_khaled") =>
    entity(id, ctx.at(-24 * daysAgo), { category, description, vendor, amount, date: ctx.at(-24 * daysAgo), projectId, clientId, status, submittedById });

  const expenses = [
    expense("exp_1", "MEDIA_SPEND", "Meta ads — Summer Flavours flight 1", "Meta Platforms", 48000, 9, "prj_nb_summer", "cli_nilebites"),
    expense("exp_2", "MEDIA_SPEND", "YouTube pre-roll — 5G launch", "Google", 96000, 3, "prj_orbit_5g", "cli_orbit"),
    expense("exp_3", "PRODUCTION", "Studio rental — hero film (2 days)", "Cairo Film Studios", 64000, 18, "prj_orbit_5g", "cli_orbit"),
    expense("exp_4", "FREELANCER", "Drone operator — resort footage", "SkyShots", 18000, 6, "prj_saffron_winter", "cli_saffron", "PENDING", "emp_nour"),
    expense("exp_5", "FREELANCER", "Fashion photographer — AW26 lookbook", "Studio Noor", 42000, 12, "prj_kemet_aw26", "cli_kemet"),
    expense("exp_6", "SOFTWARE", "Adobe Creative Cloud — team (12 seats)", "Adobe", 21600, 5, null, null),
    expense("exp_7", "SOFTWARE", "Figma Organization", "Figma", 9800, 5, null, null),
    expense("exp_8", "SOFTWARE", "Frame.io review seats", "Frame.io", 4200, 5, null, null),
    expense("exp_9", "MEDIA_SPEND", "LinkedIn lead-gen — Live Above", "LinkedIn", 38000, 7, "prj_delta_launch", "cli_delta"),
    expense("exp_10", "PRODUCTION", "EV car shoot — location & permits", "Desert Locations Co.", 55000, 10, "prj_pyramid_ev", "cli_pyramid"),
    expense("exp_11", "TRAVEL", "Sharm site visit — Saffron", "EgyptAir", 11400, 15, "prj_saffron_winter", "cli_saffron"),
    expense("exp_12", "OFFICE", "Office rent — October", "Nile Towers Mgmt", 85000, 5, null, null),
    expense("exp_13", "MEDIA_SPEND", "Meta ads — Healthy Habits", "Meta Platforms", 22000, 11, "prj_lumen_social", "cli_lumen"),
    expense("exp_14", "FREELANCER", "Voice-over artist (AR/EN)", "VoiceBox", 9000, 2, "prj_pyramid_ev", "cli_pyramid", "PENDING", "emp_laila"),
    expense("exp_15", "PRODUCTION", "Stock footage licences", "Artgrid", 6500, 20, "prj_orbit_5g", "cli_orbit"),
    expense("exp_16", "OTHER", "Client gifts — Q4", "Local vendor", 7800, 4, null, null, "PENDING", "emp_laila"),
    expense("exp_17", "PRODUCTION", "Model agency fees — AW26 shoot", "Elite Models Cairo", 38000, 11, "prj_kemet_aw26", "cli_kemet"),
    expense("exp_18", "PRODUCTION", "Location & set styling — AW26", "Set Design Studio", 27000, 11, "prj_kemet_aw26", "cli_kemet"),
  ];

  return { invoices, payments, quotes, expenses };
}
