import { useState, useEffect } from 'react';

interface MobileViewportState {
  isMobile: boolean;
  isKeyboardOpen: boolean;
  viewportHeight: number | null;
}

export function useMobileViewport(): MobileViewportState {
  const [state, setState] = useState<MobileViewportState>(() => {
    if (typeof window === 'undefined') {
      return { isMobile: false, isKeyboardOpen: false, viewportHeight: null };
    }
    const isMobile = window.innerWidth < 1024;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    return { isMobile, isKeyboardOpen: false, viewportHeight: vh };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let baselineHeight = window.visualViewport?.height ?? window.innerHeight;

    const update = () => {
      const width = window.innerWidth;
      const isMobile = width < 1024;
      const vvHeight = window.visualViewport?.height ?? window.innerHeight;

      if (!isMobile) {
        baselineHeight = vvHeight;
        setState({ isMobile: false, isKeyboardOpen: false, viewportHeight: vvHeight });
        return;
      }

      if (vvHeight > baselineHeight) {
        baselineHeight = vvHeight;
      }

      const activeTag = document.activeElement?.tagName;
      const isTextControlFocused =
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA' ||
        (document.activeElement as HTMLElement | null)?.isContentEditable === true;

      const heightRatio = baselineHeight > 0 ? vvHeight / baselineHeight : 1;
      const isKeyboardOpen = isTextControlFocused && heightRatio < 0.78;

      setState({
        isMobile,
        isKeyboardOpen,
        viewportHeight: vvHeight,
      });
    };

    const handleFocusChange = () => {
      // Allow browser virtual keyboard resize a brief moment to settle
      window.setTimeout(update, 80);
    };

    update();

    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    window.addEventListener('focusin', handleFocusChange);
    window.addEventListener('focusout', handleFocusChange);

    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
      window.removeEventListener('focusin', handleFocusChange);
      window.removeEventListener('focusout', handleFocusChange);
    };
  }, []);

  return state;
}
