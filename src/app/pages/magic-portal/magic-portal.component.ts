import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Html5Qrcode } from 'html5-qrcode';
import { VerticalApiService } from '../../services/vertical-api.service';
import { VerticalStorageService } from '../../services/vertical-storage.service';
import { SensoryFeedbackService } from '../../services/sensory-feedback.service';

@Component({
  selector: 'app-magic-portal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="portal-shell"
      [class.flash-ok]="flashState() === 'ok'"
      [class.flash-warn]="flashState() === 'warn'"
      [class.flash-err]="flashState() === 'err'">

      <!-- Barra Superior -->
      <header class="topbar">
        <div>
          <h1>{{ sessionData()?.context?.name || 'Control Operativo BHC' }}</h1>
          @if (sessionData(); as sd) {
            <span class="meta">
              {{ sd.module_type | uppercase }} • Encargado: {{ sd.manager_name }}
            </span>
          }
        </div>
        <div class="status-pills">
          <a routerLink="/" class="pill-link">Inicio</a>
          <span class="pill" [class.pill-off]="!isOnline()">{{ isOnline() ? 'Online' : 'Offline' }}</span>
          @if (offlineCount() > 0) {
            <button (click)="syncOfflineQueue()" class="pill pill-pending">
              Pendientes: {{ offlineCount() }} (Sincronizar)
            </button>
          }
        </div>
      </header>

      <!-- Pantalla Bloqueada (401 Expirado / Revocado) -->
      @if (tokenInvalid()) {
        <main class="center-box">
          <div class="card locked-card">
            <h2>Acceso No Válido</h2>
            <p>Este enlace o token ha expirado, fue revocado o no existe. Solicite un nuevo enlace a Operaciones / RR. HH.</p>
            <a routerLink="/eventos" class="btn-retry" style="display:inline-block;margin-top:12px;text-decoration:none;">Ingresar otro Token</a>
          </div>
        </main>
      }

      <!-- Error de conexión / servidor sin caché -->
      @if (!loading() && !tokenInvalid() && !sessionData() && loadErrorMsg()) {
        <main class="center-box">
          <div class="card locked-card">
            <h2>No se pudo cargar la sesión</h2>
            <p>{{ loadErrorMsg() }}</p>
            <button type="button" (click)="loadSession()" class="btn-retry">Reintentar</button>
          </div>
        </main>
      }

      <!-- Cargando -->
      @if (loading() && !tokenInvalid() && !sessionData()) {
        <main class="center-box">
          <p class="loading-text">Cargando sesión operativa...</p>
        </main>
      }

      <!-- Contenido Operativo -->
      @if (sessionData(); as sd) {
        @if (!tokenInvalid()) {
          <main class="main-wrap">

            <!-- A) Comensales: Turno -->
            @if (sd.module_type === 'comensales') {
              <section class="control-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
                  <label style="margin:0;">Turno de Comedor</label>
                  <span class="badge-open">
                    Programados: {{ sd.context?.scheduled_count ?? 0 }} • Registrados: {{ logsToday().length }}
                  </span>
                </div>
                <div class="seg-3">
                  <button [class.active]="shiftLabel() === 'DESAYUNO'" (click)="shiftLabel.set('DESAYUNO')">Desayuno</button>
                  <button [class.active]="shiftLabel() === 'ALMUERZO'" (click)="shiftLabel.set('ALMUERZO')">Almuerzo</button>
                  <button [class.active]="shiftLabel() === 'CENA'" (click)="shiftLabel.set('CENA')">Cena</button>
                </div>
              </section>
            }

            <!-- B) Movilidad: Sentido (Subida/Bajada) + Paradero 80/20 -->
            @if (sd.module_type === 'movilidad') {
              <section class="control-card">
                <label>Sentido de Viaje</label>
                <div class="seg-2">
                  <button [class.active]="tripDirection() === 'subida'" (click)="tripDirection.set('subida')">Subida a Mina</button>
                  <button [class.active]="tripDirection() === 'bajada'" (click)="tripDirection.set('bajada')">Bajada a Ciudad</button>
                </div>

                <label style="margin-top: 10px;">Paradero Actual (80% Base / 20% Ruta)</label>
                <div class="cp-chips">
                  @for (cp of sd.checkpoints || []; track cp.id) {
                    <button
                      [class.active]="selectedCheckpointId() === cp.id"
                      (click)="selectedCheckpointId.set(cp.id)">
                      {{ cp.name }}
                      @if (cp.is_primary_base) { <small>(80%)</small> }
                    </button>
                  }
                </div>
              </section>
            }

            <!-- C) Eventos / Charlas: Ventana Horaria -->
            @if (sd.module_type === 'eventos') {
              <section class="control-card event-info">
                <div>
                  <strong>Asistencia Abierta ({{ sd.context?.duration_hours || 'Libre' }}h)</strong>
                  @if (sd.context?.end_datetime) {
                    <p>Ventana activa hasta: {{ sd.context.end_datetime | date:'dd/MM HH:mm' }}</p>
                  }
                </div>
                <span class="badge-open">Lista Opcional</span>
              </section>
            }

            <!-- MOTOR ÚNICO DE CAPTURA RÁPIDA (3 MODOS) -->
            <section class="capture-card">
              <div class="mode-tabs">
                <button [class.active]="captureMode() === 'qr_fotocheck'" (click)="setMode('qr_fotocheck')">QR / Fotocheck</button>
                <button [class.active]="captureMode() === 'dni'" (click)="setMode('dni')">DNI (8 Dígitos)</button>
                <button [class.active]="captureMode() === 'nombre_filtrado'" (click)="setMode('nombre_filtrado')">Por Nombre</button>
              </div>

              <!-- MODO 1: Escáner QR / Cámara -->
              @if (captureMode() === 'qr_fotocheck') {
                <div class="mode-body">
                  <input #qrInput type="text" [(ngModel)]="qrValue" (keyup.enter)="submitQr()"
                    placeholder="Escanee QR o código de barras del fotocheck..." class="big-input" autofocus />
                  <div class="cam-actions">
                    <button type="button" (click)="toggleCamera()" class="btn-cam">
                      {{ cameraActive() ? 'Cerrar Cámara' : 'Usar Cámara Web' }}
                    </button>
                  </div>
                  <div id="qr-reader" [style.display]="cameraActive() ? 'block' : 'none'" class="qr-box"></div>
                </div>
              }

              <!-- MODO 2: DNI Auto-disparo a 8 dígitos -->
              @if (captureMode() === 'dni') {
                <div class="mode-body">
                  <input type="text" inputmode="numeric" maxlength="8" [(ngModel)]="dniValue"
                    (ngModelChange)="onDniInput($event)"
                    placeholder="Digite 8 dígitos del DNI..." class="big-input mono" />
                  <small class="hint">Se registra automáticamente al completar 8 dígitos.</small>
                </div>
              }

              <!-- MODO 3: Autocomplete en memoria -->
              @if (captureMode() === 'nombre_filtrado') {
                <div class="mode-body">
                  <input type="text" [(ngModel)]="nameQuery" (ngModelChange)="filterWorkers()"
                    placeholder="Buscar por apellidos o nombres..." class="big-input" />
                  @if (filteredWorkers().length > 0) {
                    <div class="ac-list">
                      @for (w of filteredWorkers(); track w.id) {
                        <button (click)="selectWorker(w)" class="ac-item">
                          <strong>{{ w.full_name }}</strong>
                          <span>DNI: {{ w.document_number }} • {{ w.position }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </section>

            <!-- TARJETA CONFIRMACIÓN EXCEPCIÓN (COMENSALES / RUTA) -->
            @if (pendingExceptionPayload()) {
              <section class="exception-card">
                <strong>⚠ No figura en programación</strong>
                <p>{{ lastFeedbackMsg() }}</p>
                <div class="exc-actions">
                  <button (click)="cancelException()" class="btn-cancel">Cancelar</button>
                  <button (click)="confirmException()" class="btn-exc">Autorizar Excepción</button>
                </div>
              </section>
            }

            <!-- FEEDBACK ÚLTIMA MARCACIÓN -->
            @if (lastFeedbackMsg() && !pendingExceptionPayload()) {
              <section class="feedback-banner" [ngClass]="'fb-' + lastFeedbackType()">
                {{ lastFeedbackMsg() }}
              </section>
            }

            <!-- ÚLTIMAS MARCACIONES DEL DÍA -->
            <section class="logs-card">
              <div class="logs-head">
                <h3>Registros de Hoy ({{ logsToday().length }})</h3>
                <button (click)="loadLogsToday()" class="btn-refresh">Actualizar</button>
              </div>
              @for (l of logsToday() | slice:0:15; track l.id || $index) {
                <div class="log-row">
                  <div>
                    <strong>{{ l.employee?.first_name }} {{ l.employee?.last_name }}</strong>
                    <span>{{ l.employee?.document_number }} • {{ l.captured_at | date:'HH:mm:ss' }}</span>
                  </div>
                  @if (l.is_unplanned) {
                    <span class="tag-warn">No Planificada</span>
                  } @else {
                    <span class="tag-ok">OK</span>
                  }
                </div>
              }
            </section>
          </main>
        }
      }
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f8faf9; color: #111827; font-family: system-ui, -apple-system, sans-serif; }
    .portal-shell { min-height: 100vh; transition: background-color 0.2s ease; padding-bottom: 32px; }
    .portal-shell.flash-ok { background: #dcfce7; }
    .portal-shell.flash-warn { background: #fef3c7; }
    .portal-shell.flash-err { background: #fee2e2; }
    .topbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 12px 16px; background: #ffffff; border-bottom: 2px solid #15803d; position: sticky; top: 0; z-index: 20; }
    .topbar h1 { margin: 0; font-size: 14px; font-weight: 700; color: #111827; }
    .topbar .meta { font-size: 11px; color: #64748b; }
    .status-pills { display: flex; gap: 6px; align-items: center; }
    .pill-link { text-decoration: none; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: #ffffff; color: #15803d; border: 1px solid #15803d; }
    .pill { font-size: 10px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .pill-off { background: #fee2e2; color: #b91c1c; border-color: #fecaca; }
    .pill-pending { background: #fef3c7; color: #92400e; border-color: #fde68a; cursor: pointer; }
    .center-box { padding: 32px 16px; display: flex; justify-content: center; }
    .locked-card { background: #ffffff; border: 1px solid #fecaca; border-top: 4px solid #dc2626; padding: 24px; border-radius: 16px; max-width: 400px; text-align: center; color: #111827; }
    .btn-retry { margin-top: 12px; background: #15803d; color: #ffffff; border: none; padding: 10px 16px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .loading-text { color: #166534; font-weight: 600; }
    .main-wrap { max-width: 560px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 14px; }
    .control-card, .capture-card, .logs-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04); }
    .capture-card { border-top: 3px solid #15803d; }
    label { display: block; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; margin-bottom: 6px; }
    .seg-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .seg-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .seg-2 button, .seg-3 button { padding: 10px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #374151; font-weight: 700; font-size: 12px; cursor: pointer; }
    .seg-2 button.active, .seg-3 button.active { background: #15803d; border-color: #15803d; color: #ffffff; }
    .cp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .cp-chips button { padding: 8px 10px; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; color: #374151; font-size: 12px; cursor: pointer; }
    .cp-chips button.active { background: #15803d; border-color: #15803d; color: #ffffff; font-weight: 700; }
    .event-info { display: flex; justify-content: space-between; align-items: center; }
    .event-info p { margin: 2px 0 0; font-size: 11px; color: #64748b; }
    .badge-open { background: #dcfce7; color: #166534; border: 1px solid #86efac; font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: 8px; }
    .mode-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 12px; }
    .mode-tabs button { padding: 10px 4px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8faf9; color: #475569; font-size: 11px; font-weight: 700; cursor: pointer; }
    .mode-tabs button.active { background: #15803d; color: #ffffff; border-color: #15803d; }
    .big-input { width: 100%; box-sizing: border-box; padding: 14px; border-radius: 12px; border: 1px solid #cbd5e1; background: #f8faf9; color: #111827; font-size: 16px; outline: none; }
    .big-input:focus { border-color: #15803d; background: #ffffff; box-shadow: 0 0 0 2px rgba(21, 128, 61, 0.15); }
    .big-input.mono { font-family: monospace; letter-spacing: 3px; font-size: 20px; text-align: center; }
    .hint { display: block; text-align: center; margin-top: 6px; font-size: 11px; color: #64748b; }
    .cam-actions { margin-top: 10px; display: flex; justify-content: flex-end; }
    .btn-cam { background: #f0fdf4; color: #166534; border: 1px solid #86efac; padding: 8px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .qr-box { margin-top: 10px; border-radius: 12px; overflow: hidden; border: 1px solid #cbd5e1; }
    .ac-list { margin-top: 8px; display: flex; flex-direction: column; gap: 6px; max-height: 220px; overflow-y: auto; }
    .ac-item { text-align: left; padding: 10px; border-radius: 10px; border: 1px solid #e2e8f0; background: #f8faf9; color: #111827; cursor: pointer; }
    .ac-item:hover { background: #f0fdf4; border-color: #15803d; }
    .ac-item strong { display: block; font-size: 13px; }
    .ac-item span { font-size: 11px; color: #64748b; }
    .exception-card { background: #fef2f2; border: 1px solid #fecaca; border-radius: 16px; padding: 16px; color: #991b1b; }
    .exception-card p { font-size: 13px; margin: 6px 0 12px; }
    .exc-actions { display: flex; gap: 8px; justify-content: flex-end; }
    .btn-cancel { background: #ffffff; color: #374151; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 10px; font-weight: 600; cursor: pointer; }
    .btn-exc { background: #dc2626; color: #ffffff; border: none; padding: 10px 14px; border-radius: 10px; font-weight: 700; cursor: pointer; }
    .feedback-banner { padding: 12px; border-radius: 12px; font-size: 13px; font-weight: 700; text-align: center; }
    .fb-ok { background: #f0fdf4; border: 1px solid #86efac; color: #166534; }
    .fb-warn { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
    .fb-err { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; }
    .logs-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .logs-head h3 { margin: 0; font-size: 13px; color: #111827; }
    .btn-refresh { background: #f0fdf4; color: #166534; border: 1px solid #86efac; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .log-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-top: 1px solid #e2e8f0; font-size: 12px; }
    .log-row strong { display: block; color: #111827; }
    .log-row span { font-size: 11px; color: #64748b; }
    .tag-ok { background: #dcfce7; color: #166534; font-size: 10px; padding: 3px 8px; border-radius: 999px; font-weight: 700; }
    .tag-warn { background: #fef3c7; color: #92400e; font-size: 10px; padding: 3px 8px; border-radius: 999px; font-weight: 700; }
  `]
})
export class MagicPortalComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(VerticalApiService);
  private storage = inject(VerticalStorageService);
  private sensory = inject(SensoryFeedbackService);

  @ViewChild('qrInput') qrInput?: ElementRef<HTMLInputElement>;

  magicToken = '';
  loading = signal(true);
  tokenInvalid = signal(false);
  loadErrorMsg = signal('');
  sessionData = signal<any>(null);
  logsToday = signal<any[]>([]);

  captureMode = signal<'qr_fotocheck' | 'dni' | 'nombre_filtrado'>('qr_fotocheck');
  qrValue = '';
  dniValue = '';
  nameQuery = '';
  filteredWorkers = signal<any[]>([]);

  shiftLabel = signal('ALMUERZO');
  tripDirection = signal<'subida' | 'bajada'>('subida');
  selectedCheckpointId = signal<number | null>(null);

  flashState = signal<'none' | 'ok' | 'warn' | 'err'>('none');
  lastFeedbackMsg = signal('');
  lastFeedbackType = signal<'ok' | 'warn' | 'err'>('ok');
  pendingExceptionPayload = signal<any>(null);

  isOnline = signal(typeof navigator !== 'undefined' ? navigator.onLine : true);
  offlineCount = signal(0);

  cameraActive = signal(false);
  private html5Qr: Html5Qrcode | null = null;
  private onlineHandler = () => {
    this.isOnline.set(true);
    this.syncOfflineQueue();
  };
  private offlineHandler = () => {
    this.isOnline.set(false);
  };

  async ngOnInit(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onlineHandler);
      window.addEventListener('offline', this.offlineHandler);
    }

    this.magicToken =
      this.route.snapshot.paramMap.get('token') ||
      this.route.snapshot.queryParamMap.get('token') ||
      '';

    if (!this.magicToken) {
      this.tokenInvalid.set(true);
      this.loading.set(false);
      return;
    }

    await this.refreshOfflineCount();
    this.loadSession();
  }

  ngOnDestroy(): void {
    this.stopCamera();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onlineHandler);
      window.removeEventListener('offline', this.offlineHandler);
    }
  }

  async loadSession(): Promise<void> {
    this.loading.set(true);
    this.loadErrorMsg.set('');
    this.api.getMagicSession(this.magicToken).subscribe({
      next: async (res) => {
        this.loading.set(false);
        this.sessionData.set(res.data);
        await this.storage.saveSessionCache(this.magicToken, res.data);
        this.initDefaultsFromSession();
        this.loadLogsToday();
      },
      error: async (err) => {
        this.loading.set(false);
        if (err.status === 401) {
          this.tokenInvalid.set(true);
          return;
        }
        const cached = await this.storage.getSessionCache(this.magicToken);
        if (cached) {
          this.sessionData.set(cached);
          this.initDefaultsFromSession();
          return;
        }
        this.loadErrorMsg.set(
          err?.error?.message || 'Error de conexión con el servidor (verifique que el backend esté activo).'
        );
      }
    });
  }

  private initDefaultsFromSession(): void {
    const sd = this.sessionData();
    if (sd?.module_type === 'movilidad' && sd.checkpoints?.length) {
      const base = sd.checkpoints.find((c: any) => c.is_primary_base);
      this.selectedCheckpointId.set(base ? base.id : sd.checkpoints[0].id);
    }
    if (sd?.module_type === 'eventos') {
      this.shiftLabel.set('GENERAL');
    }
  }

  loadLogsToday(): void {
    this.api.getMagicLogsToday(this.magicToken).subscribe({
      next: (res) => this.logsToday.set(res.data || []),
      error: () => {}
    });
  }

  setMode(mode: 'qr_fotocheck' | 'dni' | 'nombre_filtrado'): void {
    this.captureMode.set(mode);
    if (mode !== 'qr_fotocheck') {
      this.stopCamera();
    } else {
      setTimeout(() => this.qrInput?.nativeElement?.focus(), 50);
    }
  }

  submitQr(): void {
    const val = this.qrValue.trim();
    if (!val) return;
    this.qrValue = '';
    this.dispatchCheckIn('qr_fotocheck', val);
  }

  onDniInput(val: string): void {
    const clean = (val || '').replace(/\D/g, '');
    this.dniValue = clean;
    if (clean.length === 8) {
      this.dniValue = '';
      this.dispatchCheckIn('dni', clean);
    }
  }

  filterWorkers(): void {
    const q = this.nameQuery.trim().toLowerCase();
    const sd = this.sessionData();
    if (q.length < 2 || !sd?.active_workers) {
      this.filteredWorkers.set([]);
      return;
    }
    this.filteredWorkers.set(
      sd.active_workers
        .filter((w: any) =>
          w.full_name.toLowerCase().includes(q) || w.document_number.includes(q)
        )
        .slice(0, 8)
    );
  }

  selectWorker(w: any): void {
    this.nameQuery = '';
    this.filteredWorkers.set([]);
    this.dispatchCheckIn('nombre_filtrado', String(w.id));
  }

  async toggleCamera(): Promise<void> {
    if (this.cameraActive()) {
      await this.stopCamera();
      return;
    }
    this.cameraActive.set(true);
    setTimeout(async () => {
      try {
        this.html5Qr = new Html5Qrcode('qr-reader');
        await this.html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            this.stopCamera();
            this.dispatchCheckIn('qr_fotocheck', decodedText);
          },
          () => {}
        );
      } catch {
        this.cameraActive.set(false);
      }
    }, 100);
  }

  private async stopCamera(): Promise<void> {
    if (this.html5Qr) {
      try {
        await this.html5Qr.stop();
      } catch {}
      this.html5Qr = null;
    }
    this.cameraActive.set(false);
  }

  private async dispatchCheckIn(
    identifierType: 'qr_fotocheck' | 'dni' | 'nombre_filtrado',
    identifierValue: string,
    authorizeException: boolean = false
  ): Promise<void> {
    const gps = await this.getGps();
    const payload = {
      identifier_type: identifierType,
      identifier_value: identifierValue,
      service_date: this.sessionData()?.service_date || new Date().toISOString().slice(0, 10),
      shift_label: this.shiftLabel(),
      trip_direction: this.tripDirection(),
      checkpoint_id: this.selectedCheckpointId(),
      latitude: gps.lat,
      longitude: gps.lng,
      authorize_exception: authorizeException,
    };

    if (!this.isOnline()) {
      await this.storage.enqueueOfflineCheckIn({
        magicToken: this.magicToken,
        payload,
        queuedAt: new Date().toISOString(),
      });
      await this.refreshOfflineCount();
      this.showFeedback('warn', 'Sin señal: marcación guardada en cola offline.');
      return;
    }

    this.api.magicCheckIn(this.magicToken, payload).subscribe({
      next: (res) => {
        this.pendingExceptionPayload.set(null);
        const type = res.status === 'unplanned_registered' ? 'warn' : 'ok';
        this.showFeedback(type, res.message);
        this.loadLogsToday();
      },
      error: async (err) => {
        if (err.status === 0) {
          await this.storage.enqueueOfflineCheckIn({
            magicToken: this.magicToken,
            payload,
            queuedAt: new Date().toISOString(),
          });
          await this.refreshOfflineCount();
          this.showFeedback('warn', 'Red perdida: guardado localmente para sincronizar.');
          return;
        }
        const body = err.error || {};
        if (body.status === 'requires_exception_approval') {
          this.pendingExceptionPayload.set(payload);
          this.showFeedback('err', body.message);
          return;
        }
        this.showFeedback('err', body.message || 'No se pudo registrar la marcación.');
      }
    });
  }

  confirmException(): void {
    const p = this.pendingExceptionPayload();
    if (!p) return;
    this.pendingExceptionPayload.set(null);
    this.dispatchCheckIn(p.identifier_type, p.identifier_value, true);
  }

  cancelException(): void {
    this.pendingExceptionPayload.set(null);
    this.lastFeedbackMsg.set('');
  }

  async syncOfflineQueue(): Promise<void> {
    const items = await this.storage.getOfflineQueue();
    for (const item of items) {
      if (!item.id) continue;
      try {
        await new Promise<void>((resolve, reject) => {
          this.api.magicCheckIn(item.magicToken, item.payload).subscribe({
            next: () => resolve(),
            error: (e) => (e.status === 0 ? reject(e) : resolve()),
          });
        });
        await this.storage.removeOfflineItem(item.id);
      } catch {
        break;
      }
    }
    await this.refreshOfflineCount();
    this.loadLogsToday();
  }

  private async refreshOfflineCount(): Promise<void> {
    const q = await this.storage.getOfflineQueue();
    this.offlineCount.set(q.length);
  }

  private showFeedback(type: 'ok' | 'warn' | 'err', msg: string): void {
    this.lastFeedbackType.set(type);
    this.lastFeedbackMsg.set(msg);
    this.flashState.set(type);
    this.sensory.playTone(type === 'ok' ? 'success' : type === 'warn' ? 'warning' : 'error');
    setTimeout(() => this.flashState.set('none'), 1500);
  }

  private getGps(): Promise<{ lat: number | null; lng: number | null }> {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ lat: null, lng: null });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({ lat: null, lng: null }),
        { enableHighAccuracy: true, timeout: 3000 }
      );
    });
  }
}
