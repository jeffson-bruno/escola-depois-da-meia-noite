import { ASSET_MANIFEST } from './assetManifest';
import type { ItemId } from '../types/app';
import type { ItemCatalogEntry, NoteEntry } from '../types/survival';

export const ITEM_CATALOG: Record<ItemId, ItemCatalogEntry> = {
  flashlight: {
    id: 'flashlight',
    name: 'Lanterna',
    description:
      'Lanterna tática escolar. Pressione [F] para ligar ou desligar e use o mouse para apontar o feixe.',
    category: 'tool',
    stackable: false,
    iconPath: ASSET_MANIFEST.itemFlashlight.path ?? '/assets/items/flashlight.png',
    textureKey: ASSET_MANIFEST.itemFlashlight.key,
    isEssential: true,
  },
  battery: {
    id: 'battery',
    name: 'Pilhas',
    description:
      'Par de pilhas alcalinas. Pressione [R] para recarregar a bateria da lanterna (+45%).',
    category: 'consumable',
    stackable: true,
    iconPath: ASSET_MANIFEST.itemBattery.path ?? '/assets/items/battery.png',
    textureKey: ASSET_MANIFEST.itemBattery.key,
    isEssential: false,
  },
  office_key: {
    id: 'office_key',
    name: 'Chave da Diretoria',
    description: 'Chave metálica etiquetada para destrancar a porta da Diretoria.',
    category: 'key',
    stackable: false,
    iconPath: ASSET_MANIFEST.itemOfficeKey.path ?? '/assets/items/office-key.png',
    textureKey: ASSET_MANIFEST.itemOfficeKey.key,
    isEssential: true,
  },
  gate_key: {
    id: 'gate_key',
    name: 'Chave do Portão',
    description:
      'Chave pesada do Portão Principal. O mecanismo também exige energia elétrica restabelecida.',
    category: 'key',
    stackable: false,
    iconPath: ASSET_MANIFEST.itemGateKey.path ?? '/assets/items/gate-key.png',
    textureKey: ASSET_MANIFEST.itemGateKey.key,
    isEssential: true,
  },
  fuse: {
    id: 'fuse',
    name: 'Fusível',
    description:
      'Fusível industrial de alta capacidade para reparar o quadro da Sala Elétrica.',
    category: 'progression',
    stackable: false,
    iconPath: ASSET_MANIFEST.itemFuse.path ?? '/assets/items/fuse.png',
    textureKey: ASSET_MANIFEST.itemFuse.key,
    isEssential: true,
  },
  note: {
    id: 'note',
    name: 'Bilhete',
    description: 'Anotação apressada deixada nos ambientes da escola.',
    category: 'lore',
    stackable: true,
    iconPath: ASSET_MANIFEST.itemNote.path ?? '/assets/items/note.png',
    textureKey: ASSET_MANIFEST.itemNote.key,
    isEssential: false,
  },
};

export const NOTE_CATALOG: Record<string, NoteEntry> = {
  'note-initial': {
    id: 'note-initial',
    title: 'Bilhete rabiscado na carteira',
    roomId: 'classroom-01',
    lines: [
      'Se você ainda estiver aqui, encontre uma lanterna. A energia caiu novamente.',
      'Ouvi passos nos corredores depois da meia-noite, mas não havia ninguém quando olhei pela fresta.',
      'A chave da diretoria deve estar na biblioteca. Procure com cuidado.',
    ],
  },
  'note-office': {
    id: 'note-office',
    title: 'Memorando da Diretoria',
    roomId: 'office',
    lines: [
      'O mecanismo automático do portão principal não funciona sem eletricidade.',
      'Há um fusível reserva guardado no laboratório de informática.',
      'Instale o fusível no quadro da sala elétrica antes de tentar abrir a saída.',
    ],
  },
};
