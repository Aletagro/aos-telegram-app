// Локальный ввод текущего шага восстанавливается отдельно от подтверждённых переходов.
const key = id => `tournaments.prototype.progress.${id}`
export const readProgress = id => {
    try { return JSON.parse(localStorage.getItem(key(id))) } catch { return null }
}
export const writeProgress = draft => localStorage.setItem(key(draft.id), JSON.stringify(draft))
export const clearProgress = id => localStorage.removeItem(key(id))
