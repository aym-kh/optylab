import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Card } from 'primeng/card';
import { InputText } from 'primeng/inputtext';
import { Password } from 'primeng/password';
import { AuthStore } from '../../core/auth/auth.store';
import { SupabaseService } from '../../core/services/supabase.service';
import { DEMO_ACCOUNTS, SUPABASE_CONFIGURATION_MESSAGE, USER_ROLE_LABELS } from '../../shared/const';
import type { UserRole } from '../../shared/types';
import { toErrorMessage } from '../../util/helpers';

@Component({
  selector: 'app-login-page',
  imports: [Button, Card, InputText, Password, ReactiveFormsModule],
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent implements OnInit {

  readonly authStore = inject(AuthStore);
  readonly supabase = inject(SupabaseService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isSubmitting = signal(false);
  readonly isInitializing = signal(true);
  readonly hasSubmitted = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  get emailControl(): FormControl<string> {
    return this.form.controls.email;
  }

  get passwordControl(): FormControl<string> {
    return this.form.controls.password;
  }

  roleLabel(role: UserRole): string {
    return USER_ROLE_LABELS[role];
  }

  ngOnInit(): void {
    if (!this.supabase.isConfigured) {
      this.errorMessage.set(SUPABASE_CONFIGURATION_MESSAGE);
      this.isInitializing.set(false);
      return;
    }

    void this.restoreSession();
  }

  async submit(): Promise<void> {
    this.hasSubmitted.set(true);
    this.errorMessage.set(null);

    if (!this.supabase.isConfigured) {
      this.errorMessage.set(SUPABASE_CONFIGURATION_MESSAGE);
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    try {
      await this.authStore.signIn(
        this.emailControl.value.trim(),
        this.passwordControl.value,
      );

      await this.router.navigateByUrl(this.safeReturnUrl() ?? '/dashboard');
    } catch (error: unknown) {
      this.errorMessage.set(toErrorMessage(error));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  async loginAs(role: UserRole): Promise<void> {
    const credentials = DEMO_ACCOUNTS[role];
    this.form.setValue(credentials);
    await this.submit();
  }

  async signOut(): Promise<void> {
    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    try {
      await this.authStore.signOut();
    } catch (error: unknown) {
      this.errorMessage.set(toErrorMessage(error));
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private async restoreSession(): Promise<void> {
    try {
      await this.authStore.initialize();
      if (this.authStore.isAuthenticated()) {
        await this.router.navigateByUrl(this.safeReturnUrl() ?? '/dashboard');
      }
    } catch (error: unknown) {
      this.errorMessage.set(toErrorMessage(error));
    } finally {
      this.isInitializing.set(false);
    }
  }

  private safeReturnUrl(): string | null {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');

    if (!returnUrl || !returnUrl.startsWith('/') || returnUrl.startsWith('//') || returnUrl.includes('\\')) {
      return null;
    }

    return returnUrl;
  }
}
