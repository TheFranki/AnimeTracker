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
import { UsersPage } from './users-page/users-page';

export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home'
    },
    {
        path: 'home',
        component: Home,
        title: 'Otakumi',
        canActivate: [guestGuard]
    },
    {
        path: 'login',
        component: Login,
        title: 'Otakumi',
        canActivate: [guestGuard]
    },
    {
        path: 'signup',
        component: Signup,
        title: 'Otakumi',
        canActivate: [guestGuard]
    },
    {
        path: 'recover',
        component: Recover,
        title: 'Otakumi'
    },
    {
        path: 'reset-password',
        component: ResetPassword,
        title: 'Otakumi'
    },
    {
        path: 'homelogin',
        component: Homelogin,
        title: 'Otakumi',
        canActivate: [authGuard]
    },
    {
        path: 'profile',
        component: Profile,
        title: 'Otakumi',
        canActivate: [authGuard]
    },
    {
        path: 'usuarios',
        title: 'Otakumi',
        component: UsersPage,
        canActivate: [authGuard]
    },
    {
        path: 'anime/:id',
        component: AnimeDetailPage,
        title: 'Otakumi'
    },
    {
        path: 'u/:username',
        component: UserProfilePage,
        title: 'Otakumi',
        canActivate: [authGuard]
    },
    {
        path: 'search-anime',
        component: SearchAnime,
        title: 'Otakumi'
    },
    {
        path: '**',
        redirectTo: 'home'
    }
];