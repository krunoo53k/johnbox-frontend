import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { GameStateService } from '../services/game-state';

export const authGuard = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const gameState = inject(GameStateService);
  const router = inject(Router);

  const code = route.params['code'];
  if (!code) {
    return router.parseUrl('/');
  }

  if (gameState.roomCode() === code) {
    return true;
  }

  return router.parseUrl('/');
};
