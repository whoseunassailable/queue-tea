// A Realm's key: its folder's name, a dash and six hex digits. Never a path.
const KEY = /^[^./\\][^/\\]*-[0-9a-f]{6}$/

export const isProjectKey = (key: unknown): key is string => typeof key === 'string' && KEY.test(key)
