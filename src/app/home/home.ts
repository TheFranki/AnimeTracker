// home.ts
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Landing } from '../shared/landing/landing';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Landing],
  templateUrl: './home.html',
})
export class Home {}