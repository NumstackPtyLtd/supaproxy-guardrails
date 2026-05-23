export class PluginNotFoundError extends Error {
  constructor(id: string) {
    super(`Guardrail plugin not found: ${id}`)
    this.name = 'PluginNotFoundError'
  }
}
