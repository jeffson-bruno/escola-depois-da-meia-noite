import { ITEM_CATALOG } from '../../config/itemCatalog';
import type { ItemId } from '../../types/app';
import type { InventoryItemSlot, InventorySnapshot } from '../../types/survival';

export interface InventoryAddResult {
  added: boolean;
  reason?: 'duplicate-unique';
  quantity: number;
}

export interface InventoryConsumeResult {
  consumed: boolean;
  remaining: number;
}

/**
 * Gerenciador puro e determinístico do inventário do jogador.
 * Itens únicos (chaves, lanterna, fusível) não podem ser duplicados;
 * consumíveis e bilhetes são empilháveis; quantidades nunca ficam negativas.
 */
export class InventorySystem {
  private readonly quantities = new Map<ItemId, number>();
  private readonly collectedNotes = new Set<string>();

  public addItem(itemId: ItemId, noteId?: string): InventoryAddResult {
    const def = ITEM_CATALOG[itemId];
    const current = this.quantities.get(itemId) ?? 0;

    if (!def.stackable && current > 0) {
      return {
        added: false,
        reason: 'duplicate-unique',
        quantity: current,
      };
    }

    if (itemId === 'note' && noteId) {
      if (this.collectedNotes.has(noteId)) {
        return {
          added: false,
          reason: 'duplicate-unique',
          quantity: current,
        };
      }
      this.collectedNotes.add(noteId);
    }

    const next = current + 1;
    this.quantities.set(itemId, next);
    return {
      added: true,
      quantity: next,
    };
  }

  public consumeItem(itemId: ItemId, amount = 1): InventoryConsumeResult {
    if (amount <= 0) {
      return {
        consumed: false,
        remaining: this.getQuantity(itemId),
      };
    }

    const current = this.quantities.get(itemId) ?? 0;
    if (current < amount) {
      return {
        consumed: false,
        remaining: current,
      };
    }

    const remaining = Math.max(0, current - amount);
    if (remaining === 0) {
      this.quantities.delete(itemId);
    } else {
      this.quantities.set(itemId, remaining);
    }

    return {
      consumed: true,
      remaining,
    };
  }

  public hasItem(itemId: ItemId): boolean {
    return (this.quantities.get(itemId) ?? 0) > 0;
  }

  public getQuantity(itemId: ItemId): number {
    return this.quantities.get(itemId) ?? 0;
  }

  public isEmpty(): boolean {
    return this.quantities.size === 0;
  }

  public getCollectedNoteIds(): string[] {
    return Array.from(this.collectedNotes);
  }

  public getSlots(): InventoryItemSlot[] {
    const order: ItemId[] = [
      'flashlight',
      'battery',
      'office_key',
      'gate_key',
      'fuse',
      'note',
    ];

    const slots: InventoryItemSlot[] = [];
    for (const id of order) {
      const quantity = this.getQuantity(id);
      if (quantity <= 0) continue;
      const def = ITEM_CATALOG[id];
      slots.push({
        id,
        name: def.name,
        description: def.description,
        category: def.category,
        quantity,
        stackable: def.stackable,
        iconPath: def.iconPath,
      });
    }
    return slots;
  }

  public getSnapshot(): InventorySnapshot {
    return {
      slots: this.getSlots(),
      batteryPacks: this.getQuantity('battery'),
      hasFlashlight: this.hasItem('flashlight'),
      hasOfficeKey: this.hasItem('office_key'),
      hasGateKey: this.hasItem('gate_key'),
      hasFuse: this.hasItem('fuse'),
      notesCollected: this.getQuantity('note'),
    };
  }

  public reset(): void {
    this.quantities.clear();
    this.collectedNotes.clear();
  }
}
