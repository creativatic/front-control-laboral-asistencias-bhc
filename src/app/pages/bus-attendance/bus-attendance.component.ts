import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Html5Qrcode } from 'html5-qrcode';
import { VerticalApiService } from '../../services/vertical-api.service';
import { VerticalStorageService } from '../../services/vertical-storage.service';
import { SensoryFeedbackService } from '../../services/sensory-feedback.service';

interface ServiceGridCard {
  key: 'comensales' | 'movilidad' | 'eventos';
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
}

@Component({
  selector: 'app-bus-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="shell" [class.flash-ok]="flashState() === 'ok'" [class.flash-err]="flashState() === 'err'">
      <!-- Topbar -->
      <header class="topbar">
        <a routerLink="/" class="brand" style="text-decoration:none;color:inherit;">
          <div class="logo">SC</div>
          <div>
            <h1>SisControl BHC</h1>
            <span>Registro Personal • Bus / Garita</span>
          </div>
        </a>

        <div class="top-actions">
          @if (!isAuthenticated()) {
            <a routerLink="/eventos" class="btn-ghost" style="text-decoration:none;background:#ea580c;border-color:#ea580c;color:#ffffff;">Ver Registro de Eventos</a>
            <a routerLink="/personal" class="btn-ghost" style="text-decoration:none;background:#15803d;border-color:#15803d;color:#ffffff;">Registro Personal</a>
          } @else {
            <button type="button" (click)="logout()" class="btn-ghost">Salir ({{ user()?.document_number }})</button>
          }
        </div>
      </header>

      <main class="main-container">
        <!-- ========================================================= -->
        <!-- PASO 1: LOGIN / VINCULACIÓN DE EQUIPO (SI NO ESTÁ VINCULADO) -->
        <!-- ========================================================= -->
        @if (!isAuthenticated()) {
          <section class="primary-panel" style="max-width:440px;margin:20px auto;width:100%;">
            <div class="panel-header" style="margin-bottom:12px;">
              <div>
                <span class="chip-primary">Paso 1 • Vinculación de Dispositivo</span>
                <h2>Vincular Equipo (DNI + PIN)</h2>
              </div>
            </div>
            <p class="modal-sub" style="margin-bottom:14px;">
              Mismo acceso del aplicativo móvil (tope 6 meses o fin de contrato). Una vez vinculado podrás registrar tu asistencia.
            </p>

            @if (authError()) {
              <div class="alert-err" style="margin-bottom:12px;">{{ authError() }}</div>
            }

            <div class="field" style="margin-bottom:12px;">
              <label>DNI</label>
              <input type="text" inputmode="numeric" [ngModel]="loginDni()" (ngModelChange)="loginDni.set($event)" placeholder="Ej: 71342119" />
            </div>
            <div class="field" style="margin-bottom:16px;">
              <label>PIN (6 dígitos)</label>
              <input type="password" inputmode="numeric" maxlength="6" [ngModel]="loginPin()" (ngModelChange)="loginPin.set($event)" (keyup.enter)="login()" placeholder="••••••" />
            </div>

            <button type="button" (click)="login()" [disabled]="authLoading()" class="btn-submit full">
              {{ authLoading() ? 'Validando...' : 'Autorizar Dispositivo' }}
            </button>
            <p class="device-id-txt" style="margin-top:10px;">X-Device-Id: <code>{{ deviceId() | slice:0:14 }}...</code></p>
          </section>
        } @else {
          <!-- ========================================================= -->
          <!-- IDENTIDAD DEL PERSONAL FUERA DEL PANEL DE REGISTRO        -->
          <!-- ========================================================= -->
          <div style="background:#ffffff;border:1px solid #bbf7d0;border-left:4px solid #15803d;border-radius:14px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <strong style="display:block;font-size:15px;color:#111827;">{{ user()?.name }}</strong>
              <span style="font-size:12px;color:#15803d;font-weight:600;">{{ user()?.position || 'Personal' }} • DNI {{ user()?.document_number }}</span>
            </div>
            <span class="gps-pill" [class.gps-ready]="gpsReady()">
              {{ gpsReady() ? 'GPS listo (' + gpsCoordsText() + ')' : 'GPS pendiente' }}
            </span>
          </div>

          <!-- ========================================================= -->
          <!-- PASO 2: REGISTRO DE ASISTENCIA (SOLO TRAS VINCULAR EQUIPO) -->
          <!-- ========================================================= -->
          <section class="primary-panel">
            <div class="panel-header">
              <div>
                <span class="chip-primary">Asistencia Personal • Bus / Garita</span>
                <h2>Registro de Asistencia</h2>
              </div>
              <button type="button" (click)="refreshGps()" class="btn-ghost" style="padding:6px 12px;font-size:11px;">
                📍 Actualizar GPS
              </button>
            </div>

            @if (gpsError()) {
              <div class="alert-err" style="margin-bottom:12px;">{{ gpsError() }}</div>
            }

            @if (!canMarkOthers()) {
              <div style="margin-bottom:12px;padding:10px 12px;border-radius:10px;background:#f0fdf4;border:1px solid #86efac;color:#166534;font-size:12px;font-weight:600;">
                🔒 Marcación Individual: Tu cuenta solo permite registrar tu propia asistencia ({{ user()?.document_number }}).
              </div>
            }

          <!-- CSS Grid Nativo de Controles -->
          <div class="attendance-grid">
            <!-- Lugar de Trabajo -->
            <div class="field">
              <label>Seleccionar Lugar de Trabajo *</label>
              <select [ngModel]="selectedLocationId()" (ngModelChange)="selectedLocationId.set($event)">
                <option [ngValue]="null">Seleccione planta o sede...</option>
                @for (l of locations(); track l.id) {
                  <option [ngValue]="l.id">{{ l.name }}</option>
                }
              </select>
            </div>

            <!-- Tipo de Marcación -->
            <div class="field">
              <label>Tipo de Marcación *</label>
              <div class="seg-3">
                <button type="button" [class.active]="markType() === 'auto'" (click)="markType.set('auto')">Automático</button>
                <button type="button" [class.active]="markType() === 'in'" (click)="markType.set('in')">Ingreso</button>
                <button type="button" [class.active]="markType() === 'out'" (click)="markType.set('out')">Salida</button>
              </div>
            </div>
          </div>

          <!-- Selector de Método: QR solo habilitado para Supervisor/Admin/Gerencia -->
          @if (canMarkOthers()) {
            <div class="method-tabs">
              <button type="button" [class.active]="captureMode() === 'qr'" (click)="captureMode.set('qr')">
                📷 Código QR
              </button>
              <button type="button" [class.active]="captureMode() === 'dni'" (click)="captureMode.set('dni')">
                🪪 DNI / Documento
              </button>
            </div>
          }

          <!-- Modo QR (Solo Supervisor/Admin/Gerencia) -->
          @if (canMarkOthers() && captureMode() === 'qr') {
            <div class="capture-box">
              <input
                type="text"
                [ngModel]="qrToken()"
                (ngModelChange)="qrToken.set($event)"
                (keyup.enter)="submitBusMark()"
                placeholder="Escanee QR del fotocheck o pegue el token..."
                class="input-lg"
                autofocus
              />
              <div class="cam-row">
                <button type="button" (click)="toggleCamera()" class="btn-cam">
                  {{ cameraActive() ? 'Cerrar Cámara' : 'Abrir Cámara QR' }}
                </button>
                <button type="button" (click)="submitBusMark()" [disabled]="marking() || !canSubmit()" class="btn-submit">
                  {{ marking() ? 'Registrando...' : 'Registrar Marcación' }}
                </button>
              </div>

              @defer (when cameraActive()) {
                <div id="bus-qr-reader" class="qr-viewport" [style.display]="cameraActive() ? 'block' : 'none'"></div>
              }
            </div>
          }

          <!-- Modo DNI / Documento (Directo y rápido para personal individual) -->
          @if (!canMarkOthers() || captureMode() === 'dni') {
            <div class="capture-box">
              <label class="field-lbl">Número de Documento</label>
              <input
                type="text"
                inputmode="numeric"
                maxlength="12"
                [readonly]="!canMarkOthers()"
                [ngModel]="docNumber()"
                (ngModelChange)="docNumber.set($event)"
                (keyup.enter)="submitBusMark()"
                placeholder="Ingrese DNI (8 dígitos)..."
                class="input-lg mono"
              />
              <button type="button" (click)="submitBusMark()" [disabled]="marking() || !canSubmit()" class="btn-submit full">
                {{ marking() ? 'Capturando GPS y Marcando...' : 'Registrar Asistencia en Bus' }}
              </button>
            </div>
          }

          @if (errorMsg()) {
            <div class="alert-err">{{ errorMsg() }}</div>
          }

          @if (lastSuccessMsg()) {
            <div class="alert-ok">
              <strong>✔ {{ lastSuccessMsg() }}</strong>
              <span>GPS: {{ gpsCoordsText() }}</span>
            </div>
          }
          </section>
        }
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f8faf9; color: #111827; font-family: system-ui, -apple-system, sans-serif; }
    .shell { min-height: 100vh; transition: background-color 0.25s ease; }
    .shell.flash-ok { background: #dcfce7; }
    .shell.flash-err { background: #fee2e2; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 20px; background: #ffffff; border-bottom: 1px solid #e2e8f0; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .logo { width: 38px; height: 38px; border-radius: 10px; background: #15803d; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 800; }
    .brand h1 { margin: 0; font-size: 15px; color: #111827; }
    .brand span { font-size: 11px; color: #64748b; }
    .top-actions { display: flex; align-items: center; gap: 8px; }
    .gps-pill { font-size: 11px; font-weight: 600; padding: 5px 10px; border-radius: 999px; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .gps-pill.gps-ready { background: #dcfce7; color: #166534; border-color: #86efac; }
    .btn-ghost, .btn-link-device { border: 1px solid #cbd5e1; background: #ffffff; color: #1e293b; padding: 7px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .btn-ghost:hover, .btn-link-device:hover { background: #f0fdf4; border-color: #16a34a; color: #166534; }
    .main-container { max-width: 1060px; margin: 0 auto; padding: 20px 16px 40px; display: flex; flex-direction: column; gap: 24px; }
    .primary-panel { background: #ffffff; border: 1px solid #e2e8f0; border-top: 4px solid #15803d; border-radius: 16px; padding: 22px; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05); }
    .panel-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; }
    .chip-primary { display: inline-block; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #166534; background: #dcfce7; padding: 4px 10px; border-radius: 999px; margin-bottom: 6px; }
    .panel-header h2 { margin: 0; font-size: 20px; color: #111827; }
    .worker-pill { background: #f0fdf4; border: 1px solid #bbf7d0; padding: 8px 14px; border-radius: 12px; text-align: right; }
    .worker-pill strong { display: block; font-size: 13px; color: #14532d; }
    .worker-pill span { font-size: 11px; color: #166534; }
    .auth-alert-btn { background: #f0fdf4; border: 1px solid #16a34a; color: #166534; padding: 9px 14px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .auth-alert-btn:hover { background: #dcfce7; }
    .attendance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; margin-bottom: 16px; }
    .field label, .field-lbl { display: block; font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
    .field select, .field input { width: 100%; box-sizing: border-box; padding: 12px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #111827; font-size: 14px; outline: none; }
    .field select:focus, .field input:focus { border-color: #15803d; box-shadow: 0 0 0 2px rgba(21, 128, 61, 0.15); }
    .seg-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .seg-3 button { padding: 11px 8px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #374151; font-size: 12px; font-weight: 700; cursor: pointer; }
    .seg-3 button.active { background: #15803d; border-color: #15803d; color: #ffffff; }
    .method-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
    .method-tabs button { padding: 12px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #475569; font-size: 13px; font-weight: 700; cursor: pointer; }
    .method-tabs button.active { background: #f0fdf4; border-color: #15803d; color: #166534; }
    .capture-box { background: #f8faf9; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
    .input-lg { width: 100%; box-sizing: border-box; padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #111827; font-size: 16px; outline: none; }
    .input-lg:focus { border-color: #15803d; box-shadow: 0 0 0 2px rgba(21, 128, 61, 0.15); }
    .input-lg.mono { font-family: monospace; letter-spacing: 2px; text-align: center; font-size: 18px; }
    .cam-row { display: grid; grid-template-columns: auto 1fr; gap: 10px; }
    .btn-cam { background: #ffffff; color: #166534; border: 1px solid #86efac; padding: 12px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .btn-cam:hover { background: #f0fdf4; }
    .btn-submit { background: #15803d; color: #ffffff; border: none; padding: 14px 18px; border-radius: 10px; font-size: 14px; font-weight: 700; cursor: pointer; }
    .btn-submit:hover:not(:disabled) { background: #166534; }
    .btn-submit.full { width: 100%; }
    .btn-submit:disabled { opacity: 0.45; cursor: not-allowed; }
    .qr-viewport { border-radius: 10px; overflow: hidden; margin-top: 4px; border: 1px solid #cbd5e1; }
    .alert-err { margin-top: 12px; background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 11px 14px; border-radius: 10px; font-size: 12px; font-weight: 600; }
    .alert-ok { margin-top: 12px; background: #f0fdf4; border: 1px solid #86efac; color: #166534; padding: 12px 14px; border-radius: 10px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .services-section { display: flex; flex-direction: column; gap: 14px; }
    .section-head h3 { margin: 0; font-size: 16px; color: #111827; }
    .section-head p { margin: 4px 0 0; font-size: 12px; color: #64748b; }
    .css-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .grid-card { text-align: left; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; cursor: pointer; transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease; color: #111827; }
    .grid-card:hover { transform: translateY(-2px); border-color: #15803d; box-shadow: 0 6px 16px rgba(21, 128, 61, 0.08); }
    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .card-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 4px 9px; border-radius: 999px; background: #dcfce7; color: #166534; }
    .grid-card h4 { margin: 0 0 6px; font-size: 16px; color: #111827; }
    .grid-card p { margin: 0; font-size: 12px; color: #64748b; line-height: 1.45; }
    .modal-backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(2px); display: flex; align-items: center; justify-content: center; padding: 16px; }
    .modal-card { width: 100%; max-width: 400px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px; display: flex; flex-direction: column; gap: 14px; box-shadow: 0 20px 40px rgba(15, 23, 42, 0.15); }
    .modal-head { display: flex; justify-content: space-between; align-items: center; }
    .modal-head h3 { margin: 0; font-size: 16px; color: #111827; }
    .close-btn { background: none; border: none; color: #64748b; font-size: 18px; cursor: pointer; }
    .modal-sub { margin: 0; font-size: 12px; color: #64748b; }
    .device-id-txt { margin: 0; text-align: center; font-size: 11px; color: #64748b; }
  `]
})
export class BusAttendanceComponent implements OnInit {
  private api = inject(VerticalApiService);
  private storage = inject(VerticalStorageService);
  private sensory = inject(SensoryFeedbackService);
  private router = inject(Router);

  // Signals de estado reactivo
  deviceId = signal('');
  token = signal<string | null>(null);
  user = signal<any | null>(null);
  isAuthenticated = computed(() => !!this.token());

  locations = signal<{ id: number; name: string }[]>([]);
  selectedLocationId = signal<number | null>(null);
  markType = signal<'auto' | 'in' | 'out'>('auto');
  captureMode = signal<'qr' | 'dni'>('dni');
  qrToken = signal('');
  docNumber = signal('');

  gpsLat = signal<number | null>(null);
  gpsLng = signal<number | null>(null);
  gpsReady = signal(false);
  gpsError = signal('');
  gpsCoordsText = computed(() =>
    this.gpsLat() !== null && this.gpsLng() !== null
      ? `${this.gpsLat()!.toFixed(5)}, ${this.gpsLng()!.toFixed(5)}`
      : 'Sin ubicación'
  );
  canMarkOthers = computed(() => {
    const roles: string[] = (this.user()?.roles || []).map((r: string) => String(r).toLowerCase());
    return roles.some((r) =>
      r.includes('superadmin') || r.includes('admin') || r.includes('supervisor') || r.includes('geren') || r.includes('rrhh')
    );
  });

  marking = signal(false);
  errorMsg = signal('');
  lastSuccessMsg = signal('');
  flashState = signal<'none' | 'ok' | 'err'>('none');

  cameraActive = signal(false);
  private html5Qr: Html5Qrcode | null = null;

  // Modal Auth
  showAuthModal = signal(false);
  loginDni = signal('');
  loginPin = signal('');
  authLoading = signal(false);
  authError = signal('');

  // Modal Magic Link Rápido desde la CSS Grid
  activeServiceCard = signal<ServiceGridCard | null>(null);
  magicInput = signal('');

  canSubmit = computed(() => {
    if (!this.selectedLocationId()) return false;
    return this.captureMode() === 'qr'
      ? this.qrToken().trim().length > 0
      : this.docNumber().trim().length >= 6;
  });

  serviceCards: ServiceGridCard[] = [
    {
      key: 'comensales',
      title: 'Comensales (Comedor)',
      subtitle: 'Desayuno, Almuerzo y Cena validado contra programación Excel + excepción en celular.',
      badge: 'Magic Link',
      accent: 'amber'
    },
    {
      key: 'movilidad',
      title: 'Movilidad 80/20 (Subida / Bajada)',
      subtitle: 'Control de abordaje por ruta y paraderos (80% base / 20% intermedios) con GPS.',
      badge: 'Magic Link',
      accent: 'teal'
    },
    {
      key: 'eventos',
      title: 'Eventos y Capacitaciones',
      subtitle: 'Asistencia abierta dentro de ventana horaria (ej. 4h) con lista opcional de invitados.',
      badge: 'Magic Link',
      accent: 'indigo'
    }
  ];

  async ngOnInit(): Promise<void> {
    this.deviceId.set(await this.storage.getOrCreateDeviceId());
    const savedToken = this.storage.getAuthToken();
    const savedUser = this.storage.getAuthUser();
    if (savedToken && savedUser) {
      this.token.set(savedToken);
      this.user.set(savedUser);
      this.docNumber.set(savedUser.document_number || '');
      this.selectedLocationId.set(savedUser.location_id ?? null);
      this.loadLocations(savedToken);
    }
    this.refreshGps();
  }

  refreshGps(): Promise<boolean> {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        this.gpsReady.set(false);
        this.gpsError.set('Tu navegador no soporta geolocalización.');
        resolve(false);
        return;
      }
      this.gpsError.set('');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.gpsLat.set(pos.coords.latitude);
          this.gpsLng.set(pos.coords.longitude);
          this.gpsReady.set(true);
          this.gpsError.set('');
          resolve(true);
        },
        (err) => {
          this.gpsReady.set(false);
          if (err.code === 1) {
            this.gpsError.set('Permiso de ubicación denegado o bloqueado por conexión HTTP sin HTTPS.');
          } else {
            this.gpsError.set('No se pudo obtener la ubicación GPS actual. Presiona "Actualizar GPS".');
          }
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
      );
    });
  }

  login(): void {
    this.authError.set('');
    if (!this.loginDni().trim() || this.loginPin().trim().length !== 6) {
      this.authError.set('Ingrese su DNI y PIN numérico de 6 dígitos.');
      return;
    }
    this.authLoading.set(true);
    this.api.loginMobileWeb(this.loginDni().trim(), this.loginPin().trim(), this.deviceId()).subscribe({
      next: (res) => {
        this.authLoading.set(false);
        this.token.set(res.access_token);
        this.user.set(res.user);
        this.storage.setAuthSession(res.access_token, res.user);
        this.docNumber.set(res.user?.document_number || '');
        this.selectedLocationId.set(res.user?.location_id ?? null);
        this.showAuthModal.set(false);
        this.loadLocations(res.access_token);
      },
      error: (err) => {
        this.authLoading.set(false);
        this.authError.set(err.error?.message || 'Credenciales inválidas o dispositivo pendiente de autorización.');
      }
    });
  }

  loadLocations(bearer: string): void {
    this.api.getLocations(bearer).subscribe({
      next: (res) => {
        const list = res.data || res || [];
        this.locations.set(list);
        if (!this.selectedLocationId() && list.length > 0) {
          this.selectedLocationId.set(list[0].id);
        }
      }
    });
  }

  async submitBusMark(): Promise<void> {
    if (!this.isAuthenticated()) {
      this.showAuthModal.set(true);
      return;
    }
    if (!this.canSubmit()) return;

    this.marking.set(true);
    this.errorMsg.set('');
    this.lastSuccessMsg.set('');

    if (!this.gpsReady() || this.gpsLat() === null || this.gpsLng() === null) {
      await this.refreshGps();
    }
    if (this.gpsLat() === null || this.gpsLng() === null) {
      this.marking.set(false);
      this.errorMsg.set(this.gpsError() || 'Se requiere ubicación GPS activa para registrar asistencia.');
      this.triggerFlash('err');
      return;
    }

    const payload: any = {
      latitude: this.gpsLat(),
      longitude: this.gpsLng(),
      type: this.markType(),
      location_id: this.selectedLocationId(),
    };

    if (!this.canMarkOthers()) {
      payload.document_number = this.user()?.document_number || this.docNumber().trim();
    } else if (this.captureMode() === 'qr') {
      payload.qr_code_token = this.qrToken().trim();
    } else {
      payload.document_number = this.docNumber().trim();
    }

    this.api.busCheckIn(this.token()!, this.deviceId(), payload).subscribe({
      next: (res) => {
        this.marking.set(false);
        this.qrToken.set('');
        const hora = new Date().toLocaleTimeString();
        this.lastSuccessMsg.set(res.message || `Asistencia registrada a las ${hora}`);
        this.triggerFlash('ok');
        this.sensory.playTone('success');
      },
      error: (err) => {
        this.marking.set(false);
        this.errorMsg.set(err.error?.message || 'No se pudo registrar la marcación.');
        this.triggerFlash('err');
        this.sensory.playTone('error');
      }
    });
  }

  async toggleCamera(): Promise<void> {
    if (this.cameraActive()) {
      if (this.html5Qr) {
        try { await this.html5Qr.stop(); } catch {}
        this.html5Qr = null;
      }
      this.cameraActive.set(false);
      return;
    }
    this.cameraActive.set(true);
    setTimeout(async () => {
      try {
        this.html5Qr = new Html5Qrcode('bus-qr-reader');
        await this.html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decoded) => {
            this.qrToken.set(decoded);
            this.toggleCamera();
            this.submitBusMark();
          },
          () => {}
        );
      } catch {
        this.cameraActive.set(false);
      }
    }, 150);
  }

  selectServiceCard(card: ServiceGridCard): void {
    this.magicInput.set('');
    this.activeServiceCard.set(card);
  }

  openMagicRoute(): void {
    const raw = this.magicInput().trim();
    if (!raw) return;
    let token = raw;
    const matchOp = raw.match(/\/op\/([^/?#]+)/);
    const matchQuery = raw.match(/[?&]token=([^&]+)/);
    if (matchOp) token = matchOp[1];
    else if (matchQuery) token = matchQuery[1];

    this.activeServiceCard.set(null);
    this.router.navigate(['/op', token]);
  }

  logout(): void {
    this.storage.clearAuthSession();
    this.token.set(null);
    this.user.set(null);
    this.lastSuccessMsg.set('');
  }

  private triggerFlash(type: 'ok' | 'err'): void {
    this.flashState.set(type);
    setTimeout(() => this.flashState.set('none'), 1500);
  }
}
