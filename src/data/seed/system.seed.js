import { entity, ORG } from "./helpers";

export function seedSystem(ctx) {
  let n = 0;
  const notify = (recipientId, type, title, body, link, hours, read = false) =>
    entity(`ntf_${++n}`, ctx.at(hours), {
      recipientId,
      type,
      title,
      body,
      link,
      readAt: read ? ctx.at(hours + 0.2) : null,
      channels: ["IN_APP", "EMAIL"],
    });

  const notifications = [
    notify("emp_mariam", "EMERGENCY", "Emergency: EV teaser reel (15s)", "Due in under 2 hours. Pinned to the top of your queue.", "/tasks?task=tsk_ev_reel", -2.8),
    notify("emp_laila", "EMERGENCY", "Emergency: EV teaser reel (15s)", "Pyramid Motors deliverable escalated to emergency.", "/tasks?task=tsk_ev_reel", -2.8),
    notify("emp_nour", "EMERGENCY", "Emergency: EV teaser reel (15s)", "Mariam Khaled is assigned. Consider reassigning conflicting work.", "/tasks?task=tsk_ev_reel", -2.8),
    notify(
      "emp_ahmed",
      "DEPENDENCY_COMPLETED",
      "EV hero key visual is unlocked",
      "AM review completed. New deadline recalculated from handoff (+6h SLA).",
      "/tasks?task=tsk_ev_design",
      -3.2,
    ),
    notify("emp_mariam", "REVISION_REQUESTED", "Revision #1: Summer Campaign Reel", "Swap the opening shot; extend logo end-card by 2 seconds.", "/tasks?task=tsk_nb_reel", -6),
    notify("emp_omar", "APPROVAL_REQUIRED", "Review required: 5G launch key visuals", "Ahmed Samir submitted v3 for internal review.", "/approvals?task=tsk_or_kv", -1),
    notify("emp_laila", "APPROVAL_REQUIRED", "Review required: Summer menu carousel", "Hana Tarek submitted v2.", "/approvals?task=tsk_nb_carousel", -2),
    notify("emp_laila", "APPROVAL_REQUIRED", "Review required: New Capital landing page", "Mostafa Gamal submitted for internal review.", "/approvals?task=tsk_dl_lp", -2),
    notify("emp_ahmed", "TASK_OVERDUE", "Overdue: Menu item static designs (x6)", "This task passed its deadline.", "/tasks?task=tsk_nb_statics", -1.2),
    notify("emp_laila", "TASK_OVERDUE", "Overdue: Menu item static designs (x6)", "Ahmed Samir's deliverable for Nile Bites is overdue.", "/tasks?task=tsk_nb_statics", -1.2),
    notify("emp_dina", "LEAVE_REQUESTED", "Leave request: Ahmed Samir", "4 days annual leave — conflicts detected with active work.", "/leave", -20),
    notify("emp_youssef", "TASK_DUE_SOON", "Due in 3h: Lookbook product copy", "Kemet Fashion · AW26 Collection Drop", "/tasks?task=tsk_km_copy", -1),
    notify("emp_khaled", "INVOICE_OVERDUE", "Invoice overdue: Pyramid Motors", "EV launch milestone invoice is 10 days overdue.", "/invoices", -10),
    notify("emp_azer", "INVOICE_OVERDUE", "2 invoices overdue", "Pyramid Motors and Kemet Fashion have overdue balances.", "/invoices", -8, true),
    notify("emp_azer", "EMERGENCY", "Emergency on Pyramid Motors EV Launch", "Teaser reel escalated. Project health: emergency.", "/projects/prj_pyramid_ev", -2.8),
    notify("emp_salma", "TASK_ASSIGNED", "New task: LinkedIn lead-gen ad copy", "Laila Farouk assigned you a task for Delta Real Estate.", "/tasks?task=tsk_dl_linkedin", -1.5),
    notify("emp_tamer", "CLIENT_FEEDBACK", "Client approved 3 posts", "Lumen Health approved this week's posts.", "/calendar", -5, true),
  ];

  let a = 0;
  const log = (hours, actorId, action, entityType, entityId, summary, clientId = null) => ({
    id: `act_seed_${++a}`,
    organizationId: ORG,
    createdAt: ctx.at(hours),
    actorId,
    action,
    entityType,
    entityId,
    summary,
    clientId,
    metadata: {},
  });

  const activityLogs = [
    log(-2.8, null, "task.emergency", "task", "tsk_ev_reel", 'System escalated "EV teaser reel (15s)" to EMERGENCY', "cli_pyramid"),
    log(-3, "emp_laila", "task.priority", "task", "tsk_ev_reel", 'Laila Farouk changed priority of "EV teaser reel (15s)" to Emergency', "cli_pyramid"),
    log(-3.2, "emp_laila", "task.completed", "task", "tsk_ev_amreview", 'Laila Farouk completed "AM review: EV copy"', "cli_pyramid"),
    log(-3.2, null, "task.deadline_recalculated", "task", "tsk_ev_design", 'Deadline for "EV hero key visual" recalculated from actual handoff (+6h SLA)', "cli_pyramid"),
    log(-4.47, "emp_salma", "task.completed", "task", "tsk_ev_copy", 'Salma Ibrahim completed "EV launch key messages & ad copy" (1h 25m late)', "cli_pyramid"),
    log(-1, "emp_ahmed", "file.version", "file", "fil_or_kv", "Ahmed Samir uploaded v3 of orbit-5g-key-visual.png", "cli_orbit"),
    log(-2, "emp_hana", "approval.submitted", "task", "tsk_nb_carousel", 'Hana Tarek submitted "Summer menu carousel" for review', "cli_nilebites"),
    log(-6, "emp_laila", "approval.revision", "task", "tsk_nb_reel", 'Laila Farouk requested revision #1 on "Summer Campaign Reel"', "cli_nilebites"),
    log(-8, "emp_laila", "approval.sent_to_client", "task", "tsk_nb_reel", 'Laila Farouk sent "Summer Campaign Reel" to client', "cli_nilebites"),
    log(-9, "emp_mariam", "file.version", "file", "fil_nb_reel", "Mariam Khaled uploaded v1 of summer-campaign-reel.mp4", "cli_nilebites"),
    log(-26, "emp_mariam", "task.started", "task", "tsk_nb_reel", 'Mariam Khaled started "Summer Campaign Reel"', "cli_nilebites"),
    log(-27, "emp_azer", "task.assigned", "task", "tsk_nb_reel", 'Azer El-Said assigned "Summer Campaign Reel" to Mariam Khaled', "cli_nilebites"),
    log(-20, "emp_ahmed", "leave.requested", "leave", "lve_ahmed", "Ahmed Samir requested 4 days of annual leave"),
    log(-30, "emp_khaled", "payment.reconciled", "payment", "pay_1", "Khaled Mansour reconciled a payment from Nile Bites"),
    log(-48, "emp_dina", "leave.approved", "leave", "lve_yara", "Dina Sherif approved Yara Wael's annual leave"),
    log(-72, "emp_omar", "quote.sent", "quote", "quo_atlas", "Omar Adel sent quote QT-0021 to Atlas Fintech", "cli_atlas"),
  ];

  return { notifications, activityLogs };
}
