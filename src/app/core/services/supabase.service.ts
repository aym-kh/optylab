import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private supabaseClient: SupabaseClient | null = null;

  get isConfigured(): boolean {
    return environment.supabaseUrl.trim().length > 0
      && environment.supabaseAnonKey.trim().length > 0;
  }

  get client(): SupabaseClient {
    if (!this.isConfigured) {
      throw new Error(
        'Set supabaseUrl and supabaseAnonKey in src/environments/environment.ts to enable authentication.',
      );
    }

    this.supabaseClient ??= createClient(
      environment.supabaseUrl,
      environment.supabaseAnonKey,
    );

    return this.supabaseClient;
  }
}
