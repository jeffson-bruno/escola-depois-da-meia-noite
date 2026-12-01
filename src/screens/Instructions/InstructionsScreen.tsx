import { ScreenShell } from '../../components/ScreenShell';
import { AssetImage } from '../../components/AssetImage';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { GAME_BALANCE } from '../../game/config/gameBalance';

interface InstructionsScreenProps {
  onBack: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const CONTROLS: Array<{ keys: string; action: string }> = [
  { keys: 'W / Seta para cima', action: 'Mover para cima' },
  { keys: 'A / Seta para esquerda', action: 'Mover para a esquerda' },
  { keys: 'S / Seta para baixo', action: 'Mover para baixo' },
  { keys: 'D / Seta para direita', action: 'Mover para a direita' },
  { keys: 'Shift', action: 'Correr (consome stamina)' },
  { keys: 'Mouse', action: 'Direcionar o facho da lanterna' },
  { keys: 'E', action: 'Interagir com portas/quadro e coletar itens' },
  { keys: 'F', action: 'Ligar ou desligar a lanterna' },
  { keys: 'R', action: 'Utilizar pilha para recarregar bateria' },
  { keys: 'I', action: 'Abrir ou fechar inventário detalhado' },
  { keys: 'H', action: 'Entrar ou sair de esconderijos próximos' },
  { keys: 'Esc', action: 'Pausar ou fechar interface modal' },
];

export function InstructionsScreen({
  onBack,
  isFullscreen,
  onToggleFullscreen,
}: InstructionsScreenProps) {
  return (
    <ScreenShell
      title="Como Jogar"
      subtitle="Manual de sobrevivência para escapar do CETI Miguel Arcoverde"
      onBack={onBack}
      isFullscreen={isFullscreen}
      onToggleFullscreen={onToggleFullscreen}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-50">
              Objetivo Principal
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Você desperta à meia-noite dentro da Sala de Aula 01, sem sinal no celular e com as
              luzes apagadas. Para escapar pelo portão principal, explore a escola em silêncio:
              encontre a lanterna, colete a chave da diretoria na biblioteca, recupere a chave do
              portão na diretoria, obtenha o fusível no laboratório de informática e restabeleça a
              energia no quadro elétrico.
            </p>
          </section>

          <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-50">Controles</h2>
            <div className="divide-y divide-slate-800/80 text-sm">
              {CONTROLS.map((ctrl) => (
                <div
                  key={ctrl.keys}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <span className="font-mono-tabular text-xs font-semibold text-red-300 bg-slate-900/90 border border-slate-800 rounded px-2.5 py-1">
                    {ctrl.keys}
                  </span>
                  <span className="text-slate-300 text-right">{ctrl.action}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-50">
              Lanterna e Recursos
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 rounded-md border border-slate-800/80 bg-[#070b13] p-3">
                <AssetImage
                  src={ASSET_MANIFEST.itemFlashlight.path}
                  alt="Lanterna"
                  pixelated
                  className="h-10 w-10 shrink-0"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-100">Lanterna</p>
                  <p className="text-slate-400">Essencial para iluminar corredores</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-800/80 bg-[#070b13] p-3">
                <AssetImage
                  src={ASSET_MANIFEST.itemBattery.path}
                  alt="Pilhas"
                  pixelated
                  className="h-10 w-10 shrink-0"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-100">Pilhas</p>
                  <p className="text-slate-400 font-mono-tabular">
                    +{GAME_BALANCE.flashlight.batteryPackRestore}% carga
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-800/80 bg-[#070b13] p-3">
                <AssetImage
                  src={ASSET_MANIFEST.itemOfficeKey.path}
                  alt="Chave da Diretoria"
                  pixelated
                  className="h-10 w-10 shrink-0"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-100">Chave Prateada</p>
                  <p className="text-slate-400">Abre a Diretoria</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-800/80 bg-[#070b13] p-3">
                <AssetImage
                  src={ASSET_MANIFEST.itemFuse.path}
                  alt="Fusível"
                  pixelated
                  className="h-10 w-10 shrink-0"
                />
                <div className="text-xs">
                  <p className="font-semibold text-slate-100">Fusível</p>
                  <p className="text-slate-400">Religa a energia</p>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              A lanterna consome bateria continuamente enquanto ligada ({GAME_BALANCE.flashlight.batteryDrainPerSec}/s).
              Desligue-a com F quando estiver seguro ou escondido para economizar carga.
            </p>
          </section>

          <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-50">
              O Vigia, Corrida e Esconderijos
            </h2>
            <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed list-disc list-inside">
              <li>
                Não há combate: você não pode enfrentar ou derrotar O Vigia.
              </li>
              <li>
                Correr com Shift aumenta sua velocidade, mas consome energia e gera ruído que pode
                atrair atenção.
              </li>
              <li>
                Use armários e pontos de esconderijo com a tecla H. Se O Vigia vir você entrando, o
                esconderijo não garantirá proteção.
              </li>
              <li>
                Após religar a energia elétrica, O Vigia entra em perseguição mais intensa até o
                portão principal.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </ScreenShell>
  );
}
