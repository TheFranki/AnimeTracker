import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileService } from '../../services/profile';

@Component({
  selector: 'app-profile-link',
  imports: [RouterLink],
  templateUrl: './profile-link.html',
  styleUrl: './profile-link.css',
})
export class ProfileLink {
  private profile = inject(ProfileService);

  image = this.profile.avatar;
  name = this.profile.name;
}