export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface Site {
  id: string;
  name: string;
  url: string;
  strategy: "mobile" | "desktop";
  isActive: boolean;
  alertsEnabled: boolean;
  createdAt: string;
}

export interface Measurement {
  id: string;
  siteId: string;
  timestamp: string;
  status: "success" | "failed";
  performanceScore: number | null;
  lcp: number | null;
  tbt: number | null;
  cls: number | null;
  fcp: number | null;
  error: string | null;
}

export interface SiteWithLatest extends Site {
  latest: Measurement | null; // newest run, even if it failed
  latestSuccess: Measurement | null; // newest run that worked: the numbers we show
  unreadAlerts: number;
}

export interface AlertItem {
  id: string;
  siteId: string;
  siteName: string;
  type: "regression" | "poor" | "down";
  metric: "lcp" | "tbt" | "cls" | "performanceScore" | null;
  message: string;
  before: number | null;
  after: number | null;
  createdAt: string;
  readAt: string | null;
}
