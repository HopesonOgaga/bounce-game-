import { Vector, InputCoords, BallForm, Rect } from './types';
import {
  PLAYER_RADIUS,
  GRAVITY,
  MAX_FALL_SPEED,
  FRICTION,
  AIR_FRICTION,
  NORMAL_JUMP_IMPULSE,
  HEAVY_JUMP_IMPULSE,
  LIGHT_JUMP_IMPULSE,
  FLOAT_FORCE,
  MAX_SPEED,
  ACCELERATION,
  HEAVY_ACCEL,
  LIGHT_ACCEL,
  TILE_SIZE
} from './constants';
import { LevelMap } from './LevelMap';
import { Entity } from './Entity';

export class Player {
  pos: Vector;
  vel: Vector;
  radius: number = PLAYER_RADIUS;
  form: BallForm = BallForm.NORMAL;
  onGround: boolean = false;
  rotation: number = 0;

  squashX: number = 1;
  squashY: number = 1;

  constructor(x: number, y: number) {
    this.pos = { x, y };
    this.vel = { x: 0, y: 0 };
  }

  update(input: InputCoords, levelMap: LevelMap) {
    let accel = this.form === BallForm.HEAVY ? HEAVY_ACCEL : (this.form === BallForm.LIGHT ? LIGHT_ACCEL : ACCELERATION);
    let maxSpeed = this.form === BallForm.HEAVY ? MAX_SPEED * 0.7 : MAX_SPEED;

    // Movement
    if (input.left) {
      this.vel.x -= accel;
    }
    if (input.right) {
      this.vel.x += accel;
    }

    // Friction
    if (!input.left && !input.right) {
      this.vel.x *= this.onGround ? FRICTION : AIR_FRICTION;
    }

    // Clamping speed
    if (Math.abs(this.vel.x) > maxSpeed) {
      this.vel.x = Math.sign(this.vel.x) * maxSpeed;
    }

    // Gravity
    this.vel.y += GRAVITY;

    // Extra float force in light form
    if (this.form === BallForm.LIGHT && input.up && this.vel.y > 0) {
      this.vel.y += FLOAT_FORCE;
    }

    // Jump
    if (this.onGround && input.up) {
      this.vel.y = this.form === BallForm.HEAVY ? HEAVY_JUMP_IMPULSE :
                   this.form === BallForm.LIGHT ? LIGHT_JUMP_IMPULSE : NORMAL_JUMP_IMPULSE;
      this.onGround = false;
      this.squashX = 0.8;
      this.squashY = 1.2;
    }

    if (this.vel.y > MAX_FALL_SPEED) {
      this.vel.y = MAX_FALL_SPEED;
    }

    // Collision Detection and Resolution (X Axis)
    this.pos.x += this.vel.x;
    this.handleCollisions(levelMap, true);

    // Collision Detection and Resolution (Y Axis)
    this.pos.y += this.vel.y;
    this.onGround = false;
    this.handleCollisions(levelMap, false);

    // Rotation based on movement
    this.rotation += this.vel.x * 0.1;

    // Recover squash
    this.squashX += (1 - this.squashX) * 0.1;
    this.squashY += (1 - this.squashY) * 0.1;

    // Screen bounds (fall off world -> dead)
    // Handled in main loop
  }

  handleCollisions(levelMap: LevelMap, isAxisX: boolean) {
    const hitbox = isAxisX ? this.getHitboxX() : this.getHitboxY();
    const minCol = Math.floor(hitbox.x / TILE_SIZE);
    const maxCol = Math.floor((hitbox.x + hitbox.w) / TILE_SIZE);
    const minRow = Math.floor(hitbox.y / TILE_SIZE);
    const maxRow = Math.floor((hitbox.y + hitbox.h) / TILE_SIZE);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const tile = levelMap.getTile(c, r);
        if (levelMap.isSolid(tile)) {
          // Collision!
          if (isAxisX) {
            // Breakable block?
            if (tile === 2 && this.form === BallForm.HEAVY && Math.abs(this.vel.x) > 1) {
               levelMap.setTile(c, r, 0); // break it
               continue;
            }

            if (this.vel.x > 0) {
              this.pos.x = c * TILE_SIZE - this.radius;
            } else if (this.vel.x < 0) {
              this.pos.x = (c + 1) * TILE_SIZE + this.radius;
            }
            this.vel.x = 0;
          } else {
            if (tile === 2 && this.form === BallForm.HEAVY && this.vel.y > 2) {
               levelMap.setTile(c, r, 0); // break it from top falling? Maybe. Let's say yes.
               continue;
            }

            if (this.vel.y > 0) {
              this.pos.y = r * TILE_SIZE - this.radius;
              this.onGround = true;
              // Bounce mechanic
              if (this.form === BallForm.NORMAL && this.vel.y > 1.5) {
                // Elastic bounce based on fall speed
                this.vel.y = -this.vel.y * 0.4;
                if (Math.abs(this.vel.y) < 1) this.vel.y = 0;
                this.onGround = false;
              } else {
                this.vel.y = 0;
              }
              // Squash when landing
              if (!this.onGround) {
                this.squashX = 1.3;
                this.squashY = 0.7;
              }
            } else if (this.vel.y < 0) {
              this.pos.y = (r + 1) * TILE_SIZE + this.radius;
              this.vel.y = 0;
            }
          }
        }
      }
    }
  }

  getHitbox(): Rect {
    return {
      x: this.pos.x - this.radius,
      y: this.pos.y - this.radius,
      w: this.radius * 2,
      h: this.radius * 2
    };
  }

  getHitboxX(): Rect {
    return {
      x: this.pos.x - this.radius,
      y: this.pos.y - this.radius + 4,
      w: this.radius * 2,
      h: this.radius * 2 - 8
    };
  }

  getHitboxY(): Rect {
    return {
      x: this.pos.x - this.radius + 4,
      y: this.pos.y - this.radius,
      w: this.radius * 2 - 8,
      h: this.radius * 2
    };
  }

  draw(ctx: CanvasRenderingContext2D, screenX: number, screenY: number) {
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.rotate(this.rotation);
    ctx.scale(this.squashX, this.squashY);

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);

    let color = '#ff0000'; // Default normal red
    if (this.form === BallForm.HEAVY) color = '#888888';
    if (this.form === BallForm.LIGHT) color = '#ffffbb';
    
    // Add a simple gradient to look like a pseudo-3D ball
    const grad = ctx.createRadialGradient(-this.radius/3, -this.radius/3, this.radius/4, 0, 0, this.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, color);
    
    ctx.fillStyle = grad;
    ctx.fill();

    // Draw an equator line to show rotation clearly
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-this.radius, 0);
    ctx.lineTo(this.radius, 0);
    ctx.stroke();

    ctx.restore();
  }
}
