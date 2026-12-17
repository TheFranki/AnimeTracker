
import { Injectable, computed, signal } from '@angular/core';
import { createClient, Session } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { clearActivity, markActivity } from './activity';

export type SignInError = { code: string; retryAfter?: number; remaining?: number };

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  readonly session = signal<Session | null>(null);
  readonly userId = computed(() => this.session()?.user.id ?? null);
  readonly recovery = signal(false);
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.supabase.auth.getSession().then(({ data }) => {
      this.session.set(data.session);
    });

    this.supabase.auth.onAuthStateChange((event, session) => {
      this.session.set(session);

      if (event === 'PASSWORD_RECOVERY') this.recovery.set(true);
      if (event === 'SIGNED_OUT') {
        this.recovery.set(false);
        clearActivity();
      }
    });
  }

  async usernameAvailable(username: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('username_available', {
      p_username: username,
    });

    return error ? true : data === true;
  }

  async signUp(email: string, password: string, username: string, birthDate: string) {
    const res = await this.supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username, birth_date: birthDate },
        emailRedirectTo: window.location.origin,
      },
    });

    if (res.data.session) {
      this.session.set(res.data.session);
      markActivity();
    }

    return res;
  }

  async signIn(email: string, password: string): Promise<{ error: SignInError | null }> {
    const { data, error } = await this.supabase.functions.invoke('login', {
      body: { email, password },
    });

    if (error) {
      const body = await (error as any).context?.json?.().catch(() => null);

      return {
        error: {
          code: body?.error ?? 'unknown',
          retryAfter: body?.retry_after,
          remaining: body?.remaining,
        },
      };
    }

    const { data: s, error: setError } = await this.supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });

    if (setError || !s.session) return { error: { code: 'unknown' } };

    this.session.set(s.session);
    markActivity();

    return { error: null };
  }

  async signOut(everywhere = false) {
    const res = await this.supabase.auth.signOut({
      scope: everywhere ? 'global' : 'local',
    });

    this.session.set(null);
    clearActivity();

    return res;
  }

  async signOutEverywhere() {
    await this.supabase.auth.signOut({ scope: 'global' });

    this.session.set(null);
    this.recovery.set(false);
    clearActivity();
  }

  requestPasswordReset(email: string) {
    return this.supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  }

  async updatePassword(password: string) {
    const { error } = await this.supabase.auth.updateUser({ password });
    return { error };
  }
}
