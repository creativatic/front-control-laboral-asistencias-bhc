import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-portal',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="shell">
      <header class="topbar">
        <a routerLink="/" class="brand">
          <div class="logo">SC</div>
          <div>
            <h1>SisControl BHC</h1>
            <span>Portal Unificado de Asistencias</span>
          </div>
        </a>

        <nav class="top-nav" aria-label="Navegación principal">
          <a routerLink="/eventos" class="btn-nav-orange">Ver Registro de Eventos</a>
          <a routerLink="/personal" class="btn-nav-green">Registro Personal</a>
        </nav>
      </header>

      <main class="main-container">
        <!-- ACCIONES PRINCIPALES ARRIBA -->
        <section class="css-grid">
          <!-- 1. Registro Personal: Verde llamativo con llamado a la acción -->
          <article class="card-personal">
            <span class="badge-personal">Trabajadores • Bus / Garita</span>
            <h2>1. Registro Personal</h2>
            <p class="card-desc">Para marcar tu ingreso o salida diaria al subir al bus o llegar a sede.</p>
            <ul class="tips-list">
              <li><strong>Paso 1:</strong> Vincula tu equipo una sola vez con tu <strong>DNI + PIN de 6 dígitos</strong>.</li>
              <li><strong>Paso 2:</strong> Elige tu <strong>Lugar de Trabajo</strong> y tipo de marcación (Ingreso / Salida).</li>
              <li><strong>Paso 3:</strong> Escanea tu <strong>QR</strong> o digita tu <strong>DNI</strong> con GPS activo.</li>
            </ul>
            <a routerLink="/personal" class="cta-green">Ir a Registro Personal →</a>
          </article>

          <!-- 2. Registro de Eventos: Solo botón naranja sin texto adicional -->
          <article class="card-eventos">
            <a routerLink="/eventos" class="cta-orange">Ver Registro de Eventos →</a>
          </article>
        </section>

        <!-- GUÍA RÁPIDA DE USO ABAJO -->
        <section class="guide-bottom">
          <span class="chip">Guía Rápida de Uso</span>
          <h3>¿Qué tipo de asistencia deseas registrar hoy?</h3>
          <p class="guide-sub">
            Selecciona una de las dos opciones según tu rol:
            <strong>Registro Personal</strong> es para trabajadores que marcan su propia asistencia (requiere vincular tu equipo una sola vez con DNI + PIN de 6 dígitos; solo supervisores/administradores/gerencia pueden marcar a terceros).
            <strong>Ver Registro de Eventos</strong> es exclusivo para encargados y <strong>requiere ingresar y validar tu Token</strong> (ej. <code>BHC-XXXXX</code>) o enlace de WhatsApp para habilitar Comensales, Movilidad o Eventos.
          </p>

          <div class="tips-strip">
            <div class="tip-item">
              <strong>Comensales (Comedor)</strong>
              <span>Desayuno, Almuerzo y Cena con validación contra programación Excel y excepciones autorizadas.</span>
            </div>
            <div class="tip-item">
              <strong>Movilidad 80/20</strong>
              <span>Control de abordaje Subida a Mina / Bajada a Ciudad por ruta y paraderos con GPS.</span>
            </div>
            <div class="tip-item">
              <strong>Eventos / Charlas</strong>
              <span>Marcación abierta dentro de ventana horaria por QR, DNI (8 dígitos) o búsqueda por nombre.</span>
            </div>
          </div>

          <div class="tips-strip">
            <div class="tip-item">
              <strong>Regla de Token en Eventos</strong>
              <span>Al entrar a <em>Ver Registro de Eventos</em> deberás validar tu Token activo; si lo perdiste, solicítalo al administrador en SisControl ERP.</span>
            </div>
            <div class="tip-item">
              <strong>Modo Sin Señal y GPS</strong>
              <span>En Eventos/Comensales puedes marcar offline y luego presionar <em>Sincronizar</em>. En Registro Personal mantén activo el permiso de ubicación GPS.</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f8faf9; color: #111827; font-family: system-ui, -apple-system, sans-serif; }
    .shell { min-height: 100vh; }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; background: #ffffff; border-bottom: 1px solid #e2e8f0; }
    .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: inherit; }
    .logo { width: 38px; height: 38px; border-radius: 10px; background: #15803d; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 800; }
    .brand h1 { margin: 0; font-size: 15px; color: #111827; }
    .brand span { font-size: 11px; color: #64748b; }
    .top-nav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .btn-nav-orange { text-decoration: none; border: 1px solid #ea580c; background: #ea580c; color: #ffffff; padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .btn-nav-orange:hover { background: #c2410c; }
    .btn-nav-green { text-decoration: none; border: 1px solid #15803d; background: #15803d; color: #ffffff; padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .btn-nav-green:hover { background: #166534; }
    .main-container { max-width: 1020px; margin: 0 auto; padding: 24px 16px 40px; display: flex; flex-direction: column; gap: 22px; }
    .css-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; align-items: stretch; }
    .card-personal { background: linear-gradient(160deg, #15803d 0%, #166534 100%); color: #ffffff; border-radius: 18px; padding: 24px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 12px 28px rgba(21, 128, 61, 0.22); }
    .badge-personal { display: inline-block; align-self: flex-start; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; background: rgba(255,255,255,0.2); color: #ffffff; padding: 4px 10px; border-radius: 999px; }
    .card-personal h2 { margin: 0; font-size: 21px; color: #ffffff; }
    .card-desc { margin: 0; font-size: 13px; color: #dcfce7; }
    .tips-list { margin: 4px 0 10px; padding-left: 18px; font-size: 12.5px; color: #f0fdf4; display: flex; flex-direction: column; gap: 6px; line-height: 1.45; }
    .cta-green { margin-top: auto; display: block; text-align: center; text-decoration: none; background: #ffffff; color: #15803d; padding: 13px 16px; border-radius: 12px; font-size: 14px; font-weight: 800; box-shadow: 0 4px 12px rgba(0,0,0,0.12); }
    .cta-green:hover { background: #f0fdf4; }
    .card-eventos { background: #ffffff; border: 1px solid #fed7aa; border-radius: 18px; padding: 24px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04); }
    .cta-orange { display: inline-block; width: 100%; text-align: center; text-decoration: none; background: #ea580c; color: #ffffff; padding: 16px 20px; border-radius: 14px; font-size: 15px; font-weight: 800; box-shadow: 0 8px 20px rgba(234, 88, 12, 0.25); transition: background-color 0.15s ease; }
    .cta-orange:hover { background: #c2410c; }
    .guide-bottom { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px; display: flex; flex-direction: column; gap: 10px; }
    .chip { display: inline-block; align-self: flex-start; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #166534; background: #dcfce7; padding: 4px 10px; border-radius: 999px; }
    .guide-bottom h3 { margin: 0; font-size: 17px; color: #111827; }
    .guide-sub { margin: 0; font-size: 13px; color: #475569; line-height: 1.55; }
    .tips-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-top: 4px; }
    .tip-item { background: #f8faf9; border: 1px solid #e2e8f0; border-left: 3px solid #15803d; border-radius: 12px; padding: 14px; font-size: 12px; color: #475569; display: flex; flex-direction: column; gap: 4px; }
    .tip-item strong { color: #111827; font-size: 12.5px; }
  `]
})
export class HomePortalComponent {}
