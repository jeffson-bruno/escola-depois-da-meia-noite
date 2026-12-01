import { ASSET_MANIFEST } from '../../config/assetManifest';
import { ITEM_CATALOG } from '../../config/itemCatalog';
import type { DoorModel } from '../../entities/doorModel';
import type { Segment2D } from '../../types/collision';
import type { InteractionPromptState } from '../../types/interaction';
import type { PowerState } from '../../types/lighting';
import type { RectBounds } from '../../types/map';
import type { WorldPoint } from '../../types/navigation';
import type {
  ElectricalPanelDefinition,
  HidingSpotDefinition,
  ItemSpawnDefinition,
} from '../../types/survival';
import {
  distancePointToRect,
  getRectCenter,
  segmentsIntersect,
} from '../collision/collisionGeometry';

export interface DoorCandidateEvaluation {
  model: DoorModel;
  distance: number;
}

export interface ItemCandidateEvaluation {
  kind: 'item';
  spawn: ItemSpawnDefinition;
  distance: number;
}

export interface ElectricalPanelCandidateEvaluation {
  kind: 'electrical-panel';
  panel: ElectricalPanelDefinition;
  distance: number;
}

export interface HidingSpotCandidateEvaluation {
  kind: 'hiding-spot';
  spot: HidingSpotDefinition;
  distance: number;
}

export type PrimaryInteractableCandidate =
  | { kind: 'door'; model: DoorModel; distance: number }
  | ItemCandidateEvaluation
  | ElectricalPanelCandidateEvaluation;

export function getDoorIconPath(model: DoorModel): string | null {
  const state = model.getState();
  if (model.definition.isGate) {
    return state === 'OPEN'
      ? ASSET_MANIFEST.objGateOpen.path
      : ASSET_MANIFEST.objGateClosed.path;
  }
  if (state === 'OPEN') {
    return ASSET_MANIFEST.objDoorOpen.path;
  }
  if (state === 'LOCKED') {
    return ASSET_MANIFEST.objDoorLocked.path;
  }
  return ASSET_MANIFEST.objDoorClosed.path;
}

export function hasLineOfSightToRect(
  origin: WorldPoint,
  targetBounds: RectBounds,
  wallSegments: readonly Segment2D[]
): boolean {
  const insetX = Math.min(6, targetBounds.width * 0.25);
  const insetY = Math.min(4, targetBounds.height * 0.25);
  const cy = targetBounds.y + targetBounds.height / 2;
  const cx = targetBounds.x + targetBounds.width / 2;

  const samplePoints: WorldPoint[] =
    targetBounds.width >= targetBounds.height
      ? [
          { x: targetBounds.x + insetX, y: cy },
          { x: cx, y: cy },
          { x: targetBounds.x + targetBounds.width - insetX, y: cy },
        ]
      : [
          { x: cx, y: targetBounds.y + insetY },
          { x: cx, y: cy },
          { x: cx, y: targetBounds.y + targetBounds.height - insetY },
        ];

  for (let i = 0; i < samplePoints.length; i++) {
    const ray: Segment2D = {
      x1: origin.x,
      y1: origin.y,
      x2: samplePoints[i].x,
      y2: samplePoints[i].y,
    };

    let blocked = false;
    for (let j = 0; j < wallSegments.length; j++) {
      if (segmentsIntersect(ray, wallSegments[j])) {
        blocked = true;
        break;
      }
    }

    if (!blocked) {
      return true;
    }
  }

  return false;
}

export const hasLineOfSightToDoor = hasLineOfSightToRect;

export function findNearestValidDoor(
  playerBody: RectBounds,
  doorModels: readonly DoorModel[],
  wallSegments: readonly Segment2D[]
): DoorCandidateEvaluation | null {
  const playerCenter = getRectCenter(playerBody);
  let best: DoorCandidateEvaluation | null = null;

  for (let i = 0; i < doorModels.length; i++) {
    const model = doorModels[i];
    const bounds = model.getBounds();
    const distance = distancePointToRect(playerCenter.x, playerCenter.y, bounds);

    if (distance > model.definition.interactionDistance) {
      continue;
    }

    if (!hasLineOfSightToRect(playerCenter, bounds, wallSegments)) {
      continue;
    }

    if (!best || distance < best.distance) {
      best = { model, distance };
    }
  }

  return best;
}

export function getItemSpawnBounds(spawn: ItemSpawnDefinition): RectBounds {
  return {
    x: spawn.x - spawn.width / 2,
    y: spawn.y - spawn.height / 2,
    width: spawn.width,
    height: spawn.height,
  };
}

export function findNearestValidItem(
  playerBody: RectBounds,
  availableItems: readonly ItemSpawnDefinition[],
  wallSegments: readonly Segment2D[]
): ItemCandidateEvaluation | null {
  const playerCenter = getRectCenter(playerBody);
  let best: ItemCandidateEvaluation | null = null;

  for (const spawn of availableItems) {
    const bounds = getItemSpawnBounds(spawn);
    const distance = distancePointToRect(playerCenter.x, playerCenter.y, bounds);
    if (distance > spawn.interactionRadius) {
      continue;
    }
    if (!hasLineOfSightToRect(playerCenter, bounds, wallSegments)) {
      continue;
    }
    if (!best || distance < best.distance) {
      best = { kind: 'item', spawn, distance };
    }
  }

  return best;
}

