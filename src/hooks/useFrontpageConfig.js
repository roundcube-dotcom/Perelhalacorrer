import { useState, useEffect } from 'react'

const STORAGE_KEY = 'perelhal_frontpage_config'
const API_BASE_URL = 'https://www.perelhalhistoria.pt/api.php'

const DEFAULT_CONFIG = {
  heroImage: 'https://images.unsplash.com/photo-1504052434569-70ad5836ab65?w=1400&q=80',
  heroTitle: 'Perelhal',
  heroSubtitle: 'História e Genealogia',
  heroDescription: 'Site criado e gerido por José Fernando Vale. Todas as informações são da sua autoria e fruto de pesquisa.',
  sectionCards: [
    { id: 'genealogy', title: 'Árvore Genealógica', image: 'https://images.unsplash.com/photo-1606761568499-6d2451b23c66?w=600&q=80' },
    { id: 'history', title: 'História da Freguesia', image: 'https://images.unsplash.com/photo-1461360370896-922624d12a74?w=600&q=80' },
    { id: 'stories', title: 'Contos e Tradições', image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=600&q=80' },
    { id: 'notable', title: 'Personalidades', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80' },
    { id: 'heritage', title: 'Património', image: 'https://images.unsplash.com/photo-1548013146-72479768bada?w=600&q=80' },
  ],
  highlightPersonality: {
    name: '',
    description: '',
    image: ''
  },
  highlightBirthday: {
    name: '',
    description: '',
    image: ''
  },
  highlightHeritage: {
    title: '',
    description: '',
    image: ''
  }
}

export function useFrontpageConfig() {
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)

  // Try loading from API on mount
  useEffect(() => {
    const loadFromApi = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/frontpage-config`)
        if (response.ok) {
          const contentType = response.headers.get('content-type')
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json()
            if (data && Object.keys(data).length > 0) {
              setConfig({ ...DEFAULT_CONFIG, ...data })
            }
          }
        }
      } catch (e) {
        console.warn('Frontpage config API not available, using defaults')
      } finally {
        setLoading(false)
      }
    }
    loadFromApi()
  }, [])

  const updateConfig = async (newConfig) => {
    const merged = { ...config, ...newConfig }
    setConfig(merged)

    // Save to API
    try {
      await fetch(`${API_BASE_URL}/frontpage-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(merged)
      })
    } catch (e) {
      console.warn('Could not save frontpage config to API:', e)
      alert('Erro ao guardar configurações. Verifique a ligação ao servidor.')
    }
  }

  return { config, updateConfig, loading }
}
