import { computed, Injectable, signal } from '@angular/core';

export const USER_ROLES = ['sales_agent', 'team_lead'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly currentUser = signal<AuthUser | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  setUser(user: AuthUser | null): void {
    this.currentUser.set(user);
  }
}

export function isUserRole(value: unknown): value is UserRole {
  return USER_ROLES.some((role) => role === value);
}

export function isUserRoleArray(value: unknown): value is UserRole[] {
  return Array.isArray(value) && value.length > 0 && value.every(isUserRole);
}
