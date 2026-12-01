import type { RoomDefinition } from '../types/map';

/**
 * Registro lógico dos ambientes reais identificados em public/assets/maps/school-map-01.png.
 * Todas as coordenadas utilizam origem no canto superior esquerdo (x, y).
 */
export const SCHOOL_ROOMS: readonly RoomDefinition[] = [
  {
    id: 'classroom-01',
    name: 'Sala de Aula 01',
    bounds: { x: 362, y: 408, width: 294, height: 190 },
    subBounds: [{ x: 618, y: 532, width: 38, height: 90 }],
    accessDoorIds: ['classroom-01-door'],
    accessible: true,
    notes:
      'Ponto de início do jogador em (595, 550). Conectada ao pátio pela porta e vestíbulo sudeste.',
  },
  {
    id: 'classroom-02',
    name: 'Sala de Aula 02',
    bounds: { x: 1022, y: 408, width: 314, height: 190 },
    subBounds: [{ x: 1022, y: 532, width: 36, height: 90 }],
    accessDoorIds: ['classroom-02-door'],
    accessible: true,
    notes: 'Conectada ao pátio pela porta e vestíbulo sudoeste.',
  },
  {
    id: 'computer-lab',
    name: 'Laboratório de Informática',
    bounds: { x: 80, y: 44, width: 362, height: 208 },
    accessDoorIds: ['lab-door'],
    accessible: true,
  },
  {
    id: 'library',
    name: 'Biblioteca',
    bounds: { x: 468, y: 44, width: 242, height: 208 },
    accessDoorIds: ['library-door'],
    accessible: true,
  },
  {
    id: 'bathrooms',
    name: 'Banheiros',
    bounds: { x: 726, y: 70, width: 348, height: 182 },
    accessDoorIds: [],
    accessible: false,
    notes:
      'Divergência visual documentada: no mapa oficial school-map-01.png, os banheiros masculino e feminino não possuem vãos de porta na parede do corredor.',
  },
  {
    id: 'office',
    name: 'Diretoria',
    bounds: { x: 1098, y: 42, width: 256, height: 210 },
    accessDoorIds: ['office-door'],
    accessible: false,
    notes: 'Inicia trancada (office-door); exige office_key na etapa futura.',
  },
  {
    id: 'electrical-room',
    name: 'Sala Elétrica',
    bounds: { x: 1376, y: 72, width: 226, height: 180 },
    accessDoorIds: ['electrical-door'],
    accessible: true,
  },
  {
    id: 'corridors',
    name: 'Corredores',
    bounds: { x: 114, y: 308, width: 1488, height: 94 },
    subBounds: [
      { x: 166, y: 402, width: 176, height: 202 },
      { x: 1356, y: 402, width: 118, height: 202 },
    ],
    accessDoorIds: [
      'lab-door',
      'library-door',
      'office-door',
      'electrical-door',
    ],
    accessible: true,
  },
  {
    id: 'courtyard',
    name: 'Pátio Central',
    bounds: { x: 676, y: 374, width: 326, height: 252 },
    subBounds: [{ x: 796, y: 626, width: 80, height: 132 }],
    accessDoorIds: [
      'classroom-01-door',
      'classroom-02-door',
      'front-entrance-door',
    ],
    accessible: true,
  },
  {
    id: 'main-gate-area',
    name: 'Área do Portão Principal',
    bounds: { x: 220, y: 776, width: 1220, height: 80 },
    accessDoorIds: ['front-entrance-door', 'main-gate'],
    accessible: true,
    notes: 'O portão principal (main-gate) permanece trancado durante a IMP-03.',
  },
];

export const SCHOOL_ROOMS_BY_ID = Object.fromEntries(
  SCHOOL_ROOMS.map((room) => [room.id, room])
) as Record<RoomDefinition['id'], RoomDefinition>;
