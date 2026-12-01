import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScreenTransitionController,
  type StartTransitionOptions,
} from '../components/transitions/transitionController';
import type { TransitionPhase } from '../components/transitions/transitionTypes';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function useScreenTransition() {
  const reducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState<TransitionPhase>('IDLE');
  const [label, setLabel] = useState<string>('Adentrando a escola...');
  const controllerRef = useRef<ScreenTransitionController | null>(null);

  const getController = useCallback((): ScreenTransitionController => {
    if (!controllerRef.current) {
      controllerRef.current = new ScreenTransitionController();
    }
    return controllerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      controllerRef.current?.cancel();
    };
  }, []);

  const triggerTransition = useCallback(
    (
      options: Omit<StartTransitionOptions, 'onPhaseChange' | 'reducedMotion'> & {
        label?: string;
      }
    ): boolean => {
      if (options.label) {
        setLabel(options.label);
      }
      return getController().start({
        ...options,
        reducedMotion,
        onPhaseChange: setPhase,
      });
    },
    [getController, reducedMotion]
  );

  const markGameReady = useCallback(() => {
    controllerRef.current?.markGameReady();
  }, []);

  const cancelTransition = useCallback(() => {
    controllerRef.current?.cancel();
  }, []);

  return {
    phase,
    isTransitioning: phase !== 'IDLE',
    reducedMotion,
    label,
    triggerTransition,
    markGameReady,
    cancelTransition,
  };
}
