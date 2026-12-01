import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { ITEM_SPAWN_CONFIG } from '../src/game/config/itemSpawnConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { rectToBoundarySegments } from '../src/game/systems/collision/collisionGeometry';
import { InventorySystem } from '../src/game/systems/inventory/InventorySystem';
import { GameSessionManager } from '../src/game/systems/session/GameSessionManager';

describe('Sistema de inventário e coleta contextual', () => {
  it('gerencia adição única, rejeição de duplicata, empilhamento, consumo, limites e reinício', () => {
    const inv = new InventorySystem();
    expect(inv.isEmpty()).toBe(true);

    expect(inv.addItem('office_key').added).toBe(true);
    expect(inv.addItem('office_key')).toEqual({
      added: false,
      reason: 'duplicate-unique',
      quantity: 1,
    });

    expect(inv.addItem('battery').added).toBe(true);
    expect(inv.addItem('battery').quantity).toBe(2);

    const consumeOk = inv.consumeItem('battery', 1);
    expect(consumeOk).toEqual({ consumed: true, remaining: 1 });

    inv.consumeItem('battery', 1);
    expect(inv.getQuantity('battery')).toBe(0);

    const consumeMissing = inv.consumeItem('battery', 1);
    expect(consumeMissing).toEqual({ consumed: false, remaining: 0 });
    expect(inv.getQuantity('battery')).toBeGreaterThanOrEqual(0);

    inv.reset();
    expect(inv.isEmpty()).toBe(true);
    expect(inv.getSlots()).toEqual([]);
  });

  it('valida coleta por alcance, linha de visão, pausa e não duplicação na sessão', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    const wallSegments = STATIC_COLLIDERS.filter(
      (c) => c.kind === 'wall' || c.kind === 'boundary'
    ).flatMap(rectToBoundarySegments);

    const session = new GameSessionManager({
      characterId: 'lucas',
      doors,
      wallLineOfSightSegments: wallSegments,
      startImmediately: true,
    });

    const flashlightSpawn = ITEM_SPAWN_CONFIG.find(
      (s) => s.spawnId === 'spawn-flashlight'
    )!;

    // Fora do alcance
    expect(
      session.interactPrimary({ x: 400, y: 540, width: 16, height: 10 }).handled
    ).toBe(false);

    // Através de parede sólida da Sala 01 (corredor norte y=365 vs y=474)
    expect(
      session.interactPrimary({ x: 597, y: 365, width: 16, height: 10 }).handled
    ).toBe(false);

    // Durante pausa: rejeita coleta mesmo dentro do alcance
    session.addPauseReason('manual');
    const nearFlashlightBody = {
      x: flashlightSpawn.x - 8,
      y: flashlightSpawn.y + 18,
      width: 16,
      height: 10,
    };
    expect(session.interactPrimary(nearFlashlightBody).handled).toBe(false);

    // Retoma e coleta com sucesso
    session.removePauseReason('manual');
    const collectRes = session.interactPrimary(nearFlashlightBody);
    expect(collectRes.handled).toBe(true);
    expect(collectRes.collectedSpawnId).toBe('spawn-flashlight');
    expect(session.inventory.hasItem('flashlight')).toBe(true);
    expect(session.isSpawnCollected('spawn-flashlight')).toBe(true);

    // Não coleta novamente o mesmo item já recolhido
    const secondTry = session.interactPrimary(nearFlashlightBody);
    expect(secondTry.collectedSpawnId).toBeUndefined();
  });
});
