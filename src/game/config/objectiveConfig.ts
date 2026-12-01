import type { ObjectiveDefinition } from '../types/survival';

export const OBJECTIVE_DEFINITIONS: readonly ObjectiveDefinition[] = [
  {
    id: 'OBJ-01',
    title: 'Encontrar a lanterna',
    description: 'Procure uma lanterna na Sala de Aula 01 para iluminar os corredores.',
    hint: 'Observe as mesas da Sala de Aula 01.',
    dependencies: [],
  },
  {
    id: 'OBJ-02',
    title: 'Encontrar a chave da diretoria',
    description: 'Explore a escola em busca da chave que abre a Diretoria.',
    hint: 'Talvez exista algo útil na biblioteca.',
    dependencies: [],
  },
  {
    id: 'OBJ-03',
    title: 'Desbloquear a diretoria',
    description: 'Use a chave encontrada para destrancar a porta da Diretoria.',
    hint: 'A Diretoria fica no corredor norte, ao leste dos banheiros.',
    dependencies: ['OBJ-02'],
  },
  {
    id: 'OBJ-04',
    title: 'Encontrar a chave do portão',
    description: 'Procure a chave do portão principal dentro da Diretoria.',
    hint: 'Verifique a mesa principal da Diretoria.',
    dependencies: ['OBJ-03'],
  },
  {
    id: 'OBJ-05',
    title: 'Encontrar o fusível',
    description: 'Encontre um fusível reserva para o sistema elétrico.',
    hint: 'Procure um fusível no laboratório de informática.',
    dependencies: [],
  },
  {
    id: 'OBJ-06',
    title: 'Restabelecer a energia',
    description: 'Instale o fusível no quadro da Sala Elétrica para alimentar o portão.',
    hint: 'O quadro elétrico fica na sala ao leste da Diretoria.',
    dependencies: ['OBJ-05'],
  },
  {
    id: 'OBJ-07',
    title: 'Desbloquear o portão',
    description: 'Com a chave do portão e a energia restabelecida, abra o Portão Principal.',
    hint: 'Siga para o sul pelo pátio central até o portão de saída.',
    dependencies: ['OBJ-04', 'OBJ-06'],
  },
  {
    id: 'OBJ-08',
    title: 'Escapar da escola',
    description: 'Atravesse o portão principal aberto e deixe o CETI Miguel Arcoverde.',
    hint: 'Saia pelo portão principal aberto!',
    dependencies: ['OBJ-07'],
  },
];
