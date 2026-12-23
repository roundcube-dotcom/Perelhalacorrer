import React, { useState, useEffect, useRef, useCallback } from 'react'
import * as XLSX from 'xlsx'
import { apiService } from '../services/apiService'
import '../styles/ExcelImport.css'
import {
  ChartBarIcon,
  FolderIcon,
  ArrowDownTrayIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ClipboardDocumentListIcon,
  ArrowPathIcon,
  ArrowUturnLeftIcon,
  CheckIcon,
  XMarkIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  UserIcon,
} from './Icons'
import { RingIcon } from './Icons'

// ═══ Role labels in Portuguese ═══
const ROLE_LABELS = {
  noivo: '🤵 Noivo',
  noiva: '👰 Noiva',
  pai_noivo: '👨 Pai do Noivo',
  mae_noivo: '👩 Mãe do Noivo',
  pai_noiva: '👨 Pai da Noiva',
  mae_noiva: '👩 Mãe da Noiva'
}

const ROLE_COLORS = {
  noivo: '#2563eb',
  noiva: '#db2777',
  pai_noivo: '#0369a1',
  mae_noivo: '#9333ea',
  pai_noiva: '#0369a1',
  mae_noiva: '#9333ea'
}

// ═══ Score badge component ═══
function ScoreBadge({ score }) {
  const pct = Math.round(score * 100)
  let cls = 'score-low'
  if (pct >= 80) cls = 'score-high'
  else if (pct >= 50) cls = 'score-med'
  return <span className={`import-score-badge ${cls}`}>{pct}%</span>
}

// ═══ Person review card for ONE person within a row ═══
function PersonReviewItem({ pessoa, onDecide }) {
  const [expanded, setExpanded] = useState(false)

  if (pessoa.decisao === 'vazio' || !pessoa.nome_excel) {
    return null // Skip empty roles
  }

  const hasMatches = pessoa.matches && pessoa.matches.length > 0
  const isDecided = pessoa.decisao !== null
  const roleColor = ROLE_COLORS[pessoa.role] || '#64748b'

  return (
    <div className={`person-review-item ${isDecided ? 'decided' : ''}`}>
      <div className="person-review-header" onClick={() => setExpanded(!expanded)}>
        <span className="person-role-tag" style={{ background: roleColor + '18', color: roleColor, borderColor: roleColor + '40' }}>
          {ROLE_LABELS[pessoa.role] || pessoa.role}
        </span>
        <div className="person-excel-info">
          <strong>{pessoa.nome_excel}</strong>
          {pessoa.local && <span className="person-local-tag">{pessoa.local}</span>}
        </div>
        <div className="person-review-status">
          {isDecided ? (
            pessoa.decisao === 'novo' ? (
              <span className="decision-badge decision-new"><PlusIcon className="icon-inline" /> Criar Novo</span>
            ) : (
              <span className="decision-badge decision-linked"><CheckIcon className="icon-inline" /> Ligado #{pessoa.decisao}</span>
            )
          ) : (
            hasMatches ? (
              <span className="decision-badge decision-pending"><ExclamationTriangleIcon className="icon-inline" /> {pessoa.matches.length} match{pessoa.matches.length > 1 ? 'es' : ''}</span>
            ) : (
              <span className="decision-badge decision-none">Sem matches</span>
            )
          )}
        </div>
        <button className="person-expand-btn">{expanded ? '▲' : '▼'}</button>
      </div>

      {expanded && (
        <div className="person-review-body">
          {/* Excel data */}
          <div className="excel-person-card">
            <div className="excel-card-label">📋 Dados do Excel</div>
            <div className="excel-card-fields">
              <div><strong>Nome:</strong> {pessoa.nome || '-'}</div>
              <div><strong>Apelido:</strong> {pessoa.apelido || '-'}</div>
              <div><strong>Local:</strong> {pessoa.local || '-'}</div>
              <div><strong>Género:</strong> {pessoa.genero === 'M' ? 'Masculino' : 'Feminino'}</div>
            </div>
          </div>

          {/* Actions */}
          <div className="person-actions-group">
            <button
              className={`person-action-btn btn-create-new ${pessoa.decisao === 'novo' ? 'selected' : ''}`}
              onClick={() => onDecide(pessoa.role, 'novo')}
            >
              <PlusIcon className="icon-inline" /> Criar Nova Pessoa
            </button>
          </div>

          {/* Matches from DB */}
          {hasMatches && (
            <div className="matches-list">
              <div className="matches-title"><MagnifyingGlassIcon className="icon-inline" /> Possíveis Matches na BD</div>
              {pessoa.matches.map((match) => (
                <div
                  key={match.id}
                  className={`match-card ${String(pessoa.decisao) === String(match.id) ? 'selected' : ''}`}
                  onClick={() => onDecide(pessoa.role, match.id)}
                >
                  <div className="match-card-left">
                    <div className="match-avatar" style={{ background: match.genero === 'F' ? '#fce7f3' : '#dbeafe', color: match.genero === 'F' ? '#be185d' : '#1d4ed8' }}>
                      <UserIcon className="icon-inline" />
                    </div>
                    <div className="match-info">
                      <strong>{match.nome} {match.apelido}</strong>
                      <span className="match-details">
                        ID #{match.id}
                        {match.local_nascimento && ` · ${match.local_nascimento}`}
                        {match.data_nascimento && ` · ${match.data_nascimento}`}
                      </span>
                    </div>
                  </div>
                  <div className="match-card-right">
                    <ScoreBadge score={match.score} />
                    {String(pessoa.decisao) === String(match.id) && <CheckCircleIcon className="icon-inline match-selected-icon" />}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!hasMatches && (
            <div className="no-matches-info">
              <CheckCircleIcon className="icon-inline" /> Sem correspondências na base de dados. Recomendado: <strong>Criar Nova Pessoa</strong>.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ═══ MAIN COMPONENT ═══
function ExcelImport({ onImportComplete, onReloadData }) {
  // Phase: 'upload' | 'review' | 'history'
  const [phase, setPhase] = useState('upload')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // Upload phase
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState([])
  const [allParsedRows, setAllParsedRows] = useState([])
  const fileInputRef = useRef(null)

  // Review phase
  const [pendentes, setPendentes] = useState([])
  const [activeBatchId, setActiveBatchId] = useState(null)
  const [expandedRow, setExpandedRow] = useState(null)
  const [decisions, setDecisions] = useState({}) // { pendenteId: { role: decisao } }
  const [submitting, setSubmitting] = useState(null)
  const [rowErrors, setRowErrors] = useState({}) // { pendenteId: 'error message' }

  // History phase
  const [batches, setBatches] = useState([])
  const [rollbackConfirm, setRollbackConfirm] = useState(null)

  // ─── Load pending items on mount ───
  useEffect(() => {
    loadPendentesAndBatches()
  }, [])

  const loadPendentesAndBatches = async () => {
    try {
      const [pend, batch] = await Promise.all([
        apiService.getImportPendentes(),
        apiService.getImportBatches()
      ])
      setPendentes(Array.isArray(pend) ? pend : [])
      setBatches(Array.isArray(batch) ? batch : [])

      // If there are pendentes, auto-switch to review phase
      if (Array.isArray(pend) && pend.length > 0) {
        setPhase('review')
        if (pend[0]?.batch_id) setActiveBatchId(pend[0].batch_id)
      }
    } catch (e) {
      console.error('Erro ao carregar pendentes:', e)
    }
  }

  // ─── File handling ───
  const parseExcelFile = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = e.target.result
          const workbook = XLSX.read(data, { type: 'binary', cellDates: true })
          const sheetName = workbook.SheetNames[0]
          const worksheet = workbook.Sheets[sheetName]

          // Get the full range to ensure ALL columns are read
          const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
          console.log('Sheet range:', worksheet['!ref'], 'Columns:', range.e.c + 1, 'Rows:', range.e.r + 1)

          // Handle merged cells: unmerge them by copying the value to all cells in the merge range
          if (worksheet['!merges']) {
            for (const merge of worksheet['!merges']) {
              const cell = worksheet[XLSX.utils.encode_cell({ r: merge.s.r, c: merge.s.c })]
              if (cell) {
                for (let r = merge.s.r; r <= merge.e.r; r++) {
                  for (let c = merge.s.c; c <= merge.e.c; c++) {
                    if (r !== merge.s.r || c !== merge.s.c) {
                      worksheet[XLSX.utils.encode_cell({ r, c })] = { ...cell }
                    }
                  }
                }
              }
            }
          }

          // Read headers from the first row manually
          const headers = []
          for (let c = range.s.c; c <= range.e.c; c++) {
            const cellAddr = XLSX.utils.encode_cell({ r: range.s.r, c })
            const cell = worksheet[cellAddr]
            const headerName = cell ? String(cell.v || '').trim() : `Coluna_${c + 1}`
            // Handle duplicate header names by appending index
            let uniqueName = headerName
            let suffix = 1
            while (headers.includes(uniqueName)) {
              uniqueName = `${headerName}_${suffix}`
              suffix++
            }
            headers.push(uniqueName)
          }
          console.log('Headers encontrados:', headers)

          // Parse all rows using defval to keep empty cells
          const jsonData = XLSX.utils.sheet_to_json(worksheet, {
            defval: '',     // Keep empty cells instead of dropping them
            raw: false,     // Get formatted values
            blankrows: false // Skip blank rows
          })

          console.log('Linhas lidas:', jsonData.length)
          if (jsonData.length > 0) {
            console.log('Colunas da 1ª linha:', Object.keys(jsonData[0]))
            console.log('1ª linha:', jsonData[0])
          }

          resolve(jsonData)
        } catch (error) {
          reject(error)
        }
      }
      reader.onerror = () => reject(new Error('Erro ao ler ficheiro'))
      reader.readAsBinaryString(file)
    })
  }

  const handleFileSelect = async (e) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setLoading(true)
    setMessage('')

    try {
      const data = await parseExcelFile(selectedFile)
      setFile(selectedFile)
      setPreview(data.slice(0, 10))
      setAllParsedRows(data)
      setMessage(`success:${selectedFile.name} carregado — ${data.length} registos encontrados`)
    } catch (error) {
      setMessage(`error:Erro ao carregar: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const handleStartImport = async () => {
    if (!allParsedRows.length) return

    setLoading(true)
    setMessage('A processar e a cruzar com a base de dados...')

    try {
      const result = await apiService.importCasamentos(allParsedRows, file?.name || 'import.xlsx')

      if (result.success) {
        setActiveBatchId(result.batch_id)
        setMessage(`success:${result.message}`)

        // Reload pendentes
        const pend = await apiService.getImportPendentes(result.batch_id)
        setPendentes(Array.isArray(pend) ? pend : [])
        setPhase('review')

        // Clear file
        setFile(null)
        setPreview([])
        setAllParsedRows([])
      } else {
        setMessage(`error:${result.error || 'Erro desconhecido'}`)
      }
    } catch (error) {
      setMessage(`error:${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  // ─── Auto Import (no confirmation) ───
  const [importResult, setImportResult] = useState(null)

  const handleAutoImport = async () => {
    if (!allParsedRows.length) return

    setLoading(true)
    setMessage('A importar automaticamente... Isto pode demorar.')
    setImportResult(null)

    try {
      const result = await apiService.importCasamentosAuto(allParsedRows, file?.name || 'import.xlsx')

      if (result.success) {
        const s = result.stats || {}
        setMessage(`success:${result.message}`)
        setImportResult(result)

        // Log column mapping to console for debugging
        console.log('Column mapping:', result.column_mapping)
        console.log('Unmapped columns:', result.unmapped_columns)
        console.log('Excel columns:', result.excel_columns)

        // Clear file
        setFile(null)
        setPreview([])
        setAllParsedRows([])

        // Reload batches and data
        loadPendentesAndBatches()
        if (onReloadData) onReloadData()
      } else {
        setMessage(`error:${result.error || 'Erro desconhecido'}`)
      }
    } catch (error) {
      setMessage(`error:${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  // ─── Debug column mapping ───
  const handleDebugColumns = async () => {
    if (!allParsedRows.length) return
    
    try {
      const resp = await fetch('https://www.perelhalhistoria.pt/debug_columns.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: allParsedRows.slice(0, 3) })
      })
      const data = await resp.json()
      console.log('=== DEBUG MAPEAMENTO ===', data)
      
      // Show in a new window for easier reading
      const win = window.open('', '_blank', 'width=900,height=700')
      win.document.write(`<html><head><title>Debug Mapeamento</title><style>
        body { font-family: monospace; padding: 20px; background: #1e1e1e; color: #d4d4d4; }
        pre { white-space: pre-wrap; }
        .ok { color: #4ec9b0; } .err { color: #f44747; } .warn { color: #ce9178; }
        h2 { color: #569cd6; }
      </style></head><body>
        <h2>Colunas do Excel (${data.total_colunas_excel})</h2>
        <pre>${data.colunas_excel?.map((c, i) => `  [${i}] "${c}"`).join('\n')}</pre>
        
        <h2>Análise por Coluna</h2>
        <pre>${data.analise_por_coluna?.map(a => {
          const flags = Object.entries(a.flags).filter(([,v]) => v).map(([k]) => k).join(', ')
          const cls = a.mapped_to?.includes('❌') ? 'err' : 'ok'
          return `  [${a.col_index}] "${a.col_name}"
    Normalizado: "${a.normalized}"
    Flags: ${flags || '(nenhuma)'}
    <span class="${cls}">→ ${a.mapped_to}</span>`
        }).join('\n\n')}</pre>
        
        ${Object.keys(data.fallback_posicional_usado || {}).length > 0 ? `
        <h2 class="warn">Fallback Posicional Usado</h2>
        <pre class="warn">${Object.entries(data.fallback_posicional_usado).map(([k,v]) => `  ${k}: ${v}`).join('\n')}</pre>` : ''}
        
        <h2>Dados Extraídos (Linha 1)</h2>
        <pre>${Object.entries(data.dados_extraidos_linha_1 || {}).map(([k,v]) => {
          const cls = v === '(sem mapeamento)' ? 'err' : v ? 'ok' : 'warn'
          return `  <span class="${cls}">${k}: "${v}"</span>`
        }).join('\n')}</pre>
        
        <h2>Dados Raw (Linha 1)</h2>
        <pre>${JSON.stringify(data.dados_raw_linha_1, null, 2)}</pre>
      </body></html>`)
    } catch (err) {
      alert('Erro debug: ' + err.message)
    }
  }

  // ─── Review decisions ───
  const handleDecide = (pendenteId, role, decisao) => {
    setDecisions(prev => ({
      ...prev,
      [pendenteId]: {
        ...(prev[pendenteId] || {}),
        [role]: decisao
      }
    }))
  }

  const handleSubmitRow = async (pendenteId) => {
    const rowDecisions = decisions[pendenteId] || {}
    const pendente = pendentes.find(p => p.id == pendenteId)
    if (!pendente) return

    // Build the decisions array — must include all non-empty roles
    const pessoas = pendente.pessoas_json || []

    // Verify all non-empty roles have decisions
    const nonEmptyRoles = pessoas.filter(p => p.nome_excel && p.decisao !== 'vazio')
    const undecided = nonEmptyRoles.filter(p => !rowDecisions[p.role] && p.decisao === null)
    if (undecided.length > 0) {
      const names = undecided.map(p => ROLE_LABELS[p.role] || p.role).join(', ')
      setRowErrors(prev => ({ ...prev, [pendenteId]: `Abra e decida para: ${names}` }))
      return
    }

    // Clear any row error
    setRowErrors(prev => { const n = { ...prev }; delete n[pendenteId]; return n })

    const decisoesArr = nonEmptyRoles
      .map(p => ({
        role: p.role,
        decisao: rowDecisions[p.role] ?? p.decisao ?? 'novo'
      }))

    setSubmitting(pendenteId)
    try {
      const result = await apiService.submitImportDecisao(pendenteId, decisoesArr)
      if (result.success) {
        setMessage(`success:${result.message} (${result.remaining} pendentes restantes)`)

        // Remove from pendentes list
        setPendentes(prev => prev.filter(p => p.id != pendenteId))
        setExpandedRow(null)

        // Reload data if complete
        if (result.remaining === 0) {
          setMessage('success:Importação completa! Todos os registos foram processados.')
          if (onReloadData) onReloadData()
          loadPendentesAndBatches()
        }
      }
    } catch (error) {
      setMessage(`error:${error.message}`)
    } finally {
      setSubmitting(null)
    }
  }

  const handleIgnoreRow = async (pendenteId) => {
    // Mark all as 'ignorar'
    const pendente = pendentes.find(p => p.id == pendenteId)
    if (!pendente) return

    const pessoas = pendente.pessoas_json || []
    const decisoesArr = pessoas
      .filter(p => p.nome_excel && p.decisao !== 'vazio')
      .map(p => ({ role: p.role, decisao: 'ignorar' }))

    setSubmitting(pendenteId)
    try {
      // Just remove from local state — we'd need an API call to mark as ignored
      // For now, submit with 'ignorar' decisions
      setPendentes(prev => prev.filter(p => p.id != pendenteId))
      setExpandedRow(null)
    } finally {
      setSubmitting(null)
    }
  }

  // ─── Rollback ───
  const handleRollback = async (batchId) => {
    setLoading(true)
    try {
      const result = await apiService.rollbackImportBatch(batchId)
      if (result.success) {
        setMessage(`success:${result.message}`)
        setRollbackConfirm(null)
        loadPendentesAndBatches()
        if (onReloadData) onReloadData()
      }
    } catch (error) {
      setMessage(`error:${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  // ─── Render helpers ───
  const renderMessage = () => {
    if (!message) return null
    const isSuccess = message.startsWith('success:')
    const isError = message.startsWith('error:')
    const text = message.replace(/^(success:|error:)/, '')
    const msgClass = isSuccess ? 'success' : isError ? 'error' : 'info'
    return (
      <div className={`import-message ${msgClass}`}>
        {isSuccess && <CheckCircleIcon className="icon-inline" />}
        {isError && <ExclamationTriangleIcon className="icon-inline" />}
        {' '}{text}
        <button className="import-msg-close" onClick={() => setMessage('')}>×</button>
      </div>
    )
  }

  const pendentesCount = pendentes.length
  const batchesWithPendentes = batches.filter(b => parseInt(b.pendentes_count) > 0)

  return (
    <div className="excel-import">
      {/* ═══ TABS ═══ */}
      <div className="import-tabs">
        <button className={`import-tab ${phase === 'upload' ? 'active' : ''}`} onClick={() => setPhase('upload')}>
          <ArrowDownTrayIcon className="icon-inline" /> Upload
        </button>
        <button className={`import-tab ${phase === 'review' ? 'active' : ''}`} onClick={() => { setPhase('review'); loadPendentesAndBatches() }}>
          <ClipboardDocumentListIcon className="icon-inline" /> Revisão
          {pendentesCount > 0 && <span className="import-tab-badge">{pendentesCount}</span>}
        </button>
        <button className={`import-tab ${phase === 'history' ? 'active' : ''}`} onClick={() => { setPhase('history'); loadPendentesAndBatches() }}>
          <ClockIcon className="icon-inline" /> Histórico
        </button>
      </div>

      {renderMessage()}

      {/* ═══ PHASE 1: UPLOAD ═══ */}
      {phase === 'upload' && (
        <div className="import-phase">
          <div className="import-phase-header">
            <h2><RingIcon className="icon-inline" /> Importar Casamentos</h2>
            <p>Carregue o ficheiro Excel com registos de casamentos</p>
          </div>

          <div className="upload-zone" onClick={() => fileInputRef.current?.click()}>
            <div className="upload-zone-content">
              <FolderIcon className="upload-zone-icon" />
              <p className="upload-zone-text">
                {file ? file.name : 'Clique para selecionar ficheiro Excel'}
              </p>
              <p className="upload-zone-hint">.xlsx ou .xls</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
          </div>

          {file && <p className="file-selected"><CheckCircleIcon className="icon-inline" /> {file.name} — {allParsedRows.length} linhas</p>}

          {/* Preview */}
          {preview.length > 0 && (
            <div className="preview-section">
              <h3>Pré-visualização ({Math.min(preview.length, 10)} de {allParsedRows.length} linhas)</h3>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      {Object.keys(preview[0]).map(col => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, idx) => (
                      <tr key={idx}>
                        {Object.values(row).map((val, i) => (
                          <td key={i}>{String(val ?? '').substring(0, 40)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Import buttons */}
          {allParsedRows.length > 0 && (
            <div className="import-actions-group">
              <button
                className="btn-import-auto"
                onClick={handleAutoImport}
                disabled={loading}
              >
                {loading ? (
                  <><ClockIcon className="icon-inline" /> A importar...</>
                ) : (
                  <><CheckCircleIcon className="icon-inline" /> Importação Automática ({allParsedRows.length} registos)</>
                )}
              </button>
              <div className="import-auto-hint">
                Cria todas as pessoas e relações automaticamente, sem confirmação manual.
                Detecta irmãos, avós e reutiliza nomes repetidos.
              </div>
              <div className="import-separator">
                <span>ou</span>
              </div>
              <button
                className="btn-import-start"
                onClick={handleStartImport}
                disabled={loading}
              >
                <ArrowDownTrayIcon className="icon-inline" /> Importação com Revisão Manual
              </button>
              <button
                className="btn-debug-columns"
                onClick={handleDebugColumns}
                disabled={loading || !allParsedRows.length}
                style={{
                  marginTop: '0.5rem',
                  padding: '0.5rem 1rem',
                  background: '#334155',
                  color: '#e2e8f0',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}
              >
                🔍 Debug Mapeamento de Colunas
              </button>
            </div>
          )}

          {/* Import Result Details */}
          {importResult && (
            <div className="import-result-panel">
              <h3><CheckCircleIcon className="icon-inline" /> Resultado da Importação</h3>

              <div className="result-stats-grid">
                <div className="result-stat"><span className="result-stat-val">{importResult.stats?.pessoas_criadas || 0}</span><span className="result-stat-lbl">Pessoas Criadas</span></div>
                <div className="result-stat"><span className="result-stat-val">{importResult.stats?.pessoas_reutilizadas || 0}</span><span className="result-stat-lbl">Reutilizadas</span></div>
                <div className="result-stat"><span className="result-stat-val">{importResult.irmaos_ligados || 0}</span><span className="result-stat-lbl">Irmãos Ligados</span></div>
                <div className="result-stat"><span className="result-stat-val">{importResult.avos_ligados || 0}</span><span className="result-stat-lbl">Relações Avós</span></div>
                <div className="result-stat"><span className="result-stat-val">{importResult.total_relacoes || 0}</span><span className="result-stat-lbl">Total Relações</span></div>
              </div>

              <div className="result-mapping">
                <h4>📋 Mapeamento de Colunas</h4>
                <div className="mapping-grid">
                  {Object.entries(importResult.column_mapping || {}).map(([key, excelCol]) => (
                    <div key={key} className="mapping-item mapping-ok">
                      <span className="mapping-key">{key}</span>
                      <span className="mapping-arrow">→</span>
                      <span className="mapping-val">"{excelCol}"</span>
                    </div>
                  ))}
                </div>

                {importResult.unmapped_columns && importResult.unmapped_columns.length > 0 && (
                  <div className="mapping-unmapped">
                    <h4><ExclamationTriangleIcon className="icon-inline" /> Colunas NÃO mapeadas</h4>
                    <div className="mapping-grid">
                      {importResult.unmapped_columns.map((col, i) => (
                        <div key={i} className="mapping-item mapping-warn">
                          <span className="mapping-val">"{col}"</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Check for missing parent columns */}
                {importResult.column_mapping && (
                  (() => {
                    const map = importResult.column_mapping
                    const missing = []
                    if (!map.pai_noivo) missing.push('Pai do Noivo')
                    if (!map.mae_noivo) missing.push('Mãe do Noivo')
                    if (!map.pai_noiva) missing.push('Pai da Noiva')
                    if (!map.mae_noiva) missing.push('Mãe da Noiva')
                    if (missing.length === 0) return null
                    return (
                      <div className="mapping-error">
                        <ExclamationTriangleIcon className="icon-inline" />
                        <strong>ATENÇÃO:</strong> Colunas de pais não detetadas: {missing.join(', ')}.
                        Os pais não foram importados!
                      </div>
                    )
                  })()
                )}
              </div>
            </div>
          )}
          <div className="import-info">
            <h3><ClipboardDocumentListIcon className="icon-inline" /> Estrutura Esperada</h3>
            <div className="info-card">
              <h4><RingIcon className="icon-inline" /> Colunas do ficheiro de Casamentos</h4>
              <div className="info-columns-grid">
                <div className="info-col-group">
                  <span className="info-col-title">Data</span>
                  <span>Ano, Dia, Mês</span>
                </div>
                <div className="info-col-group">
                  <span className="info-col-title">Noivo</span>
                  <span>Nome, Lugar/Freguesia</span>
                </div>
                <div className="info-col-group">
                  <span className="info-col-title">Noiva</span>
                  <span>Nome, Lugar/Freguesia</span>
                </div>
                <div className="info-col-group">
                  <span className="info-col-title">Pais do Noivo</span>
                  <span>Pai (nome, lugar), Mãe (nome, lugar)</span>
                </div>
                <div className="info-col-group">
                  <span className="info-col-title">Pais da Noiva</span>
                  <span>Pai (nome, lugar), Mãe (nome, lugar)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ PHASE 2: REVIEW ═══ */}
      {phase === 'review' && (
        <div className="import-phase">
          <div className="import-phase-header">
            <h2><ClipboardDocumentListIcon className="icon-inline" /> Revisão de Importação</h2>
            <p>Revise cada registo e decida como tratar cada pessoa</p>
            <button className="btn-refresh" onClick={loadPendentesAndBatches}>
              <ArrowPathIcon className="icon-inline" /> Atualizar
            </button>
          </div>

          {/* Progress bar */}
          {activeBatchId && batches.length > 0 && (() => {
            const batch = batches.find(b => b.id == activeBatchId)
            if (!batch) return null
            const total = parseInt(batch.total_rows) || 1
            const done = parseInt(batch.aprovados_count) || 0
            const pct = Math.round((done / total) * 100)
            return (
              <div className="import-progress">
                <div className="progress-info">
                  <span>{done} de {total} registos revistos</span>
                  <span className="progress-pct">{pct}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })()}

          {/* Pendentes list */}
          {pendentes.length === 0 ? (
            <div className="import-empty">
              <CheckCircleIcon className="icon-inline" />
              <p>Não há registos pendentes de revisão.</p>
              <button className="btn-upload-new" onClick={() => setPhase('upload')}>
                <ArrowDownTrayIcon className="icon-inline" /> Importar Novo Ficheiro
              </button>
            </div>
          ) : (
            <div className="pendentes-list">
              {pendentes.map((pend) => {
                const isExpanded = expandedRow === pend.id
                const rowData = pend.row_data || {}
                const pessoas = pend.pessoas_json || []
                const noivoName = pessoas.find(p => p.role === 'noivo')?.nome_excel || '?'
                const noivaName = pessoas.find(p => p.role === 'noiva')?.nome_excel || '?'
                const dataCas = rowData._data_casamento || ''
                const hasAnyMatch = pessoas.some(p => p.matches && p.matches.length > 0 && p.decisao !== 'vazio')
                const nonEmpty = pessoas.filter(p => p.nome_excel && p.decisao !== 'vazio')
                const undecidedCount = nonEmpty.filter(p => (decisions[pend.id]?.[p.role] ?? p.decisao) === null).length
                const allDecided = undecidedCount === 0
                const rowError = rowErrors[pend.id]

                return (
                  <div key={pend.id} className={`pendente-card ${isExpanded ? 'expanded' : ''}`}>
                    {/* Summary row */}
                    <div className="pendente-summary" onClick={() => setExpandedRow(isExpanded ? null : pend.id)}>
                      <div className="pendente-couple">
                        <span className="pendente-groom">{noivoName}</span>
                        <RingIcon className="icon-inline pendente-ring" />
                        <span className="pendente-bride">{noivaName}</span>
                      </div>
                      <div className="pendente-meta">
                        {dataCas && <span className="pendente-date">{dataCas}</span>}
                        {!allDecided && <span className="pendente-warn-badge"><ExclamationTriangleIcon className="icon-inline" /> {undecidedCount} por decidir</span>}
                        {allDecided && <span className="pendente-ready-badge"><CheckCircleIcon className="icon-inline" /> Pronto</span>}
                        <span className="pendente-row-num">Linha {pend.row_index + 1}</span>
                      </div>
                      <button className="pendente-toggle">{isExpanded ? '▲' : '▼'}</button>
                    </div>

                    {/* Expanded review */}
                    {isExpanded && (
                      <div className="pendente-detail">
                        <div className="pendente-instructions">
                          <ExclamationTriangleIcon className="icon-inline" />
                          Para cada pessoa abaixo, abra (▼) e escolha <strong>"Criar Nova Pessoa"</strong> ou selecione um match existente.
                        </div>

                        {pessoas.map((pessoa) => (
                          <PersonReviewItem
                            key={pessoa.role}
                            pessoa={{ ...pessoa, decisao: decisions[pend.id]?.[pessoa.role] ?? pessoa.decisao }}
                            onDecide={(role, decisao) => {
                              handleDecide(pend.id, role, decisao)
                              // Clear row error when user makes a decision
                              setRowErrors(prev => { const n = { ...prev }; delete n[pend.id]; return n })
                            }}
                          />
                        ))}

                        {/* Inline error message */}
                        {rowError && (
                          <div className="row-error-inline">
                            <ExclamationTriangleIcon className="icon-inline" /> {rowError}
                          </div>
                        )}

                        <div className="pendente-actions">
                          <button
                            className={`btn-confirm-row ${!allDecided ? 'btn-confirm-disabled' : ''}`}
                            onClick={() => handleSubmitRow(pend.id)}
                            disabled={submitting === pend.id}
                          >
                            {submitting === pend.id ? (
                              <><ClockIcon className="icon-inline" /> A processar...</>
                            ) : !allDecided ? (
                              <><ExclamationTriangleIcon className="icon-inline" /> Decidir {undecidedCount} pessoa{undecidedCount > 1 ? 's' : ''} primeiro</>
                            ) : (
                              <><CheckIcon className="icon-inline" /> Confirmar Registo</>
                            )}
                          </button>
                          <button
                            className="btn-skip-row"
                            onClick={() => handleIgnoreRow(pend.id)}
                          >
                            <XMarkIcon className="icon-inline" /> Ignorar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══ PHASE 3: HISTORY & ROLLBACK ═══ */}
      {phase === 'history' && (
        <div className="import-phase">
          <div className="import-phase-header">
            <h2><ClockIcon className="icon-inline" /> Histórico de Importações</h2>
            <p>Veja importações anteriores e reverta se necessário</p>
          </div>

          {batches.length === 0 ? (
            <div className="import-empty">
              <ClockIcon className="icon-inline" />
              <p>Nenhuma importação realizada ainda.</p>
            </div>
          ) : (
            <div className="batches-list">
              {batches.map((batch) => {
                const isRolledBack = batch.status === 'revertido'
                const pendCount = parseInt(batch.pendentes_count) || 0
                const aprovCount = parseInt(batch.aprovados_count) || 0
                const total = parseInt(batch.total_rows) || 0

                return (
                  <div key={batch.id} className={`batch-card ${isRolledBack ? 'reverted' : ''}`}>
                    <div className="batch-header">
                      <div className="batch-info">
                        <strong className="batch-filename">{batch.filename}</strong>
                        <span className="batch-date">{new Date(batch.criado_em).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <span className={`batch-status batch-status-${batch.status}`}>
                        {batch.status === 'em_revisao' ? '⏳ Em Revisão' :
                         batch.status === 'concluido' ? '✅ Concluído' :
                         batch.status === 'revertido' ? '↩️ Revertido' :
                         batch.status}
                      </span>
                    </div>

                    <div className="batch-stats">
                      <div className="batch-stat">
                        <span className="batch-stat-value">{total}</span>
                        <span className="batch-stat-label">Total</span>
                      </div>
                      <div className="batch-stat">
                        <span className="batch-stat-value">{aprovCount}</span>
                        <span className="batch-stat-label">Aprovados</span>
                      </div>
                      <div className="batch-stat">
                        <span className="batch-stat-value">{pendCount}</span>
                        <span className="batch-stat-label">Pendentes</span>
                      </div>
                    </div>

                    <div className="batch-actions">
                      {pendCount > 0 && !isRolledBack && (
                        <button className="admin-btn admin-btn-primary" onClick={() => { setActiveBatchId(batch.id); setPhase('review'); loadPendentesAndBatches() }}>
                          <ClipboardDocumentListIcon className="icon-inline" /> Continuar Revisão
                        </button>
                      )}
                      {aprovCount > 0 && !isRolledBack && (
                        <>
                          {rollbackConfirm === batch.id ? (
                            <div className="rollback-confirm">
                              <p className="rollback-warning"><ExclamationTriangleIcon className="icon-inline" /> Tem a certeza? Isto vai eliminar todas as pessoas criadas nesta importação.</p>
                              <div className="rollback-btns">
                                <button className="admin-btn admin-btn-danger" onClick={() => handleRollback(batch.id)} disabled={loading}>
                                  {loading ? 'A reverter...' : 'Sim, Reverter'}
                                </button>
                                <button className="admin-btn" onClick={() => setRollbackConfirm(null)}>Cancelar</button>
                              </div>
                            </div>
                          ) : (
                            <button className="admin-btn admin-btn-danger" onClick={() => setRollbackConfirm(batch.id)}>
                              <ArrowUturnLeftIcon className="icon-inline" /> Reverter Importação
                            </button>
                          )}
                        </>
                      )}
                      {isRolledBack && (
                        <span className="batch-reverted-label">Esta importação foi revertida</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ExcelImport
