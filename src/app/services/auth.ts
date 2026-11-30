import { Injectable, signal, computed } from '@angular/core';
import { createClient, Session } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  readonly session = signal<Session | null>(null);
  readonly userId = computed(() => this.session()?.user.id ?? null);
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.supabase.auth.getSession().then(({ data }) => {
      this.session.set(data.session);
    });
    this.supabase.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  async usernameAvailable(username: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('username_available', { p_username: username });
    return error ? true : data === true;
  }

  async signUp(email: string, password: string, username: string, birthDate: string) {
    const res = await this.supabase.auth.signUp({
      email,
      password,
      options: { data: { username, birth_date: birthDate } },
    });
    if (res.data.session) this.session.set(res.data.session);
    return res;
  }

  async signIn(email: string, password: string) {
    const res = await this.supabase.auth.signInWithPassword({ email, password });
    if (res.data.session) this.session.set(res.data.session);
    return res;
  }

  async signOut() {
    const res = await this.supabase.auth.signOut();
    this.session.set(null);
    return res;
  }
}