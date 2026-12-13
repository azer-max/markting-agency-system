/**
 * Task types and their standard SLA (in hours from handoff).
 * The SLA is used by the dynamic deadline engine when a dependency completes.
 */

export const TASK_TYPES = {
  BRIEF: { label: "Brief", slaHours: 4, workspace: "account", defaultEstimateHours: 2 },
  CAMPAIGN_STRATEGY: { label: "Campaign Strategy", slaHours: 24, workspace: "account", defaultEstimateHours: 10 },
  COPYWRITING: { label: "Copywriting", slaHours: 4, workspace: "content", defaultEstimateHours: 3 },
  SCRIPT: { label: "Video Script", slaHours: 6, workspace: "content", defaultEstimateHours: 4 },
  CONTENT_CALENDAR: { label: "Content Calendar", slaHours: 16, workspace: "content", defaultEstimateHours: 8 },
  SOCIAL_POST: { label: "Social Post", slaHours: 4, workspace: "content", defaultEstimateHours: 2 },
  STATIC_DESIGN: { label: "Static Design", slaHours: 6, workspace: "creative", defaultEstimateHours: 4 },
  CAROUSEL_DESIGN: { label: "Carousel Design", slaHours: 8, workspace: "creative", defaultEstimateHours: 6 },
  REEL_EDITING: { label: "Reel Editing", slaHours: 12, workspace: "creative", defaultEstimateHours: 8 },
  VIDEO_PRODUCTION: { label: "Video Production", slaHours: 24, workspace: "creative", defaultEstimateHours: 14 },
  INTERNAL_REVIEW: { label: "Internal Review", slaHours: 2, workspace: "account", defaultEstimateHours: 1 },
  CLIENT_APPROVAL: { label: "Client Approval", slaHours: 24, workspace: "account", defaultEstimateHours: 1 },
  PUBLISHING: { label: "Publishing", slaHours: 2, workspace: "content", defaultEstimateHours: 1 },
  AD_SETUP: { label: "Ad Setup", slaHours: 6, workspace: "performance", defaultEstimateHours: 4 },
  PERFORMANCE_REPORT: { label: "Performance Report", slaHours: 8, workspace: "performance", defaultEstimateHours: 5 },
  LANDING_PAGE: { label: "Landing Page", slaHours: 16, workspace: "development", defaultEstimateHours: 14 },
  TRACKING_SETUP: { label: "Tracking Setup", slaHours: 6, workspace: "development", defaultEstimateHours: 3 },
};

export const TASK_TYPE_KEYS = Object.keys(TASK_TYPES);

export const PLATFORMS = {
  INSTAGRAM: { label: "Instagram", short: "IG" },
  FACEBOOK: { label: "Facebook", short: "FB" },
  TIKTOK: { label: "TikTok", short: "TT" },
  YOUTUBE: { label: "YouTube", short: "YT" },
  LINKEDIN: { label: "LinkedIn", short: "IN" },
  GOOGLE_ADS: { label: "Google Ads", short: "GA" },
  WEBSITE: { label: "Website", short: "WEB" },
};

export const PLATFORM_KEYS = Object.keys(PLATFORMS);

export const SUPPORTED_FILE_TYPES = ["psd", "ai", "fig", "png", "jpg", "svg", "mp4", "mov", "pdf", "zip", "docx"];

export const CONTENT_BLOCKS = ["hooks", "script", "caption", "post", "ad", "calendar", "concept", "angles"];

export const CONTENT_BLOCK_LABELS = {
  hooks: "Hooks",
  script: "Script",
  caption: "Caption",
  post: "Post",
  ad: "Ad copy",
  calendar: "Content calendar",
  concept: "Concept",
  angles: "Angles",
};

/** How campaign deliverables are grouped (Client → Campaign → Content, Designs, Videos…). */
export const CAMPAIGN_DELIVERABLE_GROUPS = [
  { key: "content", label: "Content", types: ["COPYWRITING", "SCRIPT", "CONTENT_CALENDAR"] },
  { key: "designs", label: "Designs", types: ["STATIC_DESIGN", "CAROUSEL_DESIGN"] },
  { key: "videos", label: "Videos", types: ["REEL_EDITING", "VIDEO_PRODUCTION"] },
  { key: "ads", label: "Ads", types: ["AD_SETUP"] },
  { key: "social", label: "Social posts", types: ["SOCIAL_POST", "PUBLISHING"] },
  { key: "landing", label: "Landing pages", types: ["LANDING_PAGE", "TRACKING_SETUP"] },
  { key: "reports", label: "Reports", types: ["PERFORMANCE_REPORT"] },
  { key: "management", label: "Strategy & approvals", types: ["BRIEF", "CAMPAIGN_STRATEGY", "INTERNAL_REVIEW", "CLIENT_APPROVAL"] },
];
