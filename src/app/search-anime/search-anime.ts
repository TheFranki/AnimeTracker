// search-anime.ts
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Catalog } from '../catalog/catalog';
import { AuthService } from '../services/auth';
import { ProfileLink } from '../shared/profile-link/profile-link';

@Component({
  selector: 'app-search-anime',
  imports: [RouterLink, Catalog, ProfileLink],
  templateUrl: './search-anime.html',
})
export class SearchAnime {
  private auth = inject(AuthService);

  loggedIn = computed(() => !!this.auth.session());
  homeLink = computed(() => (this.loggedIn() ? '/homelogin' : '/home'));
}