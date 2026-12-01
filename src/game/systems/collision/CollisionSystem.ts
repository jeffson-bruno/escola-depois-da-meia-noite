import Phaser from 'phaser';
import { STATIC_COLLIDERS } from '../../config/collisionConfig';
import { SCHOOL_DOORS } from '../../config/doorConfig';
import { Door } from '../../entities/Door';
import type { Segment2D, StaticColliderDefinition } from '../../types/collision';
import { rectToBoundarySegments } from './collisionGeometry';

/**
 * Gerencia colisões estáticas (paredes, móveis, obstáculos, limites) e dinâmicas (portas)
 * registradas no sistema Arcade Physics do Phaser 3.
 */
export class CollisionSystem {
  public readonly staticGroup: Phaser.Physics.Arcade.StaticGroup;
  public readonly doorGroup: Phaser.Physics.Arcade.StaticGroup;
  public readonly staticDefinitions: readonly StaticColliderDefinition[];
  public readonly doors: readonly Door[];

  private readonly wallVisionSegments: Segment2D[];
  private readonly wallLineOfSightSegments: Segment2D[];
  private readonly staticZones: Phaser.GameObjects.Zone[] = [];

  constructor(scene: Phaser.Scene, playerSprite: Phaser.Physics.Arcade.Sprite) {
    this.staticDefinitions = STATIC_COLLIDERS;
    this.staticGroup = scene.physics.add.staticGroup();
    this.doorGroup = scene.physics.add.staticGroup();

    const visionSegments: Segment2D[] = [];
    const losWallSegments: Segment2D[] = [];

    for (const def of this.staticDefinitions) {
      if (def.blocksMovement) {
        const zone = scene.add.zone(
          def.x + def.width / 2,
          def.y + def.height / 2,
          def.width,
          def.height
        );
        this.staticGroup.add(zone);
        const body = zone.body as Phaser.Physics.Arcade.StaticBody;
        body.updateFromGameObject();
        this.staticZones.push(zone);
      }

      if (def.blocksVision) {
        const segments = rectToBoundarySegments(def);
        visionSegments.push(...segments);
        if (def.kind === 'wall' || def.kind === 'boundary') {
          losWallSegments.push(...segments);
        }
      }
    }

    this.wallVisionSegments = visionSegments;
    this.wallLineOfSightSegments = losWallSegments;

    this.doors = SCHOOL_DOORS.map(
      (doorDef) => new Door(scene, doorDef, this.doorGroup)
    );

    scene.physics.add.collider(playerSprite, this.staticGroup);
    scene.physics.add.collider(playerSprite, this.doorGroup);
  }

  public getWallLineOfSightSegments(): readonly Segment2D[] {
    return this.wallLineOfSightSegments;
  }

  public getVisionBlockingSegments(): Segment2D[] {
    const segments = [...this.wallVisionSegments];
    for (let i = 0; i < this.doors.length; i++) {
      const doorSegments = this.doors[i].getVisionSegments();
      for (let j = 0; j < doorSegments.length; j++) {
        segments.push(doorSegments[j]);
      }
    }
    return segments;
  }

  public resetDoors(): void {
    for (const door of this.doors) {
      door.reset();
    }
  }

  public getCounts(): {
    walls: number;
    furniture: number;
    obstacles: number;
    boundaries: number;
    totalStaticBodies: number;
    dynamicDoors: number;
  } {
    let walls = 0;
    let furniture = 0;
    let obstacles = 0;
    let boundaries = 0;

    for (const def of this.staticDefinitions) {
      if (def.kind === 'wall') walls++;
      else if (def.kind === 'furniture') furniture++;
      else if (def.kind === 'obstacle') obstacles++;
      else if (def.kind === 'boundary') boundaries++;
    }

    return {
      walls,
      furniture,
      obstacles,
      boundaries,
      totalStaticBodies: this.staticZones.length,
      dynamicDoors: this.doors.length,
    };
  }

  public destroy(): void {
    for (const door of this.doors) {
      door.destroy();
    }
    for (const zone of this.staticZones) {
      zone.destroy();
    }
    this.staticGroup.clear(false, false);
    this.doorGroup.clear(false, false);
  }
}
