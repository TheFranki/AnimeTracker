import { Component, input } from '@angular/core';

@Component({
  selector: 'app-profile-card',
  templateUrl: './profile-card.html',
  styleUrl: './profile-card.css',
})

export class ProfileCard {
  banner = input<string | null>(null);
  avatar = input<string | null>(null);
  name = input('');
  bio = input('');
  since = input('');
  notice = input('');

  secretTap = input(false);
}