export interface Vector {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface InputCoords {
  left: boolean;
  right: boolean;
  up: boolean;
  action: boolean; // Maybe transform?
}

export enum GameState {
  MENU,
  PLAYING,
  LEVEL_TRANSITION,
  GAME_OVER,
  VICTORY,
}

export enum BallForm {
  NORMAL,
  HEAVY,
  LIGHT,
}
