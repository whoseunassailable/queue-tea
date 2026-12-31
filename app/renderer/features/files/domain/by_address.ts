type Addressed = { uri: { toString: (isPlain?: boolean) => string } }

// Finds a file among many by its address. TypeScript asks this for every place
// an import might lead to, thousands of times over, so the addresses are
// written down once and only again when the files are others.
export const byAddress = <M extends Addressed>() => {
  let known: readonly M[] = []
  let found = new Map<string, M>()

  return (models: readonly M[], address: string): M | null => {
    if (models.length !== known.length || models.some((model, i) => model !== known[i])) {
      known = [...models]
      found = new Map(models.flatMap(model => [[model.uri.toString(true), model], [model.uri.toString(), model]]))
    }

    return found.get(address) ?? null
  }
}
