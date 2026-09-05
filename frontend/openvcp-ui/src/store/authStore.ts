import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../services/api'

interface User {
  id: string
  username: string
  email: string
  displayName: string
  roles: string[]
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  checkAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (username: string, password: string) => {
        const response = await api.post('/auth/login', { username, password })
        const { token, user } = response.data
        api.defaults.headers.common.Authorization = `Bearer ${token}`
        set({ user, token, isAuthenticated: true })
      },

      logout: () => {
        delete api.defaults.headers.common.Authorization
        set({ user: null, token: null, isAuthenticated: false })
      },

      checkAuth: () => {
        const { token, isAuthenticated } = get()
        if (token && !isAuthenticated) {
          api.defaults.headers.common.Authorization = `Bearer ${token}`
          set({ isAuthenticated: true })
        }
      },
    }),
    {
      name: 'openvcp-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
)