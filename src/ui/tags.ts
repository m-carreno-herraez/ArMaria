/** Selección de una sola opción: pulsar la elegida la quita. */
export function toggleSingle<T>(current: T | null, id: T): T | null {
  return current === id ? null : id
}

/** Selección múltiple con tope opcional: si ya está al máximo, una opción nueva no se añade. */
export function toggleMulti<T>(list: readonly T[], id: T, max = Infinity): T[] {
  if (list.includes(id)) return list.filter((x) => x !== id)
  return list.length >= max ? [...list] : [...list, id]
}
