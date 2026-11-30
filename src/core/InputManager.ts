import { GAME_CONFIG } from '../types/game.ts';

export interface InputCallbacks {
  onFirstGesture?: () => void;
  onToggleMute?: () => void;
  onPrimaryAction?: () => void;
}

export class InputManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: InputCallbacks;
  private leftPressed = false;
  private rightPressed = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private pendingPointerDeltaX = 0;
  private keyboardVelocityX = 0;
  private gestureTriggered = false;

  private readonly maxKeyboardSpeed = 430;
  private readonly keyboardAccel = 2600;
  private readonly keyboardDamping = 14;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  private notifyGesture(): void {
    if (!this.gestureTriggered) {
      this.gestureTriggered = true;
    }
    this.callbacks.onFirstGesture?.();
  }

  private toLogicalX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return GAME_CONFIG.LOGICAL_WIDTH * 0.5;
    return ((clientX - rect.left) / rect.width) * GAME_CONFIG.LOGICAL_WIDTH;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.notifyGesture();
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.lastPointerX = this.toLogicalX(e.clientX);
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    const logicalX = this.toLogicalX(e.clientX);
    const delta = logicalX - this.lastPointerX;
    this.lastPointerX = logicalX;
    this.pendingPointerDeltaX += delta;
  };

  private handlePointerEnd = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.notifyGesture();
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.leftPressed = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.rightPressed = true;
        break;
      case 'KeyM':
        if (!e.repeat) {
          this.callbacks.onToggleMute?.();
        }
        break;
      case 'Space':
      case 'Enter':
        if (!e.repeat) {
          this.callbacks.onPrimaryAction?.();
        }
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.leftPressed = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.rightPressed = false;
        break;
    }
  };

  private handleWindowBlur = (): void => {
    this.leftPressed = false;
    this.rightPressed = false;
    this.activePointerId = null;
    this.keyboardVelocityX = 0;
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerEnd);
    this.canvas.addEventListener('pointercancel', this.handlePointerEnd);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  /**
   * Consumes accumulated pointer drag and advances keyboard steering for one fixed timestep.
   * Returns total lateral displacement deltaX for this step.
   */
  step(dt: number): { deltaX: number; velocityX: number } {
    const dir = (this.rightPressed ? 1 : 0) - (this.leftPressed ? 1 : 0);
    if (dir !== 0) {
      this.keyboardVelocityX += dir * this.keyboardAccel * dt;
      if (this.keyboardVelocityX > this.maxKeyboardSpeed) {
        this.keyboardVelocityX = this.maxKeyboardSpeed;
      } else if (this.keyboardVelocityX < -this.maxKeyboardSpeed) {
        this.keyboardVelocityX = -this.maxKeyboardSpeed;
      }
    } else {
      const decay = Math.exp(-this.keyboardDamping * dt);
      this.keyboardVelocityX *= decay;
      if (Math.abs(this.keyboardVelocityX) < 1) {
        this.keyboardVelocityX = 0;
      }
    }

    const pointerDx = this.pendingPointerDeltaX;
    this.pendingPointerDeltaX = 0;

    const deltaX = pointerDx + this.keyboardVelocityX * dt;
    const effectiveVx = this.keyboardVelocityX + (dt > 0 ? pointerDx / dt : 0);
    return { deltaX, velocityX: effectiveVx };
  }

  reset(): void {
    this.pendingPointerDeltaX = 0;
    this.keyboardVelocityX = 0;
  }

  destroy(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerEnd);
    this.canvas.removeEventListener('pointercancel', this.handlePointerEnd);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
  }
}
