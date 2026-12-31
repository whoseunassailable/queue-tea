// Monaco gives its workers no types.
declare module 'monaco-editor/language/typescript/ts.worker' {
  export const TypeScriptWorker: { prototype: object }
}
