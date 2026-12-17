import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { User, LoginCredentials } from '@/types/auth';
import { authService } from '@/services/api/auth.service';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  // localStorage rehydration is async — until this flips true, `user` may be
  // null even for an actually-logged-in session. Route guards must wait for
  // it, or a fresh page load briefly looks unauthenticated and redirects.
  hasHydrated: boolean;

  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      hasHydrated: false,

      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true, error: null });
        try {
          const { user, token } = await authService.login(credentials);
          // Shared lab machines may have been used by another student. Discard
          // all in-memory and legacy persisted exam data before accepting this
          // new identity; attempts are restored only from the backend.
          const { useExamStore, clearExamBrowserState } = await import('@/store/examStore');
          clearExamBrowserState();
          if (typeof window !== 'undefined') window.localStorage.removeItem('auth-storage');
          useExamStore.getState().clearSession();
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error: unknown) {
          set({
            error: error instanceof Error ? error.message : 'Login failed',
            isLoading: false,
          });
          throw error;
        }
      },

      logout: async () => {
        set({ isLoading: true });
        try {
          await authService.logout();
        } finally {
          const { useExamStore, clearExamBrowserState } = await import('@/store/examStore');
          clearExamBrowserState();
          if (typeof window !== 'undefined') window.localStorage.removeItem('auth-storage');
          useExamStore.getState().clearSession();
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      clearError: () => set({ error: null }),
      setHasHydrated: (value: boolean) => set({ hasHydrated: value }),
    }),
    {
      name: 'auth-storage',
      // Lab computers must not retain a signed-in student after the browser is
      // closed. sessionStorage survives a normal page reload during an exam
      // but is cleared when that browser session ends.
      storage: createJSONStorage(() => sessionStorage),
      // Only persist token and user info
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
