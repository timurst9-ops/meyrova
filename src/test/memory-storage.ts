/**
 * In-memory Storage shared by several store instances: each instance plays a
 * browser tab of the same profile. `writes` counts setItem calls.
 */
export class MemoryStorage implements Storage {
  private map = new Map<string, string>()
  writes = 0

  get length() {
    return this.map.size
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null
  }
  getItem(key: string) {
    return this.map.has(key) ? this.map.get(key)! : null
  }
  setItem(key: string, value: string) {
    this.writes++
    this.map.set(key, String(value))
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  clear() {
    this.map.clear()
  }
  keys() {
    return [...this.map.keys()]
  }
}
