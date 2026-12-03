// homelogin.ts
import { Component } from '@angular/core';
import { Landing } from '../shared/landing/landing';
import { ProfileLink } from '../shared/profile-link/profile-link';

@Component({
  imports: [Landing, ProfileLink],
  selector: 'app-homelogin',
  templateUrl: './homelogin.html',
})
export class Homelogin {}