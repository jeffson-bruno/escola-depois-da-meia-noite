# Especificação Geral do Jogo — A Escola Depois da Meia-Noite

## 1. Identificação do Projeto

- **Nome oficial:** A Escola Depois da Meia-Noite
- **Nome técnico:** `escola-meia-noite`
- **Versão atual:** `0.1.0`
- **Instituição:** CETI Miguel Arcoverde (Brasileira — PI)
- **Curso:** Técnico em Desenvolvimento de Sistemas — Turma 3º Ano B (2026)
- **Evento:** Feira das Profissões
- **Gênero:** Terror leve, suspense, exploração e sobrevivência (single-player, offline)
- **Perspectiva e Estilo:** 2D Top-down em Pixel Art
- **Aviso:** Enredo inteiramente fictício, desenvolvido para fins acadêmicos.

## 2. Enredo

À meia-noite, um estudante desperta na Sala de Aula 01 do CETI Miguel Arcoverde. A escola está vazia, as luzes estão apagadas, o celular está sem sinal e o portão principal está trancado. Munido apenas de uma lanterna encontrada no ambiente, o jogador deve explorar as dependências da escola, evitar a criatura sombria conhecida como **O Vigia**, coletar chaves e um fusível, restabelecer a energia elétrica e destrancar o portão principal. Não há combate: a única alternativa é explorar, fugir e utilizar esconderijos.

## 3. Personagens Jogáveis (IMP-02+)

- **Lucas (`lucas`):** estudante com moletom azul, calça escura e mochila.
- **Laura (`laura`):** estudante com jaqueta verde, calça escura e mochila.
- Ambos compartilham exatamente os mesmos atributos de velocidade, energia, bateria e regras de vitória/derrota (seleção estética no MVP).

## 4. Antagonista — O Vigia (IMP-05)

Entidade humanoide sombria de olhos luminosos (`vigia-spritesheet.png`, `80×80`, `scale = 0.70`, altura superior aos estudantes), controlada por Finite State Machine autoritativa (`PATROL`, `INVESTIGATE`, `CHASE`, `SEARCH`, `CAPTURE`), percepção em 10 Hz (visual `180 px` / `100°`, auditiva `45/180/100 px` com atenuação `0.55` por paredes e percepção geométrica do cone da lanterna) e navegação A* reutilizada (`NavigationGrid` + `findPath`, recálculo `360 ms`), respeitando paredes, móveis, portas trancadas e esconderijos.

## 5. Controles Implementados (IMP-04 / IMP-05)

| Tecla | Ação |
|---|---|
| `W` / `↑` | Mover para cima |
| `A` / `←` | Mover para esquerda |
| `S` / `↓` | Mover para baixo |
| `D` / `→` | Mover para direita |
| `Shift` | Correr |
| `Mouse` | Direcionar feixe da lanterna |
| `E` | Interagir, coletar itens e ler bilhetes |
| `F` | Ligar ou desligar lanterna |
| `R` | Utilizar pilha (`+45` de bateria) |
| `I` | Abrir ou fechar inventário e objetivos |
| `H` | Entrar ou sair de esconderijos |
| `Esc` | Pausar, retomar ou fechar janela modal |
| `F2 / F3 / F4 / F6 / F7` | Overlays de diagnóstico exclusivos de desenvolvimento (`DEV`) |

## 6. Regras de Negócio Vigentes

