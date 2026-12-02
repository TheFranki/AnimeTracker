import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Login } from './login/login';
import { Signup } from './signup/signup';
import { Recover } from './recover/recover';
import { Homelogin } from './homelogin/homelogin';
import { Profile } from './homelogin/profile/profile';
import { AnimeDetailPage } from './anime-detail/anime-detail';
import { authGuard, guestGuard } from './services/auth.guard';
import { UserProfilePage } from './user-profile/user-profile';

export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home'
    },
    {
        path: 'home',
        component: Home,
        canActivate: [guestGuard]
    },
    {
        path: 'login',
        title: 'My Anime Tracker',
        component: Login,
        canActivate: [guestGuard]
    },
    {
        path: 'signup',
        title: 'My Anime Tracker',
        component: Signup,
        canActivate: [guestGuard]
    },
    {
        path: 'recover',
        title: 'My Anime Tracker',
        component: Recover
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
        title: 'My Anime Tracker',
        component: AnimeDetailPage
    },
    {
        path: 'u/:username',
        title: 'My Anime Tracker',
        component: UserProfilePage,
        canActivate: [authGuard]
    },
    {
        path: '**',
        redirectTo: 'home'
    },
];