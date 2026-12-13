import { entity } from "./helpers";

const DEPARTMENTS = [
  ["dep_leadership", "Leadership", "emp_azer"],
  ["dep_operations", "Operations", "emp_nour"],
  ["dep_clients", "Client Services", "emp_laila"],
  ["dep_content", "Content", "emp_salma"],
  ["dep_creative", "Creative", "emp_ahmed"],
  ["dep_social", "Social", "emp_tamer"],
  ["dep_performance", "Performance", "emp_rana"],
  ["dep_tech", "Technology", "emp_mostafa"],
  ["dep_hrfin", "HR & Finance", "emp_dina"],
];

const EMPLOYEES = [
  ["emp_azer", "Azer El-Said", "OWNER", "Founder & CEO", "dep_leadership", 0, ["Strategy", "Leadership", "Sales"], 6],
  ["emp_nour", "Nour Hassan", "PM", "Head of Operations", "dep_operations", 42000, ["Delivery", "Scrum", "Resourcing"], 4],
  ["emp_karim", "Karim Mostafa", "PM", "Project Manager", "dep_operations", 30000, ["Scheduling", "Risk", "Jira"], 2],
  ["emp_laila", "Laila Farouk", "AM", "Senior Account Manager", "dep_clients", 36000, ["Client relations", "Upselling", "Briefing"], 5],
  ["emp_omar", "Omar Adel", "AM", "Account Manager", "dep_clients", 26000, ["Client relations", "Reporting"], 1],
  ["emp_salma", "Salma Ibrahim", "COPY", "Senior Copywriter", "dep_content", 28000, ["Copywriting", "Arabic", "Scripts", "Hooks"], 3],
  ["emp_youssef", "Youssef Nabil", "COPY", "Content Creator", "dep_content", 19000, ["Captions", "Content calendars", "UGC"], 1],
  ["emp_ahmed", "Ahmed Samir", "CREATIVE", "Senior Graphic Designer", "dep_creative", 32000, ["Photoshop", "Illustrator", "Figma", "Branding"], 4],
  ["emp_mariam", "Mariam Khaled", "CREATIVE", "Motion Designer & Editor", "dep_creative", 30000, ["After Effects", "Premiere", "Reels"], 3],
  ["emp_hana", "Hana Tarek", "CREATIVE", "Graphic Designer", "dep_creative", 21000, ["Social design", "Figma", "Carousels"], 1],
  ["emp_tamer", "Tamer Fawzy", "SOCIAL_MEDIA", "Social Media Manager", "dep_social", 24000, ["Community", "Publishing", "Analytics"], 2],
  ["emp_rana", "Rana Ashraf", "PERFORMANCE_MARKETER", "Performance Marketing Lead", "dep_performance", 34000, ["Meta Ads", "Google Ads", "GA4"], 3],
  ["emp_mostafa", "Mostafa Gamal", "DEVELOPER", "Frontend Developer", "dep_tech", 31000, ["React", "Webflow", "Tracking"], 2],
  ["emp_dina", "Dina Sherif", "HR", "HR & Finance Manager", "dep_hrfin", 33000, ["Payroll", "Recruitment", "Compliance"], 4],
  ["emp_khaled", "Khaled Mansour", "FINANCE", "Accountant", "dep_hrfin", 22000, ["Invoicing", "Reconciliation", "Tax"], 2],
  ["emp_yara", "Yara Wael", "CREATIVE", "Video Editor", "dep_creative", 20000, ["Premiere", "Color grading"], 1, "ON_LEAVE"],
];

export function seedPeople(ctx) {
  const departments = DEPARTMENTS.map(([id, name, headId]) => entity(id, ctx.at(-24 * 900), { name, headId }));

  const employees = EMPLOYEES.map(([id, name, role, title, departmentId, salary, skills, years, status, workMode], index) => {
    const handle = name.toLowerCase().split(" ")[0];
    const head = DEPARTMENTS.find(([dep]) => dep === departmentId)?.[2];
    return entity(id, ctx.at(-24 * 365 * years), {
      name,
      email: `${handle}@amara.agency`,
      phone: `+20 10 ${String(1000 + index * 137).slice(0, 4)} ${String(2000 + index * 911).slice(0, 4)}`,
      role,
      title,
      departmentId,
      managerId: id === "emp_azer" ? null : head && head !== id ? head : "emp_azer",
      joiningDate: ctx.day(-Math.round(365 * years) - index * 11),
      salary,
      skills,
      dailyCapacityHours: role === "OWNER" ? 4 : 8,
      status: status ?? "ACTIVE",
      workMode: workMode ?? (index % 5 === 3 ? "REMOTE" : "OFFICE"),
      location: index % 5 === 3 ? "Alexandria" : "Cairo",
    });
  });

  return { departments, employees };
}
