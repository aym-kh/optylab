import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import { AuthStore } from '../../core/auth/auth.store';
import { USER_ROLE_LABELS } from '../../shared/const';
import type { DashboardNavigationItem, UserRole } from '../../shared/types';
import { toErrorMessage } from '../../util/helpers';

@Component({
  selector: 'app-dashboard-page',
  imports: [Button, RouterLink, RouterOutlet, Tooltip],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.css',
})
export class DashboardPageComponent {
  readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected navigationItems: DashboardNavigationItem[] = [
    {
      label: 'Acceuil',
      icon: 'pi pi-home',
      routerLink: '/dashboard/home',
      command: () => { },
      ownerOnly: false,
    },
    { label: 'Dossiers', icon: 'pi pi-folder', routerLink: null, command: () => { } },
    { label: 'personnaliser', icon: 'pi pi-sparkles', routerLink: null, command: () => { } },
    {
      label: 'Déconnexion',
      icon: 'pi pi-power-off',
      routerLink: null,
      command: () => {
        void this.signOut();
      },
      isLogout: true,
    },
  ];

  protected currentlyConnectedUser: string = 'N/A';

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