export function findNearestValidElectricalPanel(
  playerBody: RectBounds,
  panel: ElectricalPanelDefinition,
  wallSegments: readonly Segment2D[]
): ElectricalPanelCandidateEvaluation | null {
  const playerCenter = getRectCenter(playerBody);
  const distance = distancePointToRect(
    playerCenter.x,
    playerCenter.y,
    panel.bounds
  );
  if (distance > panel.interactionDistance) {
    return null;
  }
  if (!hasLineOfSightToRect(playerCenter, panel.bounds, wallSegments)) {
    return null;
  }
  return { kind: 'electrical-panel', panel, distance };
}

/**
 * Seleciona o alvo prioritário para a tecla [E] sem acionamento duplo:
 * quando um item coletável ou quadro elétrico e uma porta estão no alcance,
 * prioriza o alvo mais próximo (com leve prioridade para itens dentro de <= 28 px).
 */
export function selectPrimaryInteractable(
  playerBody: RectBounds,
  doorModels: readonly DoorModel[],
  availableItems: readonly ItemSpawnDefinition[],
  electricalPanel: ElectricalPanelDefinition | null,
  wallSegments: readonly Segment2D[]
): PrimaryInteractableCandidate | null {
  const itemCandidate = findNearestValidItem(
    playerBody,
    availableItems,
    wallSegments
  );
  const panelCandidate = electricalPanel
    ? findNearestValidElectricalPanel(playerBody, electricalPanel, wallSegments)
    : null;
  const doorCandidate = findNearestValidDoor(
    playerBody,
    doorModels,
    wallSegments
  );

  const candidates: PrimaryInteractableCandidate[] = [];
  if (itemCandidate) {
    candidates.push(itemCandidate);
  }
  if (panelCandidate) {
    candidates.push(panelCandidate);
  }
  if (doorCandidate) {
    candidates.push({
      kind: 'door',
      model: doorCandidate.model,
      distance: doorCandidate.distance,
    });
  }

  if (candidates.length === 0) {
    return null;
  }

  const score = (c: PrimaryInteractableCandidate): number => {
    if (c.kind === 'item') return c.distance - 6;
    if (c.kind === 'electrical-panel') return c.distance - 4;
    return c.distance;
  };

  candidates.sort((a, b) => score(a) - score(b));
  return candidates[0];
}

export function buildDoorPromptState(
  candidate: DoorCandidateEvaluation,
  feedbackText: string | null
): InteractionPromptState {
  const { model, distance } = candidate;
  return {
    targetId: model.id,
    targetName: model.definition.name,
    kind: model.definition.isGate ? 'gate' : 'door',
    keyHint: 'E',
    state: model.getState(),
    actionLabel: model.getPromptLabel(),
    feedbackText,
    iconPath: getDoorIconPath(model),
    distance: Math.round(distance),
  };
}

export function buildPrimaryPromptState(
  candidate: PrimaryInteractableCandidate,
  powerState: PowerState,
  feedbackText: string | null
): InteractionPromptState {
  if (candidate.kind === 'door') {
    return buildDoorPromptState(
      { model: candidate.model, distance: candidate.distance },
      feedbackText
    );
  }

  if (candidate.kind === 'item') {
    const def = ITEM_CATALOG[candidate.spawn.itemId];
    return {
      targetId: candidate.spawn.spawnId,
      targetName: candidate.spawn.label,
      kind: 'item',
      keyHint: 'E',
      state: 'AVAILABLE',
      actionLabel:
        candidate.spawn.itemId === 'note'
          ? `Ler ${candidate.spawn.label.toLowerCase()}`
          : `Coletar ${def.name.toLowerCase()}`,
      feedbackText,
      iconPath: def.iconPath,
      distance: Math.round(candidate.distance),
    };
  }

  return {
    targetId: candidate.panel.id,
    targetName: candidate.panel.name,
    kind: 'electrical-panel',
    keyHint: 'E',
    state: powerState === 'RESTORED' ? 'RESTORED' : 'DAMAGED',
    actionLabel:
      powerState === 'RESTORED'
        ? 'Quadro elétrico funcionando'
        : 'Inspecionar quadro elétrico',
    feedbackText,
    iconPath:
      powerState === 'RESTORED'
        ? ASSET_MANIFEST.objElectricalPanelOpen.path
        : ASSET_MANIFEST.objElectricalPanelClosed.path,
    distance: Math.round(candidate.distance),
  };
}

export function buildHidingSpotPromptState(
  spot: HidingSpotDefinition,
  distance: number,
  isHidden: boolean,
  feedbackText: string | null
): InteractionPromptState {
  return {
    targetId: spot.id,
    targetName: spot.name,
    kind: 'hiding-spot',
    keyHint: 'H',
    state: isHidden ? 'HIDDEN' : 'AVAILABLE',
    actionLabel: isHidden
      ? `Sair de ${spot.name.toLowerCase()}`
      : 'Esconder-se',
    feedbackText,
    iconPath: isHidden
      ? ASSET_MANIFEST.objLockerOpen.path
      : ASSET_MANIFEST.objLockerClosed.path,
    distance: Math.round(distance),
  };
}
