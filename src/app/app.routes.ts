import { Routes } from '@angular/router';
import { HomeComponent } from './app/home/home';
import { LobbyComponent } from './app/lobby/lobby';
import { GameComponent } from './app/game/game';
import { GameOverComponent } from './app/game-over/game-over';
import { ScoreRoundComponent } from './app/score-round/score-round';
import { authGuard } from './guards/auth-guard';
import { hostGuard } from './guards/host-guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'lobby/:code', component: LobbyComponent, canActivate: [authGuard] },
  { path: 'host/lobby/:code', component: LobbyComponent, canActivate: [authGuard, hostGuard] },
  { path: 'host/game/:code', component: GameComponent, canActivate: [authGuard, hostGuard] },
  { path: 'game/:code', component: GameComponent, canActivate: [authGuard] },
  { path: 'host/score/:code', component: ScoreRoundComponent, canActivate: [authGuard, hostGuard] },
  { path: 'score/:code', component: ScoreRoundComponent, canActivate: [authGuard] },
  { path: 'game-over/:code', component: GameOverComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: '' }
];