- **RN-001:** Início na Sala de Aula 01 sem lanterna, chaves ou fusível; o Vigia inicia no Corredor Norte-Leste (`1316, 340`) com `10 s` de proteção inicial ao jogador.
- **RN-002:** Lanterna deve ser coletada na Sala 01 antes de poder ser ligada (`F`).
- **RN-003:** Chave da Diretoria (`office_key`) localizada na Biblioteca.
- **RN-004:** Porta da Diretoria (`office-door`) só é destrancada com `office_key`, mantendo o desbloqueio permanente na partida.
- **RN-005:** Chave do Portão (`gate_key`) localizada na Diretoria.
- **RN-006:** Fusível (`fuse`) localizado no Laboratório de Informática (coletável em ordem flexível).
- **RN-007:** Energia elétrica (`POWER_RESTORED`) só é restabelecida ao interagir com o quadro elétrico da Sala Elétrica portando o fusível (consumo exato de 1 unidade), emitindo estímulo global ao Vigia.
- **RN-008:** Agressividade progressiva monotônica do Vigia: Nível 1 (`Patrulhamento inicial`), Nível 2 (`Alerta`, após `OBJ-03`, `OBJ-04` ou `OBJ-05`) e Nível 3 (`Perseguição final`, após `POWER_RESTORED` / `OBJ-06`).
- **RN-009:** Vitória exige `gate_key` + energia restabelecida + destrancamento/abertura de `main-gate` + travessia física da região de saída (`EXIT_ZONE_CONFIG`).
- **RN-010:** Derrota por captura (`CAPTURE` -> `GAME_OVER`): exige partida ativa, proteção inicial expirada, proximidade física válida (`<= 22 px`) sem parede/porta bloqueando ou inspeção concluída (`900 ms`) de esconderijo cuja entrada foi observada. Vitória e derrota compartilham trava única `terminalEmitted` no `GameSessionManager` (primeiro evento terminal confirmado vence deterministicamente).
- **RN-011:** Reinício zera inventário, objetivos, posições (jogador e Vigia), estado `PATROL`, nível 1 de agressividade, proteção inicial (`10 s`), bateria, energia, portas, itens, esconderijos, estímulos/caminhos e cronômetro, mantendo apenas configurações locais de acessibilidade/áudio.
- **RN-012:** Esconderijos funcionam apenas dentro do alcance válido (`40 px`), desligam a lanterna automaticamente e validam posição caminhável antes de liberar a saída. Entradas não observadas protegem o jogador; entradas observadas levam o Vigia a inspecionar o esconderijo antes da captura.
- **RN-013:** **Ranking removido na IMP-04 e mantido ausente na IMP-05:** Vitória e Game Over exibem apenas o resumo da tentativa atual, sem placares ou persistência de recordes.
- **RN-014:** Pausa (manual, inventário detalhado, leitura de bilhete ou transição) congela cronômetro, física, movimentação, stamina, consumo de bateria, percepção, pathfinding e timers comportamentais do Vigia (incluindo proteção inicial e tempo de busca).
- **RN-015:** Nenhum item obrigatório pode ficar inacessível ou perdido definitivamente; o Vigia não coleta itens, não consome chaves, não destranca portas trancadas e não fecha portas comuns abertas.

## 7. Parâmetros de Balanceamento Vigentes (`src/game/config/gameBalance.ts`)

- Caminhada: `120 px/s` · Corrida: `190 px/s`
- Stamina máxima: `100` (consumo `16/s` apenas em deslocamento real, recuperação `20/s` após atraso de `1000 ms`, mínimo `15` para retomar corrida após esgotamento)
- Bateria máxima: `100` (consumo `0.55/s`, pilha `+45`, alerta baixo `<= 20`, alerta crítico `<= 10`)
- Lanterna direcional: alcance `220 px`, cone `55°`, intensidade `0.95`, `72` raios com bloqueio por paredes e portas fechadas
- Vigia (`GAME_BALANCE.vigia`): patrulha `75 px/s` (`88` N2 / `98` N3), investigação `100 px/s` (`112` N2 / `122` N3), perseguição inicial `150 px/s`, perseguição final `175 px/s`, busca `5 s` (`6 s` N2 / `7,5 s` N3), FOV `100°`, alcance visual `180 px` (`+15` N2 / `+25` N3), percepção `10 Hz` (`100 ms`), recálculo A* `360 ms`, proteção inicial `10 s`, inspeção de esconderijo `900 ms`
- Ruídos discretos: caminhada `45 px` (`650 ms`), corrida `180 px` (`420 ms`), portas `100 px`, atenuação em paredes `0.55`, energia restaurada (estímulo global)
- Distância de interação: `42 px` (objetos/itens/portas) e `40 px` (esconderijos)

## 8. Infraestrutura de Mapa, Sobrevivência e Iluminação (IMP-04 / IMP-05)

- **Mapa único `1672 × 941 px`:** 10 ambientes (`mapLayout.ts`), 93 colliders estáticos (`collisionConfig.ts`), 8 portas/portão (`doorConfig.ts`), 9 spawns determinísticos (`itemSpawnConfig.ts`), quadro elétrico (`electrical-panel`), 4 esconderijos (`hidingSpotConfig.ts`), região física de saída (`EXIT_ZONE_CONFIG`), spawn e 10 waypoints validados para o Vigia (`vigiaConfig.ts`).
- **Iluminação contínua (`LightingSystem.ts`):** texturas de gradiente radial e cone contínuo sem bandas poligonais discretas, opacidade `0.90` (`OFF`) reduzindo suavemente em `1200 ms` para `0.50` (`RESTORED`), com mira em passo único (`resolveFlashlightAimState`) preservando atmosfera noturna e utilidade da lanterna.


