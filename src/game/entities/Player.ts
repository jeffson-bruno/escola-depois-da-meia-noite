import Phaser from 'phaser';
import {
  CHARACTER_CATALOG,
  getCharacterAnimationKey,
  type CharacterDefinition,
  type Direction,
  type MovementState,
} from '../config/characterCatalog';
import {
  computeMovementStep,
  type MovementInput,
  type MovementStepResult,
} from '../systems/movement/playerMovement';
import type { CharacterId } from '../types/app';

export class Player {
  public readonly characterId: CharacterId;
  public readonly definition: CharacterDefinition;
  public readonly sprite: Phaser.Physics.Arcade.Sprite;

  private direction: Direction = 'down';
  private state: MovementState = 'IDLE';
  private currentAnimationKey = '';

  constructor(scene: Phaser.Scene, x: number, y: number, characterId: CharacterId) {
    this.characterId = characterId;
    this.definition = CHARACTER_CATALOG[characterId];

    this.sprite = scene.physics.add.sprite(
      x,
      y,
      this.definition.textureKey,
      this.definition.animations.idleFrames.down
    );

    this.sprite.setScale(this.definition.visualScale);
    this.sprite.setDepth(10);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(
      this.definition.physicsBody.width,
      this.definition.physicsBody.height
    );
    body.setOffset(
      this.definition.physicsBody.offsetX,
      this.definition.physicsBody.offsetY
    );

    this.ensureAnimations(scene);
    this.playAnimation(getCharacterAnimationKey(this.characterId, 'IDLE', 'down'));
  }

  private ensureAnimations(scene: Phaser.Scene): void {
    const directions: readonly Direction[] = ['down', 'up', 'left', 'right'];
    const { animations, textureKey } = this.definition;

    for (const dir of directions) {
      const idleKey = getCharacterAnimationKey(this.characterId, 'IDLE', dir);
      if (!scene.anims.exists(idleKey)) {
        scene.anims.create({
          key: idleKey,
          frames: [{ key: textureKey, frame: animations.idleFrames[dir] }],
          frameRate: 1,
          repeat: 0,
        });
      }

      const walkKey = getCharacterAnimationKey(this.characterId, 'WALK', dir);
      if (!scene.anims.exists(walkKey)) {
        scene.anims.create({
          key: walkKey,
          frames: scene.anims.generateFrameNumbers(textureKey, {
            frames: [...animations.walkFrames[dir]],
          }),
          frameRate: animations.walkFps,
          repeat: -1,
        });
      }

      const runKey = getCharacterAnimationKey(this.characterId, 'RUN', dir);
      if (!scene.anims.exists(runKey)) {
        scene.anims.create({
          key: runKey,
          frames: scene.anims.generateFrameNumbers(textureKey, {
            frames: [...animations.walkFrames[dir]],
          }),
          frameRate: animations.runFps,
          repeat: -1,
        });
      }
    }
  }

  public update(input: MovementInput, allowSprint = true): MovementStepResult {
    const effectiveInput: MovementInput = allowSprint
      ? input
      : { ...input, run: false };
    const step = computeMovementStep(
      this.characterId,
      effectiveInput,
      this.direction
    );
    this.direction = step.direction;
    this.state = step.state;

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(step.velocityX, step.velocityY);

    this.playAnimation(step.animationKey);
    return step;
  }

  public setHiddenVisual(hidden: boolean): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (hidden) {
      this.stopImmediate();
      body.enable = false;
      this.sprite.setVisible(false);
    } else {
      body.enable = true;
      this.sprite.setVisible(true);
    }
  }

  public setPositionImmediate(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.reset(x, y);
  }

  public stopImmediate(): void {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.state = 'IDLE';
    this.playAnimation(
      getCharacterAnimationKey(this.characterId, 'IDLE', this.direction)
    );
  }

  public reset(x: number, y: number): void {
    this.sprite.setVisible(true);
    this.sprite.setPosition(x, y);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(x, y);
    this.direction = 'down';
    this.state = 'IDLE';
    this.currentAnimationKey = '';
    this.playAnimation(getCharacterAnimationKey(this.characterId, 'IDLE', 'down'));
  }

  public getDirection(): Direction {
    return this.direction;
  }

  public getState(): MovementState {
    return this.state;
  }

  public getAnimationKey(): string {
    return this.currentAnimationKey;
  }

  public getVelocity(): { x: number; y: number } {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    return { x: Math.round(body.velocity.x), y: Math.round(body.velocity.y) };
  }

  public getBodyBounds(): { x: number; y: number; width: number; height: number } {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    return {
      x: Math.round(body.x),
      y: Math.round(body.y),
      width: Math.round(body.width),
      height: Math.round(body.height),
    };
  }

  public getExactBodyBounds(): { x: number; y: number; width: number; height: number } {
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    return {
      x: body.x,
      y: body.y,
      width: body.width,
      height: body.height,
    };
  }

  private playAnimation(key: string): void {
    if (this.currentAnimationKey === key) {
      return;
    }
    this.currentAnimationKey = key;
    this.sprite.play(key, true);
  }
}
