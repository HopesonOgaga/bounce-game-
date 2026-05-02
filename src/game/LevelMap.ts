import { Rect, Vector } from './types';
import { TILE_SIZE } from './constants';

export class LevelMap {
  width: number;
  height: number;
  data: number[];
  
  constructor(width: number, height: number, data?: number[]) {
    this.width = width;
    this.height = height;
    if (data) {
      this.data = data;
    } else {
      this.data = new Array(width * height).fill(0);
    }
  }

  getTile(x: number, y: number): number {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return 1; // Solid border
    return this.data[y * this.width + x];
  }

  setTile(x: number, y: number, val: number) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.data[y * this.width + x] = val;
  }

  isSolid(tileType: number): boolean {
    return tileType === 1 || tileType === 2; // 1 = solid, 2 = breakable
  }
}
