export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  taxId: string;
  fullName?: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  roles: string[];
  personId?: string;
  partnerId?: string | null;
}

export interface AuthSession {
  accessToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  roles: string[];
  personId?: string;
  partnerId?: string | null;
}
