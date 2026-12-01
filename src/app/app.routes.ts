import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Login } from './login/login';
import { Signup } from './signup/signup';
import { Homelogin } from './homelogin/homelogin';
import { Profile } from './homelogin/profile/profile';
import { authGuard, guestGuard } from './services/auth.guard';
import { AnimeDetailPage } from './anime-detail/anime-detail';

export const routes: Routes = [
    {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full'
    },
    {
        path: 'home',
        component: Home,
        canActivate: [guestGuard]
    },
    {
        path: 'login',
        component: Login,
        canActivate: [guestGuard]
    },
    {
        path: 'signup',
        component: Signup,
        canActivate: [guestGuard]
    },
    {
        path: 'homelogin',
        component: Homelogin,
        canActivate: [authGuard]
    },
    {
        path: 'profile',
        component: Profile,
        canActivate: [authGuard]
    },
    {
        path: 'anime/:id',
        component: AnimeDetailPage
    }
];