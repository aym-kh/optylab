import { TestBed } from '@angular/core/testing';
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

describe('auth guards', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AuthStore, provideRouter([])],
    });
  });

  it('redirects unauthenticated users to login with their requested URL', () => {
    const result = runGuard(authGuard, {}, '/pipeline');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/login?returnUrl=%2Fpipeline',
    );
  });

  it('allows authenticated users through the auth guard', () => {
    TestBed.inject(AuthStore).setUser({
      id: 'sales-1',
      email: 'sales@example.com',
      role: 'sales_agent',
    });

    expect(runGuard(authGuard, {}, '/pipeline')).toBe(true);
  });

  it('allows only users with a role listed in route data', () => {
    TestBed.inject(AuthStore).setUser({
      id: 'lead-1',
      email: 'lead@example.com',
      role: 'team_lead',
    });

    expect(runGuard(roleGuard, { roles: ['team_lead'] }, '/catalog')).toBe(true);
    expect(runGuard(roleGuard, { roles: ['sales_agent'] }, '/catalog')).toBe(false);
  });

  it('redirects unauthenticated users from role-guarded routes to login', () => {
    const result = runGuard(roleGuard, { roles: ['team_lead'] }, '/catalog');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/login?returnUrl=%2Fcatalog',
    );
  });

  it('throws when a role-guarded route has invalid role metadata', () => {
    expect(() => runGuard(roleGuard, {}, '/catalog')).toThrow(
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
