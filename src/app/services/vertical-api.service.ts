import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class VerticalApiService {
  private http = inject(HttpClient);

  loginMobileWeb(dni: string, pin: string, deviceId: string): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}/auth/login-mobile`, {
      dni,
      pin,
      device_id: deviceId,
      platform: 'web',
      device_name: 'Navegador Web Bus',
    });
  }

  getLocations(bearerToken: string): Observable<any> {
    const headers = new HttpHeaders({ Authorization: `Bearer ${bearerToken}` });
    return this.http.get(`${environment.apiBaseUrl}/locations`, { headers });
  }

  busCheckIn(bearerToken: string, deviceId: string, payload: any): Observable<any> {
    const headers = new HttpHeaders({
      Authorization: `Bearer ${bearerToken}`,
      'X-Device-Id': deviceId,
    });
    return this.http.post(`${environment.verticalApiUrl}/bus-check-in`, payload, { headers });
  }

  getMagicSession(magicToken: string, date?: string): Observable<any> {
    const headers = new HttpHeaders({ 'X-Magic-Token': magicToken });
    let params = new HttpParams();
    if (date) params = params.set('date', date);
    return this.http.get(`${environment.verticalApiUrl}/session`, { headers, params });
  }

  magicCheckIn(magicToken: string, payload: any): Observable<any> {
    const headers = new HttpHeaders({ 'X-Magic-Token': magicToken });
    return this.http.post(`${environment.verticalApiUrl}/check-in`, payload, { headers });
  }

  getMagicLogsToday(magicToken: string, date?: string): Observable<any> {
    const headers = new HttpHeaders({ 'X-Magic-Token': magicToken });
    let params = new HttpParams();
    if (date) params = params.set('date', date);
    return this.http.get(`${environment.verticalApiUrl}/logs-today`, { headers, params });
  }
}
