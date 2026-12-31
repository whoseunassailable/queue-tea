import { TypeScriptWorker } from 'monaco-editor/language/typescript/ts.worker'

import { byAddress } from '../domain/by_address'

// The editor's own TypeScript, which starts itself when it is brought in. Its
// way of finding a file goes through all of them each time and writes their
// addresses anew: with 200 files read, listing a name's uses took half a
// minute. Only that is another here.
type Models = Parameters<ReturnType<typeof byAddress>>[0]
type Worker = { _ctx: { getMirrorModels: () => Models }; _getModel: (address: string) => unknown }

const find = byAddress()
const worker = TypeScriptWorker.prototype as unknown as Worker
worker._getModel = function (this: Worker, address) {
  return find(this._ctx.getMirrorModels(), address)
}
