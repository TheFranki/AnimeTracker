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
import { SearchAnime } from './search-anime/search-anime';
import { ResetPassword } from './reset-password/reset-password';

export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home'
    },
    {
        path: 'home',
        component: Home,
        title: 'My Anime Tracker',
        canActivate: [guestGuard]
    },
    {
        path: 'login',
        component: Login,
        title: 'My Anime Tracker',
        canActivate: [guestGuard]
    },
    {
        path: 'signup',
        component: Signup,
        title: 'My Anime Tracker',
        canActivate: [guestGuard]
    },
    {
        path: 'recover',
        component: Recover,
        title: 'My Anime Tracker'
    },
    {
        path: 'reset-password',
        component: ResetPassword,
        title: 'My Anime Tracker'
    },
    {
        path: 'homelogin',
        component: Homelogin,
        title: 'My Anime Tracker',
        canActivate: [authGuard]
    },
    {
        path: 'profile',
        component: Profile,
        title: 'My Anime Tracker',
        canActivate: [authGuard]
    },
    {
        path: 'anime/:id',
        component: AnimeDetailPage,
        title: 'My Anime Tracker'
    },
    {
        path: 'u/:username',
        component: UserProfilePage,
        title: 'My Anime Tracker',
        canActivate: [authGuard]
    },
    {
        path: 'search-anime',
        component: SearchAnime,
        title: 'My Anime Tracker'
    },
    {
        path: '**',
        redirectTo: 'home'
    }
];