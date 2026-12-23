// API Service for genealogy app
const API_BASE_URL = 'https://www.perelhalhistoria.pt/api.php'

export const apiService = {
  // People endpoints
  async getAllPeople() {
    try {
      const response = await fetch(`${API_BASE_URL}/pessoas`)
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao buscar pessoas:', error)
      throw error
    }
  },

  async createPerson(personData) {
    try {
      const response = await fetch(`${API_BASE_URL}/pessoas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nome: personData.name,
          apelido: personData.surname || null,
          alcunha: personData.alcunha || null,
          genero: personData.gender || null,
          data_nascimento: personData.birthDate || null,
          local_nascimento: personData.birthPlace || null,
          data_batismo: personData.baptismDate || null,
          data_casamento: personData.marriageDate || null,
          local_casamento: personData.marriagePlace || null,
          conjuge_id: personData.spouseId || null,
          conjuge_id_2: personData.spouseId_2 || null,
          data_casamento_2: personData.marriageDate_2 || null,
          local_casamento_2: personData.marriagePlace_2 || null,
          conjuge_id_3: personData.spouseId_3 || null,
          data_casamento_3: personData.marriageDate_3 || null,
          local_casamento_3: personData.marriagePlace_3 || null,
          data_falecimento: personData.deathDate || null,
          local_falecimento: personData.deathPlace || null,
          causa_morte: personData.deathCause || null,
          pai_id: personData.fatherId || null,
          mae_id: personData.motherId || null,
          avo_paterno_id: personData.paternal_grandfatherId || null,
          ava_paterna_id: personData.paternal_grandmotherId || null,
          avo_materno_id: personData.maternal_grandfatherId || null,
          ava_materna_id: personData.maternal_grandmotherId || null,
          padrinho_id: personData.godFatherId || null,
          madrinha_id: personData.godMotherId || null,
          notas: personData.notes || null,
          biografia: personData.biography || null
        })
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      // Check if response is valid JSON
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao criar pessoa:', error)
      throw error
    }
  },

  async updatePerson(id, personData) {
    try {
      const response = await fetch(`${API_BASE_URL}/pessoas`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          nome: personData.name,
          apelido: personData.surname || null,
          alcunha: personData.alcunha || null,
          genero: personData.gender || null,
          data_nascimento: personData.birthDate || null,
          local_nascimento: personData.birthPlace || null,
          data_batismo: personData.baptismDate || null,
          data_casamento: personData.marriageDate || null,
          local_casamento: personData.marriagePlace || null,
          conjuge_id: personData.spouseId || null,
          conjuge_id_2: personData.spouseId_2 || null,
          data_casamento_2: personData.marriageDate_2 || null,
          local_casamento_2: personData.marriagePlace_2 || null,
          conjuge_id_3: personData.spouseId_3 || null,
          data_casamento_3: personData.marriageDate_3 || null,
          local_casamento_3: personData.marriagePlace_3 || null,
          data_falecimento: personData.deathDate || null,
          local_falecimento: personData.deathPlace || null,
          causa_morte: personData.deathCause || null,
          pai_id: personData.fatherId || null,
          mae_id: personData.motherId || null,
          avo_paterno_id: personData.paternal_grandfatherId || null,
          ava_paterna_id: personData.paternal_grandmotherId || null,
          avo_materno_id: personData.maternal_grandfatherId || null,
          ava_materna_id: personData.maternal_grandmotherId || null,
          padrinho_id: personData.godFatherId || null,
          madrinha_id: personData.godMotherId || null,
          notas: personData.notes || null,
          biografia: personData.biography || null
        })
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao atualizar pessoa:', error)
      throw error
    }
  },

  async deletePerson(id) {
    try {
      const response = await fetch(`${API_BASE_URL}/pessoas`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id })
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao eliminar pessoa:', error)
      throw error
    }
  },

  async searchPeople(query) {
    try {
      const response = await fetch(`${API_BASE_URL}/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query })
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao buscar pessoas:', error)
      throw error
    }
  },

  // Relationships endpoints
  async getAllRelationships() {
    try {
      const response = await fetch(`${API_BASE_URL}/relacionamentos`)
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao buscar relacionamentos:', error)
      throw error
    }
  },

  async createRelationship(relationshipData) {
    try {
      const response = await fetch(`${API_BASE_URL}/relacionamentos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pessoa1_id: relationshipData.person1Id,
          pessoa2_id: relationshipData.person2Id,
          tipo: relationshipData.type || 'spouse'
        })
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao criar relacionamento:', error)
      throw error
    }
  },

  // Search similar people (to detect duplicates)
  async searchSimilarPeople(name, birthDate = null) {
    try {
      const response = await fetch(`${API_BASE_URL}/search-similar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          nome: name,
          data_nascimento: birthDate || null
        })
      })
      
      if (!response.ok) {
        console.warn('Search similar endpoint returned status', response.status)
        return [] // Return empty array if endpoint not available
      }
      
      const contentType = response.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        console.warn('Invalid content type for search-similar:', contentType)
        return []
      }
      
      const responseText = await response.text()
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.warn('JSON parse error in searchSimilarPeople:', parseError)
        return []
      }
    } catch (error) {
      console.error('Erro ao buscar pessoas similares:', error)
      return []
    }
  },

  // Photo upload
  async uploadPhoto(personId, file) {
    try {
      const formData = new FormData()
      formData.append('pessoa_id', personId)
      formData.append('photo', file)

      const response = await fetch(`${API_BASE_URL}/upload-photo`, {
        method: 'POST',
        body: formData
        // Don't set Content-Type, browser will set it with boundary
      })
      
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      
      if (!response.ok) {
        console.error('API error response:', responseText)
        throw new Error(`HTTP ${response.status}: ${responseText}`)
      }
      
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText)
        throw new Error('Resposta inválida do servidor (não é JSON)')
      }
      
      try {
        return JSON.parse(responseText)
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText)
        throw new Error('Erro ao processar resposta do servidor')
      }
    } catch (error) {
      console.error('Erro ao fazer upload de foto:', error)
      throw error
    }
  },

  // Get photo URL for a person
  getPhotoUrl(personId) {
    return `${API_BASE_URL.replace('/api.php', '')}/pessoas/${personId}.jpg`
  },

  async syncPersonPhotos() {
    const response = await fetch(`${API_BASE_URL}/sync-photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    if (!response.ok) throw new Error('Erro ao sincronizar fotos')
    return response.json()
  },

  // Freguesia History endpoints
  async getFreguesiaHistory() {
    try {
      const response = await fetch(`${API_BASE_URL}/freguesia-history`)
      if (!response.ok) return []
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      if (!contentType || !contentType.includes('application/json')) return []
      return JSON.parse(responseText)
    } catch (error) {
      console.error('Erro ao buscar história:', error)
      return []
    }
  },

  async createFreguesiaHistory(data) {
    const response = await fetch(`${API_BASE_URL}/freguesia-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error('Erro ao criar história')
    return response.json()
  },

  async updateFreguesiaHistory(id, data) {
    const response = await fetch(`${API_BASE_URL}/freguesia-history`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar história')
    return response.json()
  },

  async deleteFreguesiaHistory(id) {
    const response = await fetch(`${API_BASE_URL}/freguesia-history`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar história')
    return response.json()
  },

  // Freguesia Stories endpoints
  async getFreguesiaStories() {
    try {
      const response = await fetch(`${API_BASE_URL}/freguesia-stories`)
      if (!response.ok) return []
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      if (!contentType || !contentType.includes('application/json')) return []
      return JSON.parse(responseText)
    } catch (error) {
      console.error('Erro ao buscar contos:', error)
      return []
    }
  },

  async createFreguesiaStory(data) {
    const response = await fetch(`${API_BASE_URL}/freguesia-stories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error('Erro ao criar conto')
    return response.json()
  },

  async updateFreguesiaStory(id, data) {
    const response = await fetch(`${API_BASE_URL}/freguesia-stories`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar conto')
    return response.json()
  },

  async deleteFreguesiaStory(id) {
    const response = await fetch(`${API_BASE_URL}/freguesia-stories`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar conto')
    return response.json()
  },

  // Notable People endpoints
  async getNotablePeople() {
    try {
      const response = await fetch(`${API_BASE_URL}/notable-people`)
      if (!response.ok) return []
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      if (!contentType || !contentType.includes('application/json')) return []
      return JSON.parse(responseText)
    } catch (error) {
      console.error('Erro ao buscar personalidades:', error)
      return []
    }
  },

  async createNotablePerson(data) {
    const response = await fetch(`${API_BASE_URL}/notable-people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    
    const responseText = await response.text()
    if (!response.ok) {
      console.error('API Error Response:', responseText)
      throw new Error(`Erro do servidor: ${responseText.substring(0, 100)}...`)
    }
    
    try {
      return JSON.parse(responseText)
    } catch (e) {
      console.error('JSON Parse Error:', e, responseText)
      throw new Error('Erro ao processar resposta do servidor.')
    }
  },

  async updateNotablePerson(id, data) {
    const response = await fetch(`${API_BASE_URL}/notable-people`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar personalidade')
    return response.json()
  },

  async deleteNotablePerson(id) {
    const response = await fetch(`${API_BASE_URL}/notable-people`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar personalidade')
    return response.json()
  },

  // Heritage (Património) endpoints
  async getHeritage() {
    try {
      const response = await fetch(`${API_BASE_URL}/patrimonio`)
      if (!response.ok) return []
      const contentType = response.headers.get('content-type')
      const responseText = await response.text()
      if (!contentType || !contentType.includes('application/json')) return []
      return JSON.parse(responseText)
    } catch (error) {
      console.error('Erro ao buscar património:', error)
      return []
    }
  },

  async createHeritage(data) {
    const response = await fetch(`${API_BASE_URL}/patrimonio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error('Erro ao criar património')
    return response.json()
  },

  async updateHeritage(id, data) {
    const response = await fetch(`${API_BASE_URL}/patrimonio`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar património')
    return response.json()
  },

  async deleteHeritage(id) {
    const response = await fetch(`${API_BASE_URL}/patrimonio`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar património')
    return response.json()
  },

  // ========================
  // Gallery (Galeria) endpoints
  // ========================
  async getGalleryPhotos() {
    try {
      const response = await fetch(`${API_BASE_URL}/galeria`)
      if (!response.ok) return []
      const text = await response.text()
      return text ? JSON.parse(text) : []
    } catch (error) {
      console.error('Erro ao buscar galeria:', error)
      return []
    }
  },

  async uploadGalleryPhoto(file, caption) {
    const formData = new FormData()
    formData.append('photo', file)
    formData.append('caption', caption || '')
    // Signal to the backend that this must go into the gallery_photos table even if caption is empty
    formData.append('is_gallery', 'true') 

    const response = await fetch(`${API_BASE_URL}/galeria_upload`, {
      method: 'POST',
      body: formData
    })
    
    if (!response.ok) {
      let errorMessage = 'Erro no upload da foto';
      try {
        const data = await response.json();
        if (data && data.error) errorMessage = data.error;
      } catch (e) {
        // Fallback if not JSON
      }
      throw new Error(errorMessage);
    }
    
    return response.json()
  },

  async deleteGalleryPhoto(id) {
    const response = await fetch(`${API_BASE_URL}/galeria`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar foto da galeria')
    return response.json()
  },

  async fixRelationships() {
    try {
      const response = await fetch(`${API_BASE_URL}/fix-relationships`);
      const contentType = response.headers.get('content-type');
      const responseText = await response.text();

      if (!response.ok) {
        console.error('API error response:', responseText);
        throw new Error(`HTTP ${response.status}: ${responseText}`);
      }

      if (!contentType || !contentType.includes('application/json')) {
        console.error('Invalid content type:', contentType, 'Response:', responseText);
        throw new Error('Resposta inválida do servidor (não é JSON)');
      }

      try {
        return JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON parse error:', parseError, 'Text:', responseText);
        throw new Error('Erro ao processar resposta do servidor');
      }
    } catch (error) {
      console.error('Erro ao corrigir relacionamentos:', error);
      throw error;
    }
  },

  // ========================
  // Generic Image Upload
  // ========================
  async uploadGenericImage(file) {
    const formData = new FormData()
    formData.append('photo', file)
    const response = await fetch(`${API_BASE_URL}/galeria_upload`, {
      method: 'POST',
      body: formData
    })
    if (!response.ok) throw new Error('Erro no upload da imagem')
    const data = await response.json()
    return data.filename
  },

  // ══════════════════════════════════════════════════════
  // MOTOR v2 — Famílias, Factos, Fontes, Revisões, IA
  // ══════════════════════════════════════════════════════

  async getFamilias(pessoaId = null) {
    const url = pessoaId
      ? `${API_BASE_URL}/familias?pessoa_id=${pessoaId}`
      : `${API_BASE_URL}/familias`
    const r = await fetch(url)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async criarFamilia(dados) {
    const r = await fetch(`${API_BASE_URL}/familias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    })
    if (!r.ok) throw new Error('Erro ao criar família')
    return r.json()
  },

  async atualizarFamilia(id, dados) {
    const r = await fetch(`${API_BASE_URL}/familias`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...dados, id })
    })
    if (!r.ok) throw new Error('Erro ao atualizar família')
    return r.json()
  },

  async getFactosByPerson(pessoaId) {
    const r = await fetch(`${API_BASE_URL}/factos?pessoa_id=${pessoaId}`)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async criarFacto(dados) {
    const r = await fetch(`${API_BASE_URL}/factos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    })
    if (!r.ok) throw new Error('Erro ao criar facto')
    return r.json()
  },

  async atualizarFacto(id, dados) {
    const r = await fetch(`${API_BASE_URL}/factos`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...dados, id })
    })
    if (!r.ok) throw new Error('Erro ao atualizar facto')
    return r.json()
  },

  async eliminarFacto(id) {
    const r = await fetch(`${API_BASE_URL}/factos`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!r.ok) throw new Error('Erro ao eliminar facto')
    return r.json()
  },

  async getFontes() {
    const r = await fetch(`${API_BASE_URL}/fontes`)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async criarFonte(dados) {
    const r = await fetch(`${API_BASE_URL}/fontes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    })
    if (!r.ok) throw new Error('Erro ao criar fonte')
    return r.json()
  },

  async getPersonHistory(pessoaId, limite = 50) {
    const r = await fetch(`${API_BASE_URL}/revisoes?pessoa_id=${pessoaId}&limite=${limite}`)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async getRecentRevisions(limite = 50) {
    const r = await fetch(`${API_BASE_URL}/revisoes?limite=${limite}`)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async revertRevision(revisaoId) {
    const r = await fetch(`${API_BASE_URL}/revisoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'reverter', revisao_id: revisaoId })
    })
    if (!r.ok) throw new Error('Erro ao reverter revisão')
    return r.json()
  },

  async getRevisionDiff(revisaoId) {
    const r = await fetch(`${API_BASE_URL}/revisoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'diff', revisao_id: revisaoId })
    })
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async getSugestoes(tipo = null, status = 'pendente', limite = 50) {
    let url = `${API_BASE_URL}/sugestoes?status=${status}&limite=${limite}`
    if (tipo) url += `&tipo=${tipo}`
    const r = await fetch(url)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async runDuplicateScan() {
    const r = await fetch(`${API_BASE_URL}/sugestoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'scan' })
    })
    if (!r.ok) throw new Error('Erro ao correr scan')
    return r.json()
  },

  async processarSugestao(sugestaoId, opcao) {
    const r = await fetch(`${API_BASE_URL}/sugestoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'processar', sugestao_id: sugestaoId, opcao })
    })
    if (!r.ok) throw new Error('Erro ao processar sugestão')
    return r.json()
  },

  async mergePessoas(manterId, eliminarId, camposPreferidos = []) {
    const r = await fetch(`${API_BASE_URL}/merge-pessoas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        manter_id: manterId,
        eliminar_id: eliminarId,
        campos_preferidos: camposPreferidos
      })
    })
    if (!r.ok) throw new Error('Erro ao fundir perfis')
    return r.json()
  },

  exportGedcom() {
    // Abre nova janela/aba para download direto
    window.open(`${API_BASE_URL}/gedcom`, '_blank')
  },

  // ══════════════════════════════════════════════════════
  // IMPORTAÇÃO EXCEL — Casamentos
  // ══════════════════════════════════════════════════════

  async importCasamentos(rows, filename) {
    const r = await fetch(`${API_BASE_URL}/import-casamentos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, filename })
    })
    if (!r.ok) {
      const text = await r.text()
      throw new Error(`Erro na importação: ${text}`)
    }
    return r.json()
  },

  async getImportPendentes(batchId = null, status = 'pendente') {
    let url = `${API_BASE_URL}/import-pendentes?status=${status}`
    if (batchId) url += `&batch_id=${batchId}`
    const r = await fetch(url)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async submitImportDecisao(pendenteId, decisoes) {
    const r = await fetch(`${API_BASE_URL}/import-decisao`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pendente_id: pendenteId, decisoes })
    })
    if (!r.ok) {
      const text = await r.text()
      throw new Error(`Erro ao submeter decisão: ${text}`)
    }
    return r.json()
  },

  async getImportBatches() {
    const r = await fetch(`${API_BASE_URL}/import-batches`)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async rollbackImportBatch(batchId) {
    const r = await fetch(`${API_BASE_URL}/import-rollback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch_id: batchId })
    })
    if (!r.ok) {
      const text = await r.text()
      throw new Error(`Erro no rollback: ${text}`)
    }
    return r.json()
  },

  async importCasamentosAuto(rows, filename) {
    const r = await fetch(`${API_BASE_URL}/import-casamentos-auto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, filename })
    })
    if (!r.ok) {
      const text = await r.text()
      throw new Error(`Erro na importação automática: ${text}`)
    }
    return r.json()
  },

  // ─── SUGESTÕES E MERGE (DUPLICADOS) ──────────────────────────────────────────

  async getSugestoes(tipo = 'duplicado', status = 'pendente', limite = 50) {
    try {
      const response = await fetch(`${API_BASE_URL}/sugestoes?tipo=${tipo}&status=${status}&limite=${limite}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Erro ao buscar sugestões:', error);
      throw error;
    }
  },

  async scanSugestoes(limpar = true) {
    try {
      const response = await fetch(`${API_BASE_URL}/sugestoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'scan', limpar })
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Erro ao correr scan de duplicados:', error);
      throw error;
    }
  },

  async importarBatismos(linhasArray) {
    try {
      const response = await fetch(`${API_BASE_URL}/import-batismos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: linhasArray })
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Erro API: ${text}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Erro a importar batismos:', error);
      throw error;
    }
  },

  async importarCasamentos(linhasArray) {
    try {
      const response = await fetch(`${API_BASE_URL}/import-casamentos-auto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          filename: 'casamentos-import.xlsx',
          rows: linhasArray,
          tipo: 'casamentos'
        })
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Erro API: ${text}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Erro a importar casamentos:', error);
      throw error;
    }
  },

  async reverterUltimaImportacao() {
    try {
      const response = await fetch(`${API_BASE_URL}/reverter-ultima-importacao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Erro API: ${text}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Erro a reverter importação:', error);
      throw error;
    }
  },

  async processarSugestao(sugestaoId, opcao) {
    try {
      const response = await fetch(`${API_BASE_URL}/sugestoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'processar', sugestao_id: sugestaoId, opcao })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Erro ao processar sugestão:', error);
      throw error;
    }
  },

  async mergePessoas(manterId, eliminarId, camposPreferidos = [], deepCascade = false) {
    try {
      const response = await fetch(`${API_BASE_URL}/merge-pessoas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          manter_id: manterId, 
          eliminar_id: eliminarId, 
          campos_preferidos: camposPreferidos,
          deep_cascade: deepCascade
        })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Erro ao fundir pessoas:', error);
      throw error;
    }
  },

  async wipeGenealogia(senha) {
    try {
      const response = await fetch(`${API_BASE_URL}/wipe-genealogia`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senha })
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }
      return await response.json();
    } catch (error) {
      console.error('Erro ao limpar base de dados:', error);
      throw error;
    }
  },

  async backupGenealogia() {
    const response = await fetch(`${API_BASE_URL}/backup-genealogia`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!response.ok) throw new Error(await response.text());
    return await response.json();
  },

  async listBackups() {
    const response = await fetch(`${API_BASE_URL}/list-backups`);
    if (!response.ok) throw new Error(await response.text());
    return await response.json();
  },

  async restoreGenealogia(filename) {
    const response = await fetch(`${API_BASE_URL}/restore-genealogia`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename })
    });
    if (!response.ok) throw new Error(await response.text());
    return await response.json();
  },

  // ══════════════════════════════════════════════════════
  // GOOGLE SHEETS SYNC
  // ══════════════════════════════════════════════════════

  async getSyncStatus() {
    const r = await fetch(`${API_BASE_URL}/sync-sheets`)
    if (!r.ok) return { fontes: [], totais: { pessoas: 0, relacoes: 0 } }
    return r.json().catch(() => ({ fontes: [], totais: { pessoas: 0, relacoes: 0 } }))
  },

  async triggerSync(fonte = 'todos', forcar = false) {
    const r = await fetch(`${API_BASE_URL}/sync-sheets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fonte, forcar })
    })
    if (!r.ok) {
      const text = await r.text()
      throw new Error(`Erro na sincronização: ${text}`)
    }
    return r.json()
  },

  async getSyncLogs(limite = 30, fonte = null) {
    let url = `${API_BASE_URL}/sync-sheets-logs?limite=${limite}`
    if (fonte) url += `&fonte=${fonte}`
    const r = await fetch(url)
    if (!r.ok) return []
    return r.json().catch(() => [])
  },

  async updateSheetUrl(fonte, url) {
    const r = await fetch(`${API_BASE_URL}/sync-sheets-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fonte, url })
    })
    if (!r.ok) throw new Error('Erro ao atualizar URL')
    return r.json()
  },

  // ========================
  // NEWS endpoints
  // ========================
  async getNewsCategories() {
    try {
      const response = await fetch(`${API_BASE_URL}/news-categories`)
      if (!response.ok) return []
      return response.json().catch(() => [])
    } catch (error) {
      console.error('Erro ao buscar categorias de notícias:', error)
      return []
    }
  },

  async createNewsCategory(data) {
    const response = await fetch(`${API_BASE_URL}/news-categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error('Erro ao criar categoria')
    return response.json()
  },

  async updateNewsCategory(id, data) {
    const response = await fetch(`${API_BASE_URL}/news-categories`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar categoria')
    return response.json()
  },

  async deleteNewsCategory(id) {
    const response = await fetch(`${API_BASE_URL}/news-categories`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar categoria')
    return response.json()
  },

  async getNewsItems(categoryId = null) {
    try {
      const url = categoryId 
        ? `${API_BASE_URL}/news-items?category_id=${categoryId}`
        : `${API_BASE_URL}/news-items`
      const response = await fetch(url)
      if (!response.ok) return []
      return response.json().catch(() => [])
    } catch (error) {
      console.error('Erro ao buscar notícias:', error)
      return []
    }
  },

  async createNewsItem(data) {
    const response = await fetch(`${API_BASE_URL}/news-items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error('Erro ao criar notícia')
    return response.json()
  },

  async updateNewsItem(id, data) {
    const response = await fetch(`${API_BASE_URL}/news-items`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id })
    })
    if (!response.ok) throw new Error('Erro ao atualizar notícia')
    return response.json()
  },

  async deleteNewsItem(id) {
    const response = await fetch(`${API_BASE_URL}/news-items`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    if (!response.ok) throw new Error('Erro ao eliminar notícia')
    return response.json()
  }
}

export default apiService

