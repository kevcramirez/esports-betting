import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useCallback,
} from 'react'
import { initialState } from '../reducers/initialState'
import { appReducer } from '../reducers/appReducer'
import * as actions from '../reducers/actions'
import { getSession, onAuthStateChange, fetchPlayers, ensureMyPlayer } from '../services/authService'
import { fetchMatches, subscribeToMatches } from '../services/matchService'
import { computeStatistics } from '../services/statisticsService'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState)
  const debounceRef = useRef(null)
  const userId = state.user?.id ?? null

  const refresh = useCallback(async () => {
    try {
      const matches = await fetchMatches()
      dispatch(actions.setMatches(matches))
    } catch (e) {
      dispatch(actions.setError(e.message || 'Failed to load matches'))
    }
  }, [])

  // Recompute derived statistics whenever matches or players change.
  useEffect(() => {
    if (state.players.length > 0) {
      dispatch(actions.setStatistics(computeStatistics(state.matches, state.players)))
    }
  }, [state.matches, state.players])

  // Bootstrap auth session + subscribe to auth changes.
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const session = await getSession()
        if (!active) return
        dispatch(actions.setUser(session?.user ?? null))
      } catch (e) {
        if (active) dispatch(actions.setError(e.message || 'Auth check failed'))
      } finally {
        if (active) dispatch(actions.setInitialized(true))
      }
    })()

    const unsubscribe = onAuthStateChange((session) => {
      dispatch(actions.setUser(session?.user ?? null))
      if (!session) {
        dispatch(actions.setMatches([]))
        dispatch(actions.setPlayers([], null))
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  // When authenticated: load players + matches, subscribe to realtime changes.
  useEffect(() => {
    if (!userId) return
    let active = true

    ;(async () => {
      try {
        dispatch(actions.setLoading(true))
        // Self-heal: make sure this auth user has a players row before loading.
        await ensureMyPlayer()
        const players = await fetchPlayers()
        if (!active) return
        const current = players.find((p) => p.auth_user_id === userId)
        dispatch(actions.setPlayers(players, current?.id ?? null))
        await refresh()
      } catch (e) {
        if (active) dispatch(actions.setError(e.message || 'Failed to initialize'))
      } finally {
        if (active) dispatch(actions.setLoading(false))
      }
    })()

    // Any change on any mutation table triggers a debounced authoritative refetch.
    const unsubscribe = subscribeToMatches(() => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        refresh()
      }, 250)
    })

    return () => {
      active = false
      if (debounceRef.current) clearTimeout(debounceRef.current)
      unsubscribe()
    }
  }, [userId, refresh])

  const value = { ...state, dispatch, refresh }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within an AppProvider')
  return ctx
}