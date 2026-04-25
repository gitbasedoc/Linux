import { useEffect, useCallback } from 'react'
import { Sidebar } from './components/layout/Sidebar'
import { ChatPanel } from './components/layout/ChatPanel'
import { SettingsPanel } from './components/layout/SettingsPanel'
import { TitleBar } from './components/layout/TitleBar'
import { useChatStore } from './stores/chatStore'
import { useModelStore } from './stores/modelStore'
import { useSettingsStore } from './stores/settingsStore'
import { v4 as uuidv4 } from 'uuid'

export default function App() {
  const { setConversations, addConversation, setActiveConversation, setMessages, activeConversationId } = useChatStore()
  const { setModels, setActiveModel } = useModelStore()
  const { setSettings, setSetting } = useSettingsStore()

  const loadInitialData = useCallback(async () => {
    try {
      const [conversations, models, settings] = await Promise.all([
        window.electronAPI.db.getConversations(),
        window.electronAPI.ollama.listModels(),
        window.electronAPI.db.getSettings(),
      ])

      setConversations(conversations)
      setModels(models)
      setSettings(settings)

      if (settings.active_model) {
        setActiveModel(settings.active_model)
      } else if (models.length > 0) {
        setActiveModel(models[0].name)
      }

      if (conversations.length > 0) {
        setActiveConversation(conversations[0].id)
        const msgs = await window.electronAPI.db.getMessages(conversations[0].id)
        setMessages(msgs)
      }
    } catch (err) {
      console.error('Failed to load initial data:', err)
    }
  }, [setConversations, setModels, setSettings, setActiveModel, setActiveConversation, setMessages])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'n') {
        e.preventDefault()
        await createNewConversation()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const createNewConversation = async () => {
    try {
      const { activeModel } = useModelStore.getState()
      const { default_system_prompt } = useSettingsStore.getState()
      const conv = await window.electronAPI.db.createConversation({
        id: uuidv4(),
        title: 'Nouvelle conversation',
        model: activeModel || '',
        system_prompt: default_system_prompt || null,
      })
      addConversation(conv)
      setActiveConversation(conv.id)
      setMessages([])
      setSetting('active_model', activeModel)
    } catch (err) {
      console.error('Failed to create conversation:', err)
    }
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-background overflow-hidden select-none">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar onNewConversation={createNewConversation} />
        <ChatPanel />
        <SettingsPanel />
      </div>
    </div>
  )
}
