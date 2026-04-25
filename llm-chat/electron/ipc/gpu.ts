import { IpcMain } from 'electron'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export function registerGpuHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('gpu:status', async () => {
    try {
      const { stdout } = await execAsync('ollama ps', { timeout: 5000 })
      return parseOllamaPsOutput(stdout)
    } catch {
      return {
        name: 'RX 7900 XT',
        vram_used: 0,
        vram_total: 20,
        models: [],
        active: false,
      }
    }
  })
}

function parseOllamaPsOutput(output: string): {
  name: string
  vram_used: number
  vram_total: number
  models: string[]
  active: boolean
} {
  const lines = output.trim().split('\n').slice(1) // skip header
  const models: string[] = []
  let vramUsed = 0
  let vramTotal = 20
  let gpuName = 'RX 7900 XT'

  for (const line of lines) {
    if (!line.trim()) continue
    const parts = line.trim().split(/\s+/)
    if (parts.length >= 1) {
      models.push(parts[0])
    }
    // Parse VRAM columns — format: "NAME ID SIZE PROCESSOR UNTIL"
    // SIZE is like "4.5 GB", PROCESSOR has GPU info
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] === 'GB' && i > 0) {
        const val = parseFloat(parts[i - 1])
        if (!isNaN(val)) vramUsed += val
      }
      if (parts[i]?.includes('GPU') || parts[i]?.includes('RX') || parts[i]?.includes('AMD')) {
        gpuName = parts.slice(i, i + 4).join(' ').replace(/\d+%$/, '').trim()
      }
    }
  }

  return {
    name: gpuName,
    vram_used: vramUsed,
    vram_total: vramTotal,
    models,
    active: models.length > 0,
  }
}
