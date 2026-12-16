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
  createdAt: string;
}
