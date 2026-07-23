import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { GameStateService } from './game-state';
import { CreateRoomResponse, RoomExistsResponse } from '../models/rest-types';

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/rooms`;

  async createRoom(): Promise<string> {
    const response = await firstValueFrom(
      this.http.post<CreateRoomResponse>(this.baseUrl, {})
    );
    return response.code;
  }

  async roomExists(code: string): Promise<RoomExistsResponse> {
    return firstValueFrom(
      this.http.get<RoomExistsResponse>(`${this.baseUrl}/${code}/exists`)
    );
  }
}
