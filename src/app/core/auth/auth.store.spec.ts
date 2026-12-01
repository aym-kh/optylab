import { TestBed } from '@angular/core/testing';
import { SupabaseService } from '../services/supabase.service';
import { AuthStore } from './auth.store';
import { vi } from 'vitest';

describe('AuthStore', () => {
  it('signs in with Supabase and loads the application profile from profiles', async () => {
    const client = createSupabaseMock({
      user: { id: 'agent-1', email: 'sarah.sales@optiflow.demo' },
      role: 'sales_agent',
    });
    configureStore(client);

    const store = TestBed.inject(AuthStore);
    await store.signIn('sarah.sales@optiflow.demo', 'DemoPass123!');

    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'sarah.sales@optiflow.demo',
      password: 'DemoPass123!',
    });
    expect(client.from).toHaveBeenCalledWith('profiles');
    expect(store.user()).toEqual({
      id: 'agent-1',
      email: 'sarah.sales@optiflow.demo',
      full_name: 'Sarah Sales',
      role: 'sales_agent',
    });
  });

  it('clears a Supabase session when the authenticated user has no valid profile', async () => {
    const client = createSupabaseMock({
      user: { id: 'unassigned-1', email: 'new@example.com' },
      role: null,
    });
    configureStore(client);

    const store = TestBed.inject(AuthStore);

    await expect(store.signIn('new@example.com', 'password')).rejects.toThrow(
      'This account has no valid OptiFlow profile.',
    );
    expect(client.auth.signOut).toHaveBeenCalled();
    expect(store.user()).toBeNull();
  });
});

function configureStore(client: ReturnType<typeof createSupabaseMock>): void {
  TestBed.configureTestingModule({
    providers: [
      AuthStore,
      { provide: SupabaseService, useValue: { client } },
    ],
  });
}

function createSupabaseMock({
  user,
  role,
}: {
  user: { id: string; email: string };
  role: string | null;
}) {
  const maybeSingle = vi.fn().mockResolvedValue({
    data: role === null ? null : { full_name: 'Sarah Sales', role },
    error: null,
  });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });

  return {
    auth: {
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user },
        error: null,
      }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      getSession: vi.fn().mockResolvedValue({
        data: { session: null },
        error: null,
      }),
    },
    from: vi.fn().mockReturnValue({ select }),
  };
}
