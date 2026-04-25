const { parentPort } = require('worker_threads')

let pipeline = null
let pipelineReady = false
let initError = null

async function initPipeline() {
  try {
    const { pipeline: createPipeline, env } = await import('@xenova/transformers')
    env.allowLocalModels = true
    env.useBrowserCache = false
    pipeline = await createPipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
      quantized: true,
    })
    pipelineReady = true
    parentPort.postMessage({ type: 'ready' })
  } catch (err) {
    initError = err
    parentPort.postMessage({ type: 'ready', error: err.message })
  }
}

initPipeline()

parentPort.on('message', async ({ id, text }) => {
  if (!pipelineReady) {
    await new Promise((resolve) => {
      const check = setInterval(() => {
        if (pipelineReady || initError) {
          clearInterval(check)
          resolve(null)
        }
      }, 100)
    })
  }

  if (initError || !pipeline) {
    parentPort.postMessage({ id, error: 'Pipeline not available: ' + (initError?.message || 'unknown') })
    return
  }

  try {
    const output = await pipeline(text, { pooling: 'mean', normalize: true })
    const vector = Array.from(output.data)
    parentPort.postMessage({ id, vector })
  } catch (err) {
    parentPort.postMessage({ id, error: err.message })
  }
})
