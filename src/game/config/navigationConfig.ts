import type { EntityClearance, WorldPoint } from '../types/navigation';
import type { RoomId } from '../types/map';

/**
 * Tamanho de célula escolhido para a grade de navegação: 8 px.
 * Justificativa: representa vãos de porta de 36–52 px e corredores entre carteiras
 * (~22–24 px) com precisão suficiente para o corpo físico do jogador (15,6 × 9,1 px)
 * e futura folga do Vigia, mantendo 209 × 118 = 24.662 células (busca A* < 2 ms).
 */
export const NAVIGATION_CELL_SIZE = 8;

export const DEFAULT_PLAYER_CLEARANCE: EntityClearance = {
  width: 16,
  height: 10,
  margin: 0,
};

export const VIGIA_NAVIGATION_CLEARANCE: EntityClearance = {
  width: 20,
  height: 14,
  margin: 0,
};

/**
 * Pontos âncora transitáveis em cada ambiente para validação de conectividade e patrulha.
 */
export const ROOM_WAYPOINTS: Record<
  Exclude<RoomId, 'bathrooms'>,
  WorldPoint
> = {
  'classroom-01': { x: 595, y: 550 },
  'classroom-02': { x: 1084, y: 444 },
  'computer-lab': { x: 392, y: 212 },
  library: { x: 662, y: 212 },
  office: { x: 1312, y: 228 },
  'electrical-room': { x: 1472, y: 212 },
  corridors: { x: 520, y: 348 },
  courtyard: { x: 740, y: 500 },
  'main-gate-area': { x: 836, y: 828 },
};
