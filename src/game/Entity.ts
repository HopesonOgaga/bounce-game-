import { Vector, Rect } from './types';
import { Player } from './Player';
import { LevelMap } from './LevelMap';
import { TILE_SIZE } from './constants';

export enum EntityType {
  COLLECTIBLE,
  SPIKE,
  MOVING_PLATFORM,
  ENEMY,
  TRANSFORM_HEAVY,
  TRANSFORM_LIGHT,
  TRANSFORM_NORMAL,
  EXIT,
  BOSS,
  BOSS_PROJECTILE
}

export class Entity {
  id: number;
  type: EntityType;
  pos: Vector;
  width: number;
  height: number;
  active: boolean = true;
  timer: number = 0;

  // Custom data for enemies/platforms/boss
  velX: number = 0;
  velY: number = 0;
  startX: number = 0;
  startY: number = 0;
  rangeX: number = 0;
  hp: number = 3;
  phase: number = 1;
  shootTimer: number = 0;
  
  constructor(id: number, type: EntityType, x: number, y: number) {
    this.id = id;
    this.type = type;
    this.pos = { x, y };
    
    // Default dimensions based on type
    if (this.type === EntityType.COLLECTIBLE || this.type >= EntityType.TRANSFORM_HEAVY && this.type <= EntityType.TRANSFORM_NORMAL) {
      this.width = 10;
      this.height = 10;
    } else if (this.type === EntityType.BOSS) {
      this.width = 40;
      this.height = 40;
    } else if (this.type === EntityType.BOSS_PROJECTILE) {
      this.width = 8;
      this.height = 8;
    } else {
      this.width = TILE_SIZE;
      this.height = TILE_SIZE;
    }
    this.startX = x;
    this.startY = y;
  }

  update(levelMap: LevelMap, player?: Player, addEntity?: (e: Entity) => void) {
    this.timer++;
    
    if (this.type === EntityType.ENEMY || this.type === EntityType.MOVING_PLATFORM) {
      if (this.rangeX > 0) {
        this.pos.x += this.velX;
        if (Math.abs(this.pos.x - this.startX) > this.rangeX) {
          this.velX *= -1;
        }
      }
    } else if (this.type === EntityType.BOSS_PROJECTILE) {
      this.pos.x += this.velX;
      this.pos.y += this.velY;
      // Die if hotting walls (simplified)
      const tX = Math.floor(this.pos.x/TILE_SIZE);
      const tY = Math.floor(this.pos.y/TILE_SIZE);
      if (levelMap.isSolid(levelMap.getTile(tX, tY))) {
        this.active = false;
      }
    } else if (this.type === EntityType.BOSS) {
      // Hovering movement
      const scale = TILE_SIZE / 16;
      this.pos.y = this.startY + Math.sin(this.timer * 0.05) * 10 * scale;
      
      if (player) {
        // Move towards player slowly in phase 2
        if (this.phase === 2) {
          const dx = player.pos.x - (this.pos.x + 20 * scale);
          this.pos.x += Math.sign(dx) * 0.5 * scale;
        }
        
        // Shoot
        this.shootTimer++;
        if (this.shootTimer > (this.phase === 1 ? 120 : 70)) {
           this.shootTimer = 0;
           if (addEntity) {
              const proj = new Entity(-1, EntityType.BOSS_PROJECTILE, this.pos.x + 20*scale, this.pos.y + 20*scale);
              const px = player.pos.x - proj.pos.x;
              const py = player.pos.y - proj.pos.y;
              const mag = Math.sqrt(px*px + py*py);
              const speed = (this.phase === 1 ? 1.5 : 2.5) * scale;
              proj.velX = (px/mag) * speed;
              proj.velY = (py/mag) * speed;
              addEntity(proj);
           }
        }
      }
    }
  }

