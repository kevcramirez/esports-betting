import {
  SET_LOADING,
  SET_USER,
  SET_PLAYERS,
  SET_MATCHES,
  ADD_MATCH,
  UPDATE_MATCH,
  DELETE_MATCH,
  UPDATE_SELECTION,
  ADD_GAME_RESULT,
  UPDATE_GAME_RESULT,
  SET_STATISTICS,
  SET_ERROR,
  CLEAR_ERROR,
  SET_INITIALIZED,
} from './actions'

function replaceMatch(matches, next) {
  return matches.map((m) => (m.id === next.id ? { ...m, ...next } : m))
}

export function appReducer(state, action) {
  switch (action.type) {
    case SET_LOADING:
      return { ...state, loading: action.payload }

    case SET_USER:
      return { ...state, user: action.payload }

    case SET_PLAYERS:
      return {
        ...state,
        players: action.payload.players,
        currentPlayerId: action.payload.currentPlayerId,
      }

    case SET_MATCHES:
      return { ...state, matches: action.payload }

    case ADD_MATCH:
      return { ...state, matches: [action.payload, ...state.matches] }

    case UPDATE_MATCH:
      return { ...state, matches: replaceMatch(state.matches, action.payload) }

    case DELETE_MATCH:
      return { ...state, matches: state.matches.filter((m) => m.id !== action.payload) }

    case UPDATE_SELECTION:
      return {
        ...state,
        matches: state.matches.map((m) =>
          m.id === action.payload.matchId
            ? {
                ...m,
                match_selections: [
                  ...(m.match_selections || []).filter((s) => s.player_id !== action.payload.playerId),
                  action.payload.selection,
                ],
              }
            : m
        ),
      }

    case ADD_GAME_RESULT:
    case UPDATE_GAME_RESULT: {
      const { matchId, game } = action.payload
      return {
        ...state,
        matches: state.matches.map((m) => {
          if (m.id !== matchId) return m
          const games = m.games || []
          const exists = games.some((g) => g.id === game.id)
          return {
            ...m,
            games: exists ? games.map((g) => (g.id === game.id ? { ...g, ...game } : g)) : [...games, game],
          }
        }),
      }
    }

    case SET_STATISTICS:
      return { ...state, statistics: action.payload }

    case SET_ERROR:
      return { ...state, error: action.payload, loading: false }

    case CLEAR_ERROR:
      return { ...state, error: null }

    case SET_INITIALIZED:
      return { ...state, initialized: action.payload }

    default:
      return state
  }
}