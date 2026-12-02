import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { VerticalApiService } from '../../services/vertical-api.service';

@Component({
  selector: 'app-eventos-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="shell">
      <header class="topbar">
        <a routerLink="/" class="brand">
          <div class="logo">SC</div>
          <div>
            <h1>SisControl BHC</h1>
            <span>Registro de Eventos y Servicios</span>
          </div>
        </a>

        <nav class="top-nav" aria-label="Navegación principal">
          <a routerLink="/eventos" class="btn-nav-orange">Ver Registro de Eventos</a>
          <a routerLink="/personal" class="btn-nav-green">Registro Personal</a>
        </nav>
      </header>

      <main class="main-container">
        <section class="panel">
          <span class="chip">Validación Obligatoria de Token</span>
          <h2>Ingresa tu Token para Registrar Eventos</h2>
          <p class="sub">
            Por seguridad, debes validar tu <strong>Token corto</strong> (ej. <code>BHC-7K9P2</code>) o enlace de WhatsApp antes de acceder al control de Comensales, Movilidad o Eventos.
          </p>

          @if (errorMsg()) {
            <div class="alert-err">{{ errorMsg() }}</div>
          }

          <div class="token-row">
            <input
              type="text"
              [ngModel]="tokenValue()"
              (ngModelChange)="tokenValue.set($event)"
              (keyup.enter)="validateAndEnter()"
              placeholder="Ej: BHC-7K9P2 o enlace https://..."
              class="input-lg"
              autofocus
            />
            <button type="button" (click)="validateAndEnter()" [disabled]="validating() || !tokenValue().trim()" class="btn-submit">
              {{ validating() ? 'Validando Token...' : 'Validar e Ingresar →' }}
            </button>
          </div>
        </section>
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f8faf9; color: #111827; font-family: system-ui, -apple-system, sans-serif; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; background: #ffffff; border-bottom: 1px solid #e2e8f0; }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
    .logo { width: 38px; height: 38px; border-radius: 10px; background: #15803d; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 800; }
    .brand h1 { margin: 0; font-size: 15px; }
    .brand span { font-size: 11px; color: #64748b; }
    .top-nav { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn-nav-orange { text-decoration: none; border: 1px solid #ea580c; background: #ea580c; color: #ffffff; padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .btn-nav-green { text-decoration: none; border: 1px solid #15803d; background: #15803d; color: #ffffff; padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .main-container { max-width: 960px; margin: 0 auto; padding: 24px 16px 40px; display: flex; flex-direction: column; gap: 20px; }
    .panel { background: #ffffff; border: 1px solid #e2e8f0; border-top: 4px solid #ea580c; border-radius: 16px; padding: 24px; }
    .chip { display: inline-block; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #9a3412; background: #ffedd5; padding: 4px 10px; border-radius: 999px; margin-bottom: 8px; }
    .panel h2 { margin: 0 0 6px; font-size: 20px; }
    .sub { margin: 0 0 16px; font-size: 13px; color: #475569; }
    .alert-err { margin-bottom: 14px; background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; padding: 11px 14px; border-radius: 10px; font-size: 12px; font-weight: 600; }
    .token-row { display: flex; flex-wrap: wrap; gap: 10px; }
    .input-lg { flex: 1; min-width: 240px; padding: 13px 14px; border-radius: 10px; border: 1px solid #cbd5e1; background: #f8faf9; font-size: 14px; outline: none; }
    .input-lg:focus { border-color: #ea580c; background: #ffffff; }
    .btn-submit { background: #ea580c; color: #ffffff; border: none; padding: 13px 18px; border-radius: 10px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .btn-submit:hover:not(:disabled) { background: #c2410c; }
    .btn-submit:disabled { opacity: 0.45; cursor: not-allowed; }
    .css-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 14px; }
    .info-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; }
    .badge { display: inline-block; font-size: 10px; font-weight: 700; text-transform: uppercase; color: #166534; background: #dcfce7; padding: 3px 8px; border-radius: 999px; margin-bottom: 8px; }
    .info-card h3 { margin: 0 0 6px; font-size: 15px; }
    .info-card p { margin: 0; font-size: 12px; color: #64748b; line-height: 1.45; }
  `]
})
export class EventosEntryComponent {
  private router = inject(Router);
  private api = inject(VerticalApiService);

  tokenValue = signal('');
  validating = signal(false);
  errorMsg = signal('');

  validateAndEnter(): void {
    const raw = this.tokenValue().trim();
    if (!raw) return;

    const opMatch = raw.match(/\/op\/([^/?#]+)/);
    const qMatch = raw.match(/[?&]token=([^&]+)/);
    const token = (opMatch ? opMatch[1] : qMatch ? qMatch[1] : raw).trim();

    this.errorMsg.set('');
    this.validating.set(true);

    this.api.getMagicSession(token).subscribe({
      next: () => {
        this.validating.set(false);
        this.router.navigate(['/op', token]);
      },
      error: (err) => {
        this.validating.set(false);
        if (err.status === 401) {
          this.errorMsg.set('Token inválido, expirado o revocado. Solicita un nuevo código por WhatsApp a Operaciones / RR. HH.');
        } else {
          this.errorMsg.set(err?.error?.message || 'No se pudo validar el token. Verifica tu conexión.');
        }
      }
    });
  }
}
