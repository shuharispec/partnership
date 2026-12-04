export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName?: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  roles: string[];
}

export interface AuthSession {
  accessToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  roles: string[];
}
