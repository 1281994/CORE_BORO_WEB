import { Routes } from '@angular/router';
import { authGuard, loginRedirectGuard } from './core/guards/auth.guard';

export const routes: Routes = [
	{
		path: 'login',
		canActivate: [loginRedirectGuard],
		loadComponent: () => import('./Modules/login/login').then((module) => module.Login),
	},
	{
		path: '',
		canActivate: [authGuard],
		loadComponent: () => import('./Modules/layout/layout').then((module) => module.Layout),
		children: [
			{
				path: 'home',
				loadComponent: () => import('./Modules/home/home').then((module) => module.Home),
			},
			{
				path: 'pic/:customerId/edit',
				loadComponent: () => import('./Modules/pic/Page/pic-edit.page').then((module) => module.PicEditPage),
			},
			{
				path: 'commerce-categories',
				loadComponent: () => import('./Modules/catalog/commerce/commerce').then((module) => module.Commerce),
			},
			{
				path: 'payment-history/:applicationId',
				loadComponent: () => import('./Modules/DebtRecovery/payment-history/payment-history').then((module) => module.PaymentHistory),
			},
			{
				path: 'credits-overdue',
				loadComponent: () => import('./Modules/DebtRecovery/credits-overdue/credits-overdue').then((module) => module.CreditsOverdue),
			},
			{
				path: '',
				redirectTo: 'home',
				pathMatch: 'full',
			},
		],
	},
	{
		path: '**',
		redirectTo: 'login',
	},
];
