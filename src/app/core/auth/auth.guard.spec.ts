import { TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthStore } from './auth.store';
import { authGuard } from './auth.guard';
import { roleGuard } from './role.guard';
import type { AuthUser } from '../../shared/types';
import { vi } from 'vitest';

describe('auth guards', () => {
  let authStore: TestAuthStore;

  beforeEach(() => {
    authStore = new TestAuthStore();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: authStore },
        provideRouter([]),
      ],
    });
  });

  it('redirects unauthenticated users to login with their requested URL', async () => {
    const result = await runGuard(authGuard, {}, '/pipeline');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/login?returnUrl=%2Fpipeline',
    );
  });

  it('allows authenticated users through the auth guard', async () => {
    authStore.setUser({
      id: 'sales-1',
      email: 'sales@example.com',
      full_name: 'Sales Agent',
      role: 'sales_agent',
    });

    expect(await runGuard(authGuard, {}, '/pipeline')).toBe(true);
  });

  it('allows only users with a role listed in route data', async () => {
    authStore.setUser({
      id: 'lead-1',
      email: 'lead@example.com',
      full_name: 'Team Lead',
      role: 'team_lead',
    });

    expect(await runGuard(roleGuard, { roles: ['team_lead'] }, '/catalog')).toBe(true);
    expect(await runGuard(roleGuard, { roles: ['sales_agent'] }, '/catalog')).toBe(false);
  });

  it('redirects unauthenticated users from role-guarded routes to login', async () => {
    const result = await runGuard(roleGuard, { roles: ['team_lead'] }, '/catalog');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/login?returnUrl=%2Fcatalog',
    );
  });

  it('throws when a role-guarded route has invalid role metadata', async () => {
    await expect(runGuard(roleGuard, {}, '/catalog')).rejects.toThrow(
      'roleGuard requires route.data.roles to contain one or more valid roles',
    );
  });
});

function runGuard(
  guard: typeof authGuard | typeof roleGuard,
  data: Record<string, unknown>,
  url: string,
) {
  const route = { data } as ActivatedRouteSnapshot;
  const state = { url } as RouterStateSnapshot;

  return TestBed.runInInjectionContext(() => guard(route, state));
}

class TestAuthStore {
  private readonly currentUser = signal<AuthUser | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly initialize = vi.fn(async () => {});

  setUser(user: AuthUser): void {
    this.currentUser.set(user);
  }
}
