import './style.css';
import { GameEngine } from './core/GameEngine.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const hudRoot = document.getElementById('hud-root') as HTMLElement | null;

if (!canvas || !hudRoot) {
  throw new Error('Missing required #game-canvas or #hud-root element');
}

const engine = new GameEngine(canvas, hudRoot);
engine.start();
