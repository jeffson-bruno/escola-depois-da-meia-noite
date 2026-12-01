import { ScreenShell } from '../../components/ScreenShell';
import { AssetImage } from '../../components/AssetImage';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { PROJECT_INFO } from '../../game/config/projectInfo';

interface CreditsScreenProps {
  onBack: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const TECHNOLOGIES = [
  'React 19',
  'TypeScript',
  'Vite',
  'Phaser 3 (Arcade Physics & WebGL/Canvas)',
  'Tailwind CSS',
  'Web Audio API',
  'Vitest',
];

export function CreditsScreen({
  onBack,
  isFullscreen,
  onToggleFullscreen,
}: CreditsScreenProps) {
  return (
    <ScreenShell
      title="Créditos Institucionais"
      subtitle="Identificação do projeto acadêmico"
      onBack={onBack}
      isFullscreen={isFullscreen}
      onToggleFullscreen={onToggleFullscreen}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-8 flex flex-col items-center text-center gap-5">
          <div className="w-full max-w-xs rounded-lg bg-white/95 p-4 shadow-lg">
            <AssetImage
              src={ASSET_MANIFEST.uiSchoolLogo.path}
              alt="Brasão oficial do CETI Miguel Arcoverde — Brasileira, PI"
              className="w-full h-auto object-contain"
            />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-bold text-slate-50">
              {PROJECT_INFO.title}
            </h2>
            <p className="text-sm font-medium text-red-300">
              Projeto desenvolvido para a {PROJECT_INFO.event}.
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-3 text-sm border-y border-slate-800/80 py-5 w-full max-w-lg text-left">
            <div>
              <dt className="text-xs text-slate-400">Instituição</dt>
              <dd className="font-semibold text-slate-100">{PROJECT_INFO.institution}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Localização</dt>
              <dd className="font-semibold text-slate-100">{PROJECT_INFO.location}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Curso</dt>
              <dd className="font-semibold text-slate-100">{PROJECT_INFO.course}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Turma / Ano</dt>
              <dd className="font-semibold text-slate-100 font-mono-tabular">
                {PROJECT_INFO.classGroup} · {PROJECT_INFO.year}
              </dd>
            </div>
          </dl>

          <div className="w-full max-w-lg text-left space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">Tecnologias utilizadas</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {TECHNOLOGIES.join(' · ')}
            </p>
          </div>

          <div className="w-full max-w-lg rounded-md border border-slate-800 bg-[#070b13] p-4 text-left space-y-1.5">
            <p className="text-xs font-semibold text-slate-200">Aviso de obra fictícia</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {PROJECT_INFO.disclaimer}
            </p>
          </div>
        </section>
      </div>
    </ScreenShell>
  );
}
