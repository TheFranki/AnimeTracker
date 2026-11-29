import { Injectable, signal } from '@angular/core';

const key = 'profile';

@Injectable({providedIn: 'root'})
export class ProfileService {
    readonly name = signal('usuario');
    readonly bio = signal('');
    readonly banner = signal<string | null>(null);
    readonly avatar = signal<string | null>(null);

    constructor(){
        try{
            const saved = localStorage.getItem(key);
            if(saved){
                const{name, bio, banner, avatar} = JSON.parse(saved);
                if(name) this.name.set(name);
                this.bio.set(bio ?? '');
                this.banner.set(banner ?? null);
                this.avatar.set(avatar ?? null);
            }
        }catch{}
    }

  update(data: { name: string; bio: string; banner: string | null; avatar: string | null }): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      return false;
    }
    this.name.set(data.name);
    this.bio.set(data.bio);
    this.banner.set(data.banner);
    this.avatar.set(data.avatar);
    return true;
  }
}