import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { AuthStore } from '../../core/auth/auth.store';
import { USER_ROLE_LABELS } from '../../shared/const';
import type { UserRole } from '../../shared/types';
import { toErrorMessage } from '../../util/helpers';

@Component({
  selector: 'app-dashboard-page',
  imports: [Button, Card],
  templateUrl: './dashboard-page.component.html',
})
export class DashboardPageComponent {

  readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  readonly isSigningOut = signal(false);
  readonly errorMessage = signal<string | null>(null);

  roleLabel(role: UserRole): string {
    return USER_ROLE_LABELS[role];
  }

  async signOut(): Promise<void> {
    this.errorMessage.set(null);
    this.isSigningOut.set(true);

    try {
      await this.authStore.signOut();
      await this.router.navigateByUrl('/login');
    } catch (error: unknown) {
      this.errorMessage.set(toErrorMessage(error));
    } finally {
      this.isSigningOut.set(false);
    }
  }
}
