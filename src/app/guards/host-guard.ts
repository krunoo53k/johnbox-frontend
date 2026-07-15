import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { GameStateService } from '../services/game-state';

export const hostGuard = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const gameState = inject(GameStateService);
  const router = inject(Router);

  const code = route.params['code'];
  if (!code) {
    return router.parseUrl('/');
  }

  const stored = sessionStorage.getItem(`host_${code}`);
  if (stored) {
    const { playerId } = JSON.parse(stored);
    return true;
  }

  return router.parseUrl('/');
};
