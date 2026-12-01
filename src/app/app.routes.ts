import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/dashboard/dashboard-page.component').then(
        ({ DashboardPageComponent }) => DashboardPageComponent,
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home',
      },
      {
        path: 'home',
        loadComponent: () =>
          import('./features/components/home/home').then(({ Home }) => Home),
      },
      {
        path: 'optylab',
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: 'orders',
          },
          {
            path: 'orders',
            children: [
              {
                path: '',
                pathMatch: 'full',
                loadComponent: () =>
                  import('./features/optylab/orders-list/orders-list.component').then(
                    ({ OrdersListComponent }) => OrdersListComponent,
                  ),
              },
              {
                path: 'new',
                loadComponent: () =>
                  import('./features/optylab/orders/order-configurator.component').then(
                    ({ OrderConfiguratorComponent }) => OrderConfiguratorComponent,
                  ),
              },
              {
                path: ':id',
                loadComponent: () =>
                  import('./features/optylab/orders/order-configurator.component').then(
                    ({ OrderConfiguratorComponent }) => OrderConfiguratorComponent,
                  ),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login-page.component').then(
        ({ LoginPageComponent }) => LoginPageComponent,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
