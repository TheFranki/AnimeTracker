import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Login } from './login/login';
import { Signup } from './signup/signup';
import { Homelogin } from './homelogin/homelogin';
import { Profile } from './homelogin/profile/profile';

export const routes: Routes = [
    {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full'
    },
    {
        path: 'home',
        component: Home
    },
    {
        path: 'login',
        component: Login
    },
    {
        path: 'signup',
        component: Signup
    },
    {
        path: 'homelogin',
        component: Homelogin
    },
    {
        path: 'profile',
        component: Profile
    }
];