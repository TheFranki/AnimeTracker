import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Catalog } from '../catalog/catalog';
import { ProfileService } from '../services/profile';

@Component({
  selector: 'app-homelogin',
  imports: [RouterLink, Catalog],
  styleUrl: './homelogin.css',
  templateUrl: './homelogin.html',
})
export class Homelogin {
  private profile = inject(ProfileService);

  profileImage = computed(() => this.profile.avatar());
  profileName = computed(() => this.profile.name());
}