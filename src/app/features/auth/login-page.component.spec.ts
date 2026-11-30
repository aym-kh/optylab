import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { SupabaseService } from '../../core/services/supabase.service';
import type { AuthUser } from '../../shared/types';
import { vi } from 'vitest';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  let authStore: ReturnType<typeof createAuthStoreMock>;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let getReturnUrl: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    authStore = createAuthStoreMock();
    navigateByUrl = vi.fn().mockResolvedValue(true);
    getReturnUrl = vi.fn().mockReturnValue(null);

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        { provide: AuthStore, useValue: authStore },
        { provide: SupabaseService, useValue: { isConfigured: true } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: { get: getReturnUrl } } },
        },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    }).compileComponents();
  });

  it('redirects to the dashboard after a successful sign-in without a return URL', async () => {
    const fixture = await createComponent();
    fixture.componentInstance.form.setValue({
      email: 'sarah.sales@optiflow.demo',
      password: 'DemoPass123!',
    });

    await fixture.componentInstance.submit();

    expect(navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('preserves a safe return URL after a successful sign-in', async () => {
    getReturnUrl.mockReturnValue('/orders');
    const fixture = await createComponent();
    fixture.componentInstance.form.setValue({
      email: 'sarah.sales@optiflow.demo',
      password: 'DemoPass123!',
    });

    await fixture.componentInstance.submit();

    expect(navigateByUrl).toHaveBeenCalledWith('/orders');
  });

  it('redirects an existing session to the dashboard when opening login', async () => {
    authStore.isAuthenticated.mockReturnValue(true);

    await createComponent();

    expect(navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });
});

async function createComponent() {
  const fixture = TestBed.createComponent(LoginPageComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function createAuthStoreMock() {
  return {
    user: signal<AuthUser | null>(null),
    isAuthenticated: vi.fn(() => false),
    initialize: vi.fn(async () => {}),
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
  };
}
