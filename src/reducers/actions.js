export const SET_LOADING = 'SET_LOADING'
export const SET_USER = 'SET_USER'
export const SET_PLAYERS = 'SET_PLAYERS'
export const SET_MATCHES = 'SET_MATCHES'
export const ADD_MATCH = 'ADD_MATCH'
export const UPDATE_MATCH = 'UPDATE_MATCH'
export const DELETE_MATCH = 'DELETE_MATCH'
export const SET_SELECTIONS = 'SET_SELECTIONS'
export const UPDATE_SELECTION = 'UPDATE_SELECTION'
export const SET_GAMES = 'SET_GAMES'
export const ADD_GAME_RESULT = 'ADD_GAME_RESULT'
export const UPDATE_GAME_RESULT = 'UPDATE_GAME_RESULT'
export const SET_STATISTICS = 'SET_STATISTICS'
export const SET_ERROR = 'SET_ERROR'
export const CLEAR_ERROR = 'CLEAR_ERROR'
export const SET_INITIALIZED = 'SET_INITIALIZED'

export const setLoading = (loading) => ({ type: SET_LOADING, payload: loading })
export const setUser = (user) => ({ type: SET_USER, payload: user })
export const setPlayers = (players, currentPlayerId) => ({
  type: SET_PLAYERS,
  payload: { players, currentPlayerId },
})
export const setMatches = (matches) => ({ type: SET_MATCHES, payload: matches })
export const setStatistics = (statistics) => ({ type: SET_STATISTICS, payload: statistics })
export const setError = (error) => ({ type: SET_ERROR, payload: error })
export const clearError = () => ({ type: CLEAR_ERROR })
export const setInitialized = (value) => ({ type: SET_INITIALIZED, payload: value })