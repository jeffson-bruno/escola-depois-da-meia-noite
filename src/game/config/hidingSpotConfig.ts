import type { RectBounds } from '../types/map';
import type {
  ElectricalPanelDefinition,
  HidingSpotDefinition,
} from '../types/survival';
import { GAME_BALANCE } from './gameBalance';

export const ELECTRICAL_PANEL_CONFIG: ElectricalPanelDefinition = {
  id: 'electrical-panel',
  name: 'Quadro Elétrico',
  roomId: 'electrical-room',
  bounds: { x: 1378, y: 140, width: 52, height: 100 },
  interactionDistance: GAME_BALANCE.player.interactionDistancePx,
};

/**
 * Região física de conclusão além do portão principal (main-gate y: 856..888).
 */
export const EXIT_ZONE_CONFIG: RectBounds = {
  x: 724,
  y: 896,
  width: 226,
  height: 45,
};

const HIDING_RADIUS = GAME_BALANCE.player.hidingInteractionRadiusPx;

/**
 * Esconderijos distribuídos pelo mapa, posicionados junto a armários e estantes altas
 * com pontos de saída validados em células caminháveis do NavigationGrid.
 */
export const HIDING_SPOT_CONFIG: readonly HidingSpotDefinition[] = [
  {
    id: 'hide-corridor-west-lockers',
    name: 'Armários do Corredor Oeste',
    roomId: 'corridors',
    x: 148,
    y: 548,
    width: 36,
    height: 76,
    interactionRadius: HIDING_RADIUS,
    exitX: 184,
    exitY: 548,
  },
  {
    id: 'hide-lab-cabinet',
    name: 'Rack do Laboratório',
    roomId: 'computer-lab',
    x: 402,
    y: 168,
    width: 36,
    height: 56,
    interactionRadius: HIDING_RADIUS,
    exitX: 364,
    exitY: 204,
  },
  {
    id: 'hide-library-corner',
    name: 'Estante da Biblioteca',
    roomId: 'library',
    x: 482,
    y: 218,
    width: 28,
    height: 60,
    interactionRadius: HIDING_RADIUS,
    exitX: 516,
    exitY: 216,
  },
  {
    id: 'hide-electrical-racks',
    name: 'Painéis da Sala Elétrica',
    roomId: 'electrical-room',
    x: 1575,
    y: 210,
    width: 42,
    height: 72,
    interactionRadius: HIDING_RADIUS,
    exitX: 1536,
    exitY: 212,
  },
];
