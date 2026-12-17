'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useExamStore } from '@/store/examStore';
import { toast } from 'sonner';

interface ProctoringOptions {
  strictFullscreen?: boolean;
  disableClipboard?: boolean;
}

export const useProctoring = ({ strictFullscreen = true, disableClipboard = true }: ProctoringOptions = {}) => {
  const { status, recordViolation, violations, maxViolations, setIsPaused } = useExamStore();
  // One user action (for example Alt+Tab while in fullscreen) can emit several
  // browser events: visibilitychange, blur, and fullscreenchange. Count that
  // action once, rather than terminating a student for duplicate browser events.
  const lastFocusViolationAt = useRef(0);

  const recordFocusViolation = useCallback((type: 'TAB_SWITCH' | 'BLUR' | 'FULLSCREEN_EXIT', message: string, toastMessage: string, isError = false) => {
    const now = Date.now();
    if (now - lastFocusViolationAt.current < 750) return;
    lastFocusViolationAt.current = now;
    recordViolation(type, message);
    setIsPaused(true);
    (isError ? toast.error : toast.warning)(toastMessage, { duration: 5000 });
  }, [recordViolation, setIsPaused]);

  const handleVisibilityChange = useCallback(() => {
    if (document.visibilityState === 'hidden') {
      recordFocusViolation('TAB_SWITCH', 'Candidate switched tabs or minimized the browser.', 'Warning: You left the exam window.');
    }
  }, [recordFocusViolation]);

  // A tab switch/minimize fires both `visibilitychange` (hidden) and `blur` for the
  // same action — recording both would double-count one violation as two. Only treat
  // blur as its own violation when the tab is still visible (e.g. focus moved to
  // another application window without switching tabs), since visibilitychange
  // already covers the hidden case.
  const handleBlur = useCallback(() => {
    if (document.visibilityState === 'hidden') return;
    recordFocusViolation('BLUR', 'Exam window lost focus.', 'Warning: Exam window lost focus.');
  }, [recordFocusViolation]);

  const handleFullscreenChange = useCallback(() => {
    if (!strictFullscreen) return;
    if (!document.fullscreenElement) {
      recordFocusViolation('FULLSCREEN_EXIT', 'Candidate exited fullscreen mode.', 'Warning: You exited fullscreen mode. Please return immediately.', true);
    }
  }, [strictFullscreen, recordFocusViolation]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!disableClipboard) return;
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

    // Block Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+P, Ctrl+S, Ctrl+U
    if (cmdOrCtrl && ['c', 'v', 'x', 'p', 's', 'u'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      recordViolation('SHORTCUT_USED', `Blocked attempt to use shortcut: ${isMac ? 'Cmd' : 'Ctrl'}+${e.key.toUpperCase()}`);
      setIsPaused(true);
      toast.error('Keyboard shortcuts are disabled during the exam.');
      return;
    }

    // Block F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C (DevTools)
    if (e.key === 'F12' || (cmdOrCtrl && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) {
      e.preventDefault();
      recordViolation('SHORTCUT_USED', 'Blocked attempt to open Developer Tools.');
      setIsPaused(true);
      toast.error('Developer tools are disabled.');
      return;
    }
  }, [disableClipboard, recordViolation, setIsPaused]);

  const handleBeforeUnload = useCallback((e: BeforeUnloadEvent) => {
    if (status === 'IN_PROGRESS') {
      e.preventDefault();
      e.returnValue = ''; // Standard for most browsers to show a warning dialog
    }
  }, [status]);

  const handleContextMenu = useCallback((e: MouseEvent) => {
    if (!disableClipboard) return;
    e.preventDefault();
  }, [disableClipboard]);

  const handleDragDrop = useCallback((e: Event) => {
    if (!disableClipboard) return;
    e.preventDefault();
  }, [disableClipboard]);

  const handleSelectStart = useCallback((e: Event) => {
    if (!disableClipboard) return;
    e.preventDefault();
  }, [disableClipboard]);

  const handlePopState = useCallback(() => {
    window.history.pushState(null, '', window.location.href);
  }, []);

  useEffect(() => {
    if (status !== 'IN_PROGRESS') return;

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragDrop);
    document.addEventListener('drop', handleDragDrop);
    document.addEventListener('selectstart', handleSelectStart);
    window.addEventListener('popstate', handlePopState);
    
    // Prevent back navigation natively by pushing state
    window.history.pushState(null, '', window.location.href);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragDrop);
      document.removeEventListener('drop', handleDragDrop);
      document.removeEventListener('selectstart', handleSelectStart);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [status, handleVisibilityChange, handleBlur, handleFullscreenChange, handleKeyDown, handleBeforeUnload, handleContextMenu, handleDragDrop, handleSelectStart, handlePopState]);

  // Request fullscreen utility
  const requestFullscreen = async () => {
    try {
      if (strictFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error('Error attempting to enable fullscreen:', err);
      toast.error('Failed to enter fullscreen mode. Please allow permissions.');
    }
  };

  return {
    violationsCount: violations.length,
    maxViolations,
    requestFullscreen,
    hasExceededViolations: violations.length >= maxViolations,
    isTerminated: status === 'TERMINATED'
  };
};