  getHitbox(): Rect {
    // Collectibles hitboxes centered
    if (this.type === EntityType.COLLECTIBLE || (this.type >= EntityType.TRANSFORM_HEAVY && this.type <= EntityType.TRANSFORM_NORMAL)) {
       return {
         x: this.pos.x - this.width/2,
         y: this.pos.y - this.height/2,
         w: this.width,
         h: this.height
       };
    }
    return {
      x: this.pos.x,
      y: this.pos.y,
      w: this.width,
      h: this.height
    };
  }

  checkCollision(playerHitbox: Rect): boolean {
    if (!this.active) return false;
    const h = this.getHitbox();
    return (
      playerHitbox.x < h.x + h.w &&
      playerHitbox.x + playerHitbox.w > h.x &&
      playerHitbox.y < h.y + h.h &&
      playerHitbox.y + playerHitbox.h > h.y
    );
  }

  draw(ctx: CanvasRenderingContext2D, offsetX: number, offsetY: number) {
    if (!this.active) return;
    
    const x = this.pos.x - offsetX;
    const y = this.pos.y - offsetY;
    const scale = TILE_SIZE / 16;
    
    ctx.save();
    
    if (this.type === EntityType.COLLECTIBLE) {
      // Small glowing orb
      ctx.beginPath();
      ctx.arc(x, y, 4 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#ffdf00';
      ctx.shadowBlur = 10 * scale;
      ctx.shadowColor = '#ffdf00';
      ctx.fill();
    } else if (this.type === EntityType.SPIKE) {
      // Draw spike
      ctx.fillStyle = '#111'; // make them darker and sharper
      ctx.beginPath();
      ctx.moveTo(x, y + this.height);
      ctx.lineTo(x + this.width / 2, y + this.height * 0.2);
      ctx.lineTo(x + this.width, y + this.height);
      ctx.fill();
      
      // inner highlight
      ctx.fillStyle = '#444';
      ctx.beginPath();
      ctx.moveTo(x + this.width/4, y + this.height);
      ctx.lineTo(x + this.width / 2, y + this.height * 0.2);
      ctx.lineTo(x + this.width/2, y + this.height);
      ctx.fill();

    } else if (this.type === EntityType.ENEMY) {
      ctx.fillStyle = '#800080';
      ctx.fillRect(x, y, this.width, this.height);
      // angry eyes
      ctx.fillStyle = 'red';
      ctx.fillRect(x + 2*scale, y + 2*scale, 3*scale, 3*scale);
      ctx.fillRect(x + 10*scale, y + 2*scale, 3*scale, 3*scale);
    } else if (this.type === EntityType.EXIT) {
      ctx.fillStyle = '#00ff00';
      ctx.fillRect(x - 8*scale, y - 8*scale, 16*scale, 16*scale);
    } else if (this.type === EntityType.TRANSFORM_HEAVY || this.type === EntityType.TRANSFORM_LIGHT || this.type === EntityType.TRANSFORM_NORMAL) {
      ctx.beginPath();
      ctx.arc(x, y, 6 * scale, 0, Math.PI * 2);
      ctx.fillStyle = this.type === EntityType.TRANSFORM_HEAVY ? '#888' : (this.type === EntityType.TRANSFORM_LIGHT ? '#ffffbb' : '#ff0000');
      ctx.fill();
    } else if (this.type === EntityType.BOSS) {
      // Floating cube machine
      ctx.fillStyle = '#444';
      ctx.fillRect(x, y, this.width, this.height);
      ctx.fillStyle = this.phase === 1 ? '#00ffff' : '#ff00ff';
      // core
      ctx.fillRect(x + 10*scale, y + 10*scale, 20*scale, 20*scale);
      
      // Eye moving
      const eyeX = x + 15*scale + Math.sin(this.timer * 0.1) * 5*scale;
      ctx.fillStyle = '#fff';
      ctx.fillRect(eyeX, y + 15*scale, 10*scale, 10*scale);
    } else if (this.type === EntityType.BOSS_PROJECTILE) {
      ctx.fillStyle = '#ff00ff';
      ctx.beginPath();
      ctx.arc(x + 4*scale, y + 4*scale, 4*scale, 0, Math.PI*2);
      ctx.fill();
    }
    
    ctx.restore();
  }
}
