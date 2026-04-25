import { useEffect, useRef, useState, useCallback } from 'react'
import { MessageList } from '../chat/MessageList'
import { InputBar } from '../chat/InputBar'
import { useChatStore } from '../../stores/chatStore'
import { useModelStore } from '../../stores/modelStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { v4 as uuidv4 } from 'uuid'

export function ChatPanel() {
  const {
    messages,
    activeConversationId,
    conversations,
    isStreaming,
    addMessage,
    appendToken,
    setStreaming,
    updateMessage,
    updateConversation,
  } = useChatStore()
  const { activeModel } = useModelStore()
  const { temperature, top_p, num_ctx } = useSettingsStore()
  const streamingMsgIdRef = useRef<string | null>(null)
  const fullContentRef = useRef<string>('')
  const [systemPrompt, setSystemPrompt] = useState('')

  useEffect(() => {
    if (activeConversationId) {
      const conv = conversations.find((c) => c.id === activeConversationId)
      setSystemPrompt(conv?.system_prompt || '')
    }
  }, [activeConversationId, conversations])

  useEffect(() => {
    const removeToken = window.electronAPI.ollama.onToken((token) => {
      fullContentRef.current += token
      appendToken(token)
    })

    const removeEnd = window.electronAPI.ollama.onStreamEnd(async ({ tokens_used }) => {
      const msgId = streamingMsgIdRef.current
      const content = fullContentRef.current

      setStreaming(false, null)
      streamingMsgIdRef.current = null
      fullContentRef.current = ''

      if (msgId && content) {
        updateMessage(msgId, content, tokens_used)
        await window.electronAPI.db.updateMessage(msgId, content, tokens_used)

        // Generate embedding in background
        if (activeConversationId) {
          window.electronAPI.rag.generateEmbedding(msgId, content, activeConversationId).catch(console.error)
        }

        // Auto-generate title from first exchange
        if (activeConversationId) {
          const allMessages = useChatStore.getState().messages
          if (allMessages.length === 2) {
            generateTitle(allMessages[0].content)
          }
        }
      }
    })

    const removeError = window.electronAPI.ollama.onStreamError((error) => {
      console.error('Stream error:', error)
      setStreaming(false, null)
      streamingMsgIdRef.current = null
      fullContentRef.current = ''
    })

    return () => {
      removeToken()
      removeEnd()
      removeError()
    }
  }, [activeConversationId, appendToken, setStreaming, updateMessage])

  const generateTitle = async (firstMessage: string) => {
    if (!activeConversationId || !activeModel) return
    try {
      const res = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: activeModel,
          messages: [
            {
              role: 'user',
              content: `Génère un titre court (5 mots max) pour cette conversation qui commence par : "${firstMessage.slice(0, 100)}". Réponds uniquement avec le titre, sans guillemets.`,
            },
          ],
          stream: false,
          options: { temperature: 0.3, num_ctx: 512 },
        }),
      })
      if (res.ok) {
        const data = await res.json()
        const title = data.message?.content?.trim() || 'Conversation'
        updateConversation(activeConversationId, { title })
        await window.electronAPI.db.updateConversation(activeConversationId, { title })
      }
    } catch {
      // Title generation is non-critical
    }
  }

  const handleSend = useCallback(async (content: string) => {
    if (!content.trim() || isStreaming) return

    let convId = activeConversationId

    // Create conversation if none active
    if (!convId) {
      const conv = await window.electronAPI.db.createConversation({
        id: uuidv4(),
        title: 'Nouvelle conversation',
        model: activeModel || '',
        system_prompt: systemPrompt || null,
      })
      useChatStore.getState().addConversation(conv)
      useChatStore.getState().setActiveConversation(conv.id)
      convId = conv.id
    }

    // Save user message
    const userMsg = await window.electronAPI.db.saveMessage({
      id: uuidv4(),
      conversation_id: convId,
      role: 'user',
      content,
    })
    addMessage(userMsg)

    // Generate RAG context
    let contextMessages: { role: string; content: string }[] = []
    try {
      const similar = await window.electronAPI.rag.findSimilar(content, convId)
      if (similar.length > 0) {
        const contextText = similar.map((s) => s.content).join('\n\n---\n\n')
        contextMessages = [
          {
            role: 'system',
            content: `Contexte de conversations précédentes :\n\n${contextText}`,
          },
        ]
      }
    } catch {
      // RAG is non-critical
    }

    // Build messages array for Ollama
    const history = useChatStore.getState().messages
    const ollamaMessages: { role: string; content: string }[] = []

    if (systemPrompt) {
      ollamaMessages.push({ role: 'system', content: systemPrompt })
    }
    if (contextMessages.length > 0) {
      ollamaMessages.push(...contextMessages)
    }

    // Add conversation history (last 20 messages)
    const recentHistory = history.slice(-20)
    for (const msg of recentHistory) {
      if (msg.role !== 'system') {
        ollamaMessages.push({ role: msg.role, content: msg.content })
      }
    }

    // Create placeholder assistant message
    const assistantMsgId = uuidv4()
    const assistantMsg = {
      id: assistantMsgId,
      conversation_id: convId,
      role: 'assistant' as const,
      content: '',
      created_at: Date.now(),
      streaming: true,
    }
    addMessage(assistantMsg)
    streamingMsgIdRef.current = assistantMsgId
    fullContentRef.current = ''
    setStreaming(true, assistantMsgId)

    // Save placeholder to DB
    await window.electronAPI.db.saveMessage({
      id: assistantMsgId,
      conversation_id: convId,
      role: 'assistant',
      content: '',
    })

    // Start streaming
    try {
      await window.electronAPI.ollama.chat({
        model: activeModel || '',
        messages: ollamaMessages,
        stream: true,
        options: { temperature, top_p, num_ctx },
      })
    } catch (err) {
      console.error('Chat error:', err)
      setStreaming(false, null)
    }
  }, [activeConversationId, activeModel, isStreaming, systemPrompt, temperature, top_p, num_ctx, addMessage, setStreaming])

  const handleStop = useCallback(() => {
    window.electronAPI.ollama.stopStream()
  }, [])

  const activeConv = conversations.find((c) => c.id === activeConversationId)

  return (
    <div className="flex flex-col flex-1 overflow-hidden bg-background">
      {/* System prompt indicator */}
      {systemPrompt && (
        <div className="px-4 py-2 border-b border-border bg-surface shrink-0">
          <div className="text-xs text-text-dim flex items-center gap-2">
            <span className="text-accent font-medium">Système :</span>
            <span className="truncate text-text-muted">{systemPrompt.slice(0, 100)}</span>
          </div>
        </div>
      )}

      {/* Messages */}
      <MessageList messages={messages} isStreaming={isStreaming} />

      {/* Input */}
      <InputBar
        onSend={handleSend}
        onStop={handleStop}
        isStreaming={isStreaming}
        disabled={!activeModel}
        placeholder={!activeModel ? 'Sélectionnez un modèle pour commencer…' : 'Message… (Ctrl+Enter pour envoyer)'}
      />
    </div>
  )
}
