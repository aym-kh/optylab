import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { isUserRoleArray } from '../../util/helpers';

export const roleGuard: CanActivateFn = async (route, state) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);
  const roles = route.data['roles'];

  if (!isUserRoleArray(roles)) {
    throw new Error('roleGuard requires route.data.roles to contain one or more valid roles');
  }

  await authStore.initialize();

  const user = authStore.user();

  if (!user) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  return roles.includes(user.role);
};
