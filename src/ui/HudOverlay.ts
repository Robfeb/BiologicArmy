import { HudSnapshot } from '../types/game.ts';

export interface HudActions {
  onStartRun: () => void;
  onRestartRun: () => void;
  onToggleMute: () => void;
  onToggleMode: () => void;
}

export class HudOverlay {
  private readonly root: HTMLElement;
  private readonly actions: HudActions;

  private cellsValueEl!: HTMLElement;
  private sectorBadgeEl!: HTMLElement;
  private progressFillEl!: HTMLElement;
  private muteBtnEl!: HTMLButtonElement;

  private bossBannerEl!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private bossHpTextEl!: HTMLElement;
  private bossHpFillEl!: HTMLElement;

  private menuWrapEl!: HTMLElement;
  private menuMuteBtnEl!: HTMLButtonElement;
  private menuModeBtnEl!: HTMLButtonElement;

  private gameOverWrapEl!: HTMLElement;
  private statSectorEl!: HTMLElement;
  private statDistanceEl!: HTMLElement;
  private statEnemiesEl!: HTMLElement;
  private statBossesEl!: HTMLElement;

  constructor(root: HTMLElement, actions: HudActions) {
    this.root = root;
    this.actions = actions;
    this.buildDom();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <div>
        <div class="hud-top">
          <div class="comic-pill comic-pill--cells">
            <span class="comic-pill__label">Cells</span>
            <span class="comic-pill__value" data-ref="cells-val">5</span>
          </div>

          <div class="hud-sector">
            <div class="sector-badge" data-ref="sector-badge">Sector 1</div>
            <div class="progress-track">
              <div class="progress-fill" data-ref="progress-fill"></div>
            </div>
          </div>

          <button type="button" class="hud-mute-btn" data-ref="mute-btn">SFX ON</button>
        </div>

        <div class="boss-banner hidden" data-ref="boss-banner">
          <div class="boss-banner__row">
            <span data-ref="boss-name">Boss</span>
            <span data-ref="boss-hp-text">120 / 120</span>
          </div>
          <div class="boss-hp-track">
            <div class="boss-hp-fill" data-ref="boss-hp-fill"></div>
          </div>
        </div>
      </div>

      <div class="overlay-card-wrap" data-ref="menu-wrap">
        <div class="comic-card">
          <span class="comic-card__kicker">Vascular Swarm Runner</span>
          <h1 class="comic-card__title">Biologic Army</h1>
          <p class="comic-card__desc">
            Steer into blue &amp; gold math gates (+ / &times;) to multiply your cells, avoid red trap gates (- / &divide;), and shoot down advancing pathogens!
          </p>
          <div class="comic-hints">
            <div class="comic-hint-box">
              <strong>Pointer / Touch</strong>
              Drag horizontally anywhere to steer
            </div>
            <div class="comic-hint-box">
              <strong>Keyboard</strong>
              A / D or Left / Right &bull; M to mute
            </div>
          </div>
          <button type="button" class="comic-btn" data-ref="start-btn">Start Run</button>
          <button type="button" class="comic-btn comic-btn--secondary" data-ref="menu-mode-btn">
            Mode: Bridge Run
          </button>
          <button type="button" class="comic-btn comic-btn--secondary" data-ref="menu-mute-btn">
            Audio: ON
          </button>
        </div>
      </div>

      <div class="overlay-card-wrap hidden" data-ref="gameover-wrap">
        <div class="comic-card">
          <span class="comic-card__kicker">Swarm Depleted</span>
          <h2 class="comic-card__title comic-card__title--danger">Game Over</h2>
          <div class="stats-grid">
            <div class="stat-tile">
              <div class="stat-tile__label">Sector Reached</div>
              <div class="stat-tile__val" data-ref="stat-sector">1</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile__label">Distance</div>
              <div class="stat-tile__val" data-ref="stat-distance">0m</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile__label">Pathogens Cleared</div>
              <div class="stat-tile__val" data-ref="stat-enemies">0</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile__label">Bosses Cleared</div>
              <div class="stat-tile__val" data-ref="stat-bosses">0</div>
            </div>
          </div>
          <button type="button" class="comic-btn" data-ref="restart-btn">Play Again</button>
        </div>
      </div>
    `;

    const q = <T extends HTMLElement>(ref: string): T =>
      this.root.querySelector(`[data-ref="${ref}"]`) as T;

    this.cellsValueEl = q('cells-val');
    this.sectorBadgeEl = q('sector-badge');
    this.progressFillEl = q('progress-fill');
    this.muteBtnEl = q('mute-btn');
    this.bossBannerEl = q('boss-banner');
    this.bossNameEl = q('boss-name');
    this.bossHpTextEl = q('boss-hp-text');
    this.bossHpFillEl = q('boss-hp-fill');
    this.menuWrapEl = q('menu-wrap');
    this.menuModeBtnEl = q('menu-mode-btn');
    this.menuMuteBtnEl = q('menu-mute-btn');
    this.gameOverWrapEl = q('gameover-wrap');
    this.statSectorEl = q('stat-sector');
    this.statDistanceEl = q('stat-distance');
    this.statEnemiesEl = q('stat-enemies');
    this.statBossesEl = q('stat-bosses');

    q<HTMLButtonElement>('start-btn').addEventListener('click', () => this.actions.onStartRun());
    q<HTMLButtonElement>('restart-btn').addEventListener('click', () => this.actions.onRestartRun());
    this.muteBtnEl.addEventListener('click', () => this.actions.onToggleMute());
    this.menuMuteBtnEl.addEventListener('click', () => this.actions.onToggleMute());
    this.menuModeBtnEl.addEventListener('click', () => this.actions.onToggleMode());
  }

  update(snapshot: HudSnapshot): void {
    this.cellsValueEl.textContent = `${snapshot.armyCount}`;

    const muteLabel = snapshot.muted ? 'SFX OFF' : 'SFX ON';
    this.muteBtnEl.textContent = muteLabel;
    this.menuMuteBtnEl.textContent = snapshot.muted ? 'Audio: OFF' : 'Audio: ON';
    this.menuModeBtnEl.textContent =
      snapshot.mode === 'HOLD_LINE'
        ? 'Mode: Hold Position (Waves Incoming)'
        : 'Mode: Bridge Run';

    if (snapshot.state === 'BOSS_ENCOUNTER') {
      this.sectorBadgeEl.textContent = `S${snapshot.stats.sector} • BOSS`;
      this.progressFillEl.style.width = '100%';
      this.progressFillEl.classList.add('progress-fill--boss');
    } else {
      this.sectorBadgeEl.textContent = `S${snapshot.stats.sector} • ${snapshot.stats.scenarioName}`;
      const pct = Math.min(
        100,
        Math.max(0, (snapshot.stats.sectorProgress / snapshot.stats.sectorLength) * 100)
      );
      this.progressFillEl.style.width = `${pct.toFixed(1)}%`;
      this.progressFillEl.classList.remove('progress-fill--boss');
    }

    if (snapshot.state === 'BOSS_ENCOUNTER' && snapshot.boss) {
      this.bossBannerEl.classList.remove('hidden');
      this.bossNameEl.textContent = snapshot.boss.telegraphActive
        ? `⚠ ${snapshot.boss.name} (PULSE!)`
        : snapshot.boss.name;
      const hpCeil = Math.max(0, Math.ceil(snapshot.boss.hp));
      this.bossHpTextEl.textContent = `${hpCeil} / ${snapshot.boss.maxHp}`;
      const hpPct = Math.max(0, Math.min(100, (snapshot.boss.hp / snapshot.boss.maxHp) * 100));
      this.bossHpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    } else {
      this.bossBannerEl.classList.add('hidden');
    }

    this.menuWrapEl.classList.toggle('hidden', snapshot.state !== 'MENU');
    this.gameOverWrapEl.classList.toggle('hidden', snapshot.state !== 'GAME_OVER');

    if (snapshot.state === 'GAME_OVER') {
      this.statSectorEl.textContent = `${snapshot.stats.sector}`;
      this.statDistanceEl.textContent = `${Math.floor(snapshot.stats.distance / 10)}m`;
      this.statEnemiesEl.textContent = `${snapshot.stats.enemiesCleared}`;
      this.statBossesEl.textContent = `${snapshot.stats.bossesCleared}`;
    }
  }
}
