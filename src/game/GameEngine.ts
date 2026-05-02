import { Player } from './Player';
import { LevelMap } from './LevelMap';
import { Entity, EntityType } from './Entity';
import { InputCoords, GameState, BallForm } from './types';
import { GAME_WIDTH, GAME_HEIGHT, TILE_SIZE } from './constants';
import { LEVELS } from './GameData';

export class GameEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  
  state: GameState = GameState.MENU;
  currentLevelIdx: number = 0;
  
  player!: Player;
  levelMap!: LevelMap;
  entities: Entity[] = [];
  
  input: InputCoords = { left: false, right: false, up: false, action: false };
  wasActionDown: boolean = false;
  
  camera: { x: number, y: number } = { x: 0, y: 0 };
  
  score: number = 0;
  lives: number = 3;
  collectiblesCount: number = 0;
  unlockedForms: Set<BallForm> = new Set([BallForm.NORMAL]);

  lastTime: number = 0;
  accumulator: number = 0;
  readonly TIME_STEP = 1000 / 60;

  animationFrameId: number = 0;

  onGameStateChange?: (state: GameState) => void;
  onOverlayUpdate?: (data: any) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = true; // Use smooth scaling for PC
  }

  start() {
    this.state = GameState.MENU;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  stop() {
    cancelAnimationFrame(this.animationFrameId);
  }

  notifyState() {
    if (this.onGameStateChange) {
      this.onGameStateChange(this.state);
    }
  }

  loadLevel(idx: number) {
    if (idx >= LEVELS.length) {
      this.state = GameState.VICTORY;
      this.notifyState();
      return;
    }
    
    this.currentLevelIdx = idx;
    const def = LEVELS[idx];
    
    const scale = TILE_SIZE / 16;

    this.levelMap = new LevelMap(def.width, def.height, [...def.data]);
    this.player = new Player(def.startX * scale, def.startY * scale);
    this.player.form = BallForm.NORMAL;
    
    this.entities = [];
    let id = 0;
    def.entities.forEach(e => {
       const inst = new Entity(id++, e.type, e.x * scale, e.y * scale);
       if (e.rangeX) inst.rangeX = e.rangeX * scale;
       if (e.velX) inst.velX = e.velX * scale;
       this.entities.push(inst);
    });
    
    this.collectiblesCount = 0;
    
    this.state = GameState.PLAYING;
    this.notifyState();
  }

  restartLevel() {
    this.lives--;
    if (this.lives < 0) {
      this.state = GameState.GAME_OVER;
      this.notifyState();
    } else {
      this.loadLevel(this.currentLevelIdx);
    }
  }

  loop = (time: number) => {
    const dt = time - this.lastTime;
    this.lastTime = time;

    // Cap dt to avoid death spirals
    if (dt > 100) {
      this.accumulator += 100;
    } else {
      this.accumulator += dt;
    }

    while (this.accumulator >= this.TIME_STEP) {
      this.update();
      this.accumulator -= this.TIME_STEP;
    }

    this.render();

    this.animationFrameId = requestAnimationFrame(this.loop);
  };

  update() {
    if (this.state !== GameState.PLAYING) return;

    this.player.update(this.input, this.levelMap);

    if (this.input.action && !this.wasActionDown) {
      // Cycle forms
      const formsStr = Array.from(this.unlockedForms);
      if (formsStr.length > 0) {
        let currentIdx = formsStr.indexOf(this.player.form);
        currentIdx = (currentIdx + 1) % formsStr.length;
        this.player.form = formsStr[currentIdx];
      }
    }
    this.wasActionDown = this.input.action;

    const hit = this.player.getHitbox();

    // Check bounds
    if (this.player.pos.y > this.levelMap.height * TILE_SIZE + 20) {
      this.restartLevel();
      return;
    }
    
    let entitiesToAdd: Entity[] = [];

    // Entity updates & collisions
    for (const ent of this.entities) {
      ent.update(this.levelMap, this.player, (e) => entitiesToAdd.push(e));
      
      if (ent.checkCollision(hit)) {
        if (ent.type === EntityType.COLLECTIBLE) {
          ent.active = false;
          this.collectiblesCount++;
          this.score += 10;
        } else if (ent.type === EntityType.SPIKE || ent.type === EntityType.ENEMY || ent.type === EntityType.BOSS_PROJECTILE) {
          this.restartLevel();
          return;
        } else if (ent.type === EntityType.BOSS) {
          if (this.player.form === BallForm.HEAVY && Math.abs(this.player.vel.x) > 1) {
             // Hit boss!
             ent.hp--;
             if (ent.hp <= 0) {
               ent.active = false;
               this.score += 500;
             } else if (ent.hp === 1) {
               ent.phase = 2; // enraged
             }
             // Bounce player off
             this.player.vel.x *= -1;
             this.player.vel.y = -3;
          } else {
             // Not heavy or not moving fast = boss hits player
             this.restartLevel();
             return;
          }
        } else if (ent.type === EntityType.TRANSFORM_HEAVY) {
          this.unlockedForms.add(BallForm.HEAVY);
          this.player.form = BallForm.HEAVY;
          ent.active = false;
        } else if (ent.type === EntityType.TRANSFORM_LIGHT) {
          this.unlockedForms.add(BallForm.LIGHT);
          this.player.form = BallForm.LIGHT;
          ent.active = false;
        } else if (ent.type === EntityType.TRANSFORM_NORMAL) {
          this.unlockedForms.add(BallForm.NORMAL);
          this.player.form = BallForm.NORMAL;
          ent.active = false;
        } else if (ent.type === EntityType.EXIT) {
          const bossIsAlive = this.entities.some(e => e.type === EntityType.BOSS && e.active);
          if (!bossIsAlive) {
            this.loadLevel(this.currentLevelIdx + 1);
            return;
          }
        }
      }
    }

    if (entitiesToAdd.length > 0) {
      this.entities.push(...entitiesToAdd);
    }
    
    // Remove inactive correctly
    this.entities = this.entities.filter(e => e.active);

    // Camera follow
    const targetX = this.player.pos.x - GAME_WIDTH / 2;
    const targetY = this.player.pos.y - GAME_HEIGHT / 2 + 40;
    
    this.camera.x += (targetX - this.camera.x) * 0.1;
    this.camera.y += (targetY - this.camera.y) * 0.1;

    // Clamp camera
    this.camera.x = Math.max(0, Math.min(this.camera.x, this.levelMap.width * TILE_SIZE - GAME_WIDTH));
    this.camera.y = Math.max(0, Math.min(this.camera.y, this.levelMap.height * TILE_SIZE - GAME_HEIGHT));

    // Notify UI
    if (this.onOverlayUpdate) {
      this.onOverlayUpdate({
        score: this.score,
        lives: this.lives,
        rings: this.collectiblesCount,
        form: this.player.form,
        levelName: this.getLevelName(this.currentLevelIdx)
      });
    }
  }

  getLevelName(idx: number): string {
    const names = [
      "World 01: Grassy Plains",
      "World 02: Crystal Mines",
      "World 03: Mechanical Factory",
      "World 04: Control Center"
    ];
    return names[idx] || `World ${idx + 1}`;
  }

  render() {
    // 0 = sky, 1 = mines, 2 = factory, 3 = boss
    let topColor = '#55bbee';
    let bottomColor = '#ffffff';

    if (this.currentLevelIdx === 1) {
      topColor = '#3e2723';
      bottomColor = '#1b0000';
    } else if (this.currentLevelIdx === 2) {
      topColor = '#ff6600';
      bottomColor = '#220000';
    } else if (this.currentLevelIdx === 3) {
      topColor = '#4a148c';
      bottomColor = '#000000';
    }

    const grad = this.ctx.createLinearGradient(0,0,0,GAME_HEIGHT);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0,0,GAME_WIDTH, GAME_HEIGHT);

    if (this.state === GameState.MENU) {
      this.drawText('FINAL BOUNCE', GAME_WIDTH/2, GAME_HEIGHT/2 - 40, 60, 'center');
      this.drawText('Press SPACE to Start', GAME_WIDTH/2, GAME_HEIGHT/2 + 20, 24, 'center');
      this.drawText('Use WASD/Arrows to Move, SHIFT to Swap Form', GAME_WIDTH/2, GAME_HEIGHT/2 + 70, 16, 'center');
      return;
    }
    
    if (this.state === GameState.GAME_OVER) {
       this.drawText('GAME OVER', GAME_WIDTH/2, GAME_HEIGHT/2, 60, 'center');
       return;
    }

    if (this.state === GameState.VICTORY) {
       this.drawText('YOU WIN!', GAME_WIDTH/2, GAME_HEIGHT/2, 60, 'center');
       return;
    }

    this.ctx.save();
    this.ctx.translate(-Math.floor(this.camera.x), -Math.floor(this.camera.y));

    // Draw Map
    for (let y = 0; y < this.levelMap.height; y++) {
      for (let x = 0; x < this.levelMap.width; x++) {
        const tile = this.levelMap.getTile(x, y);
        if (tile === 1) {
          this.ctx.fillStyle = '#8B4513'; // Dirt
          this.ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          this.ctx.fillStyle = '#228B22'; // Grass top
          this.ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, 4);
        } else if (tile === 2) {
          this.ctx.fillStyle = '#AAAAAA'; // Breakable
          this.ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          this.ctx.strokeStyle = '#666';
          this.ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // Draw Entities
    for (const ent of this.entities) {
      ent.draw(this.ctx, 0, 0); // They handle their own offsets if needed? No, pass 0 since context is translated
    }

    // Draw Player
    this.player.draw(this.ctx, this.player.pos.x, this.player.pos.y);

    this.ctx.restore();
  }

  drawText(text: string, x: number, y: number, size: number, align: CanvasTextAlign) {
    this.ctx.fillStyle = 'black';
    this.ctx.font = `bold ${size}px sans-serif`;
    this.ctx.textAlign = align;
    this.ctx.fillText(text, x + 1, y + 1); // Shadow
    this.ctx.fillStyle = 'white';
    this.ctx.fillText(text, x, y);
  }

  handleInput(key: string, isDown: boolean) {
    if (key === 'left') this.input.left = isDown;
    if (key === 'right') this.input.right = isDown;
    if (key === 'up') this.input.up = isDown;
    if (key === 'action') this.input.action = isDown;
    if (key === 'ok') {
      this.input.up = isDown; // OK is jump too
      if (isDown && this.state === GameState.MENU) {
        this.lives = 3;
        this.score = 0;
        this.unlockedForms = new Set([BallForm.NORMAL]);
        this.loadLevel(0);
      } else if (isDown && (this.state === GameState.GAME_OVER || this.state === GameState.VICTORY)) {
        this.state = GameState.MENU;
      }
    }
  }
}
