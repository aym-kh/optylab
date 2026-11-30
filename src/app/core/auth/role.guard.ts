import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore, isUserRoleArray } from './auth.store';

export const roleGuard: CanActivateFn = (route, state) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const roles = route.data['roles'];

  if (!isUserRoleArray(roles)) {
    throw new Error('roleGuard requires route.data.roles to contain one or more valid roles');
  }

  const user = authStore.user();

  if (!user) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  return roles.includes(user.role);
};
