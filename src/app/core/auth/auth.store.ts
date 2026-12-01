import { computed, Injectable, signal } from '@angular/core';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { USER_ROLES } from '../../shared/const';
import type { AuthUser, UserRole } from '../../shared/types';
import { SupabaseService } from '../services/supabase.service';
import { isUserRole } from '../../util/helpers';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly currentUser = signal<AuthUser | null>(null);
  private initialized = false;
  private initializationPromise: Promise<void> | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  constructor(private readonly supabase: SupabaseService) { }

  initialize(): Promise<void> {
    if (this.initialized) {
      return Promise.resolve();
    }

    if (!this.initializationPromise) {
      this.initializationPromise = this.restoreSession()
        .then(() => {
          this.initialized = true;
        })
        .catch((error: unknown) => {
          this.initializationPromise = null;
          throw error;
        });
    }

    return this.initializationPromise;
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.supabase.client.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    if (!data.user) {
      throw new Error('Supabase did not return an authenticated user.');
    }

    await this.loadUser(data.user);
    this.initialized = true;
    this.initializationPromise = Promise.resolve();
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.client.auth.signOut();

    if (error) {
      throw error;
    }

    this.currentUser.set(null);
    this.initialized = true;
    this.initializationPromise = Promise.resolve();
  }

  private async restoreSession(): Promise<void> {
    const { data, error } = await this.supabase.client.auth.getSession();

    if (error) {
      throw error;
    }

    if (!data.session) {
      this.currentUser.set(null);
      return;
    }

    await this.loadUser(data.session.user);
  }

  private async loadUser(supabaseUser: SupabaseUser): Promise<void> {
    if (!supabaseUser.email) {
      await this.rejectUnassignedUser();
    }

    const { data, error } = await this.supabase.client
      .from('profiles')
      .select('full_name, role')
      .eq('id', supabaseUser.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data || typeof data.full_name !== 'string' || !isUserRole(data.role)) {
      await this.rejectUnassignedUser();
    }

    this.currentUser.set({
      id: supabaseUser.id,
      email: supabaseUser.email ?? '',
      full_name: data.full_name,
      role: data.role,
    });
  }

  private async rejectUnassignedUser(): Promise<never> {
    const { error } = await this.supabase.client.auth.signOut();
    this.currentUser.set(null);

    if (error) {
      throw new Error(
        `This account has no valid OptiFlow profile, and its session could not be cleared: ${error.message}`,
      );
    }

    throw new Error('This account has no valid OptiFlow profile. Contact an administrator.');
  }
}
