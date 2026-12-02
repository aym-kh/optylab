import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthStore } from '../../core/auth/auth.store';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent', () => {
  const authStore = {
    user: signal({ email: 'agent@example.com' }),
    signOut: vi.fn(async () => {}),
  };
  let fixture: ComponentFixture<DashboardPageComponent>;
  let navigateByUrl: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    authStore.signOut.mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardPageComponent);
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('signs out and redirects to login when the logout button is clicked', async () => {
    const logoutButton = fixture.nativeElement.querySelector(
      'button[aria-label="Déconnexion"]',
    ) as HTMLButtonElement;

    logoutButton.click();
    await fixture.whenStable();

    expect(authStore.signOut).toHaveBeenCalledOnce();
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('displays a sign-out error without redirecting', async () => {
    authStore.signOut.mockRejectedValueOnce(new Error('Unable to sign out.'));
    fixture.detectChanges();

    const logoutButton = fixture.nativeElement.querySelector(
      'button[aria-label="Déconnexion"]',
    ) as HTMLButtonElement;
    logoutButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Une erreur inattendue',
    );
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
