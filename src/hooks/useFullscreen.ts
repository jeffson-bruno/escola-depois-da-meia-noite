import { useCallback, useEffect, useState } from 'react';

export function useFullscreen(
  preferredFullscreen: boolean,
  onFullscreenChange?: (isFullscreen: boolean) => void
) {
  const isSupported =
    typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  useEffect(() => {
    const handleChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      onFullscreenChange?.(active);
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
    };
  }, [onFullscreenChange]);

  const toggleFullscreen = useCallback(async () => {
    if (!isSupported) {
      setFullscreenError('Tela cheia não suportada neste navegador.');
      return;
    }
    setFullscreenError(null);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setFullscreenError(
        'Não foi possível alternar o modo tela cheia neste contexto de janela.'
      );
    }
  }, [isSupported]);

  const setFullscreenEnabled = useCallback(
    async (enable: boolean) => {
      if (!isSupported) {
        setFullscreenError('Tela cheia não suportada neste navegador.');
        return;
      }
      setFullscreenError(null);
      try {
        if (enable && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else if (!enable && document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        setFullscreenError(
          'Não foi possível aplicar tela cheia automaticamente; utilize o botão ou F11.'
        );
      }
    },
    [isSupported]
  );

  return {
    isSupported,
    isFullscreen: isFullscreen || (preferredFullscreen && isFullscreen),
    fullscreenError,
    toggleFullscreen,
    setFullscreenEnabled,
  };
}
