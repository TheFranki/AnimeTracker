import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Catalog } from '../catalog/catalog';

@Component({
  selector: 'app-home',
  imports: [RouterLink, Catalog],
  templateUrl: './home.html',
})
export class Home {}