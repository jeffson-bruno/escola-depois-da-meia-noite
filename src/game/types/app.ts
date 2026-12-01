export type AppScreen =
  | 'main-menu'
  | 'character-selection'
  | 'introduction'
  | 'game'
  | 'victory'
  | 'game-over'
  | 'instructions'
  | 'settings'
  | 'credits';

export type CharacterId = 'lucas' | 'laura';

export type EnemyState =
  | 'PATROL'
  | 'INVESTIGATE'
  | 'CHASE'
  | 'SEARCH'
  | 'CAPTURE';

export type CollectibleId =
  | 'flashlight'
  | 'battery'
  | 'office_key'
  | 'gate_key'
  | 'fuse'
  | 'note';

export type ItemId = CollectibleId;

