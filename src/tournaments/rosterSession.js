// Турнир использует существующие экраны редактора внутри своего стека навигации.
// Обычное открытие личного списка или армии явно заканчивает турнирный режим.
export const rosterSession = {target: null}
export const clearRosterSession = () => {rosterSession.target = null}
export const startRosterSession = (tournamentId, playerId, sourceIndex) => {rosterSession.target = {tournamentId, playerId, sourceIndex}}
