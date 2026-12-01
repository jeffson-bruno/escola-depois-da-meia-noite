import Phaser from 'phaser';
import type { Direction } from '../config/characterCatalog';
import {
  VIGIA_ENTITY_CONFIG,
  VIGIA_INITIAL_SPAWN,
  getVigiaAnimationKey,
  type VigiaBehaviorMode,
} from '../config/vigiaConfig';
import type { RectBounds } from '../types/map';
import type { WorldPoint } from '../types/navigation';
import type { VigiaState } from '../systems/vigia/vigiaTypes';

/**
 * Entidade física e visual do Vigia no Phaser 3.
 * Usa exclusivamente o spritesheet oficial 80x80 (4x4: down, up, left, right),
 * posicionando o sprite de modo que o centro do collider dos pés corresponda
 * exatamente às coordenadas navegáveis da grade A*.
 */
export class Vigia {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;

  private direction: Direction = 'down';
  private currentAnimationKey = '';

  constructor(
    scene: Phaser.Scene,
    colliderCenterX = VIGIA_INITIAL_SPAWN.x,
    colliderCenterY = VIGIA_INITIAL_SPAWN.y
  ) {
    const cfg = VIGIA_ENTITY_CONFIG;

    this.sprite = scene.physics.add.sprite(
      colliderCenterX,
      colliderCenterY - cfg.colliderCenterOffsetY,
      cfg.textureKey,
      cfg.animations.idleFrames.down
    );

    this.sprite.setScale(cfg.visualScale);
    this.sprite.setDepth(10);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(cfg.physicsBody.width, cfg.physicsBody.height);
    body.setOffset(cfg.physicsBody.offsetX, cfg.physicsBody.offsetY);
    body.pushable = false;

    this.ensureAnimations(scene);
    this.playAnimation(getVigiaAnimationKey('IDLE', 'down'));
  }

  private ensureAnimations(scene: Phaser.Scene): void {
    const directions: readonly Direction[] = ['down', 'up', 'left', 'right'];
    const { animations, textureKey } = VIGIA_ENTITY_CONFIG;

    for (const dir of directions) {
      const idleKey = getVigiaAnimationKey('IDLE', dir);
      if (!scene.anims.exists(idleKey)) {
        scene.anims.create({
          key: idleKey,
          frames: [{ key: textureKey, frame: animations.idleFrames[dir] }],
          frameRate: 1,
          repeat: 0,
        });
      }

      const modes: Array<{ mode: VigiaBehaviorMode; fps: number }> = [
        { mode: 'PATROL', fps: animations.patrolFps },
        { mode: 'INVESTIGATE', fps: animations.investigateFps },
        { mode: 'CHASE', fps: animations.chaseFps },
      ];

      for (const entry of modes) {
        const key = getVigiaAnimationKey(entry.mode, dir);
        if (!scene.anims.exists(key)) {
          scene.anims.create({
            key,
            frames: scene.anims.generateFrameNumbers(textureKey, {
              frames: [...animations.walkFrames[dir]],
            }),
            frameRate: entry.fps,
            repeat: -1,
          });
        }
      }
    }
  }

  public applySteering(
    vx: number,
    vy: number,
    direction: Direction,
    fsmState: VigiaState
  ): void {
    this.direction = direction;
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(vx, vy);

    const moving = Math.hypot(vx, vy) >= 1;
    let mode: VigiaBehaviorMode = 'IDLE';
    if (moving) {
      if (fsmState === 'CHASE') {
        mode = 'CHASE';
      } else if (fsmState === 'INVESTIGATE' || fsmState === 'SEARCH') {
        mode = 'INVESTIGATE';
      } else {
        mode = 'PATROL';
      }
    }

    this.playAnimation(getVigiaAnimationKey(mode, direction));
  }

  public syncDepthAgainstPlayer(playerBodyY: number, playerBodyHeight: number): void {
    const vigiaBounds = this.getExactBodyBounds();
    const vigiaFeetY = vigiaBounds.y + vigiaBounds.height;
    const playerFeetY = playerBodyY + playerBodyHeight;
    // Mantém ambos abaixo das marquises/estantes (depth 16) e da camada de escuridão (40)
    this.sprite.setDepth(vigiaFeetY >= playerFeetY ? 10.2 : 9.8);
  }

  public setColliderCenterPosition(x: number, y: number): void {
    const spriteX = x;
    const spriteY = y - VIGIA_ENTITY_CONFIG.colliderCenterOffsetY;
    this.sprite.setPosition(spriteX, spriteY);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(spriteX, spriteY);
  }

  public getColliderCenter(): WorldPoint {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    return {
      x: body.x + body.width / 2,
      y: body.y + body.height / 2,
    };
  }

  public getExactBodyBounds(): RectBounds {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    return {
      x: body.x,
      y: body.y,
      width: body.width,
      height: body.height,
    };
  }

  public stopImmediate(): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.playAnimation(getVigiaAnimationKey('IDLE', this.direction));
  }

  public reset(
    colliderCenterX = VIGIA_INITIAL_SPAWN.x,
    colliderCenterY = VIGIA_INITIAL_SPAWN.y
  ): void {
    this.direction = 'down';
    this.currentAnimationKey = '';
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    this.setColliderCenterPosition(colliderCenterX, colliderCenterY);
    this.sprite.setDepth(10);
    this.playAnimation(getVigiaAnimationKey('IDLE', 'down'));
  }

  public destroy(): void {
    this.sprite.destroy();
  }

  private playAnimation(key: string): void {
    if (this.currentAnimationKey === key) {
      return;
    }
    this.currentAnimationKey = key;
    this.sprite.play(key, true);
  }
}
