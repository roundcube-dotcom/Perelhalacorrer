import React, { useState, useEffect, useCallback } from 'react'
import { apiService } from '../services/apiService'
import '../styles/AdminPanel.css'

// ── Status icons & colors ──
const STATUS_MAP = {
  nunca:          { icon: '⏸️', color: '#8c8b8b', label: 'Nunca sincronizado', bg: '#f4efea' },
  ok:             { icon: '✅', color: '#3f784b', label: 'Sincronizado',       bg: 'rgba(88, 155, 103, 0.08)' },
  erro:           { icon: '❌', color: '#d32f2f', label: 'Erro',               bg: 'rgba(211, 47, 47, 0.08)' },
  a_sincronizar:  { icon: '🔄', color: '#6e4c84', label: 'A sincronizar...',   bg: 'rgba(138, 104, 160, 0.08)' },
}

const FONTE_META = {
  batismos:    { icon: '🍼', label: 'Batismos',    color: '#8a68a0' },
  casamentos:  { icon: '💍', label: 'Casamentos',  color: '#e28437' },
  obitos:      { icon: '⚰️', label: 'Óbitos',      color: '#8c8b8b' },
}

const LOG_TYPE_LABEL = {
  sync_completo:     { icon: '🔄', label: 'Sync Completo',     color: '#8a68a0' },
  sync_incremental:  { icon: '⚡', label: 'Sync Incremental',  color: '#589b67' },
  sem_alteracoes:    { icon: '✓',  label: 'Sem Alterações',    color: '#8c8b8b' },
  erro:              { icon: '✕',  label: 'Erro',              color: '#d32f2f' },
}

function formatDateTime(dt) {
  if (!dt) return '—'
  try {
    return new Date(dt).toLocaleString('pt-PT', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  } catch { return dt }
}

function formatDuration(ms) {
  if (!ms || ms === 0) return '—'
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`
}

// ── Source Card Component ──
function SourceCard({ fonte, onSync, syncing }) {
  const meta = FONTE_META[fonte.fonte] || { icon: '📄', label: fonte.fonte, color: '#64748b' }
  const status = STATUS_MAP[fonte.status] || STATUS_MAP.nunca
  const isSyncing = syncing === fonte.fonte || syncing === 'todos'
  
  return (
    <div className="sync-source-card" style={{ borderLeftColor: meta.color }}>
      <div className="sync-card-header">
        <div className="sync-card-title">
          <span className="sync-card-icon">{meta.icon}</span>
          <h3>{meta.label}</h3>
        </div>
        <div className="sync-status-badge" style={{ 
          background: isSyncing ? 'rgba(138, 104, 160, 0.08)' : status.bg, 
          color: isSyncing ? '#6e4c84' : status.color 
        }}>
          {isSyncing ? '🔄' : status.icon} {isSyncing ? 'A sincronizar...' : status.label}
        </div>
      </div>
      
      <div className="sync-card-stats">
        <div className="sync-stat">
          <span className="sync-stat-label">Última Sync</span>
          <span className="sync-stat-value">{formatDateTime(fonte.ultima_sync)}</span>
        </div>
        <div className="sync-stat">
          <span className="sync-stat-label">Linhas CSV</span>
          <span className="sync-stat-value">{fonte.total_linhas || 0}</span>
        </div>
        <div className="sync-stat">
          <span className="sync-stat-label">Pessoas Criadas</span>
          <span className="sync-stat-value" style={{ color: '#3f784b' }}>{fonte.total_pessoas_criadas || 0}</span>
        </div>
        <div className="sync-stat">
          <span className="sync-stat-label">Relações</span>
          <span className="sync-stat-value" style={{ color: '#6e4c84' }}>{fonte.total_relacoes_criadas || 0}</span>
        </div>
      </div>
      
      {fonte.ultimo_erro && (
        <div className="sync-error-box">
          <strong>Último erro:</strong> {fonte.ultimo_erro}
        </div>
      )}
      
      <div className="sync-card-url">
        <span className="sync-url-label">📎 Google Sheet:</span>
        <a 
          href={fonte.sheet_url?.replace('/export?format=csv', '/edit')} 
          target="_blank" 
          rel="noopener noreferrer"
          className="sync-url-link"
        >
          Abrir spreadsheet ↗
        </a>
      </div>
      
      <div className="sync-card-actions">
        <button
          className="sync-btn sync-btn-primary"
          onClick={() => onSync(fonte.fonte)}
          disabled={isSyncing}
        >
          {isSyncing ? (
            <><span className="sync-spinner" /> A sincronizar...</>
          ) : (
            <>🔄 Sincronizar Agora</>
          )}
        </button>
      </div>
    </div>
  )
}


// ── Sync Log Table ──
function SyncLogTable({ logs }) {
  if (!logs || logs.length === 0) {
    return <div className="sync-empty">Sem registos de sincronização. Clica "Sincronizar" para começar.</div>
  }
  
  return (
    <div className="sync-log-table-wrapper">
      <table className="sync-log-table">
        <thead>
          <tr>
            <th>Data</th>
            <th>Fonte</th>
            <th>Tipo</th>
            <th>Linhas</th>
            <th>Pessoas</th>
            <th>Relações</th>
            <th>Duração</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => {
            const tipo = LOG_TYPE_LABEL[log.tipo] || { icon: '•', label: log.tipo, color: '#94a3b8' }
            const fonteMeta = FONTE_META[log.fonte] || { icon: '📄', label: log.fonte }
            return (
              <tr key={log.id}>
                <td className="sync-log-date">{formatDateTime(log.criado_em)}</td>
                <td>
                  <span className="sync-log-fonte">{fonteMeta.icon} {fonteMeta.label}</span>
                </td>
                <td>
                  <span className="sync-log-tipo" style={{ color: tipo.color }}>
                    {tipo.icon} {tipo.label}
                  </span>
                </td>
                <td>{log.linhas_novas || 0}</td>
                <td>
                  {(log.pessoas_criadas > 0) ? (
                    <span style={{ color: '#3f784b', fontWeight: 600 }}>+{log.pessoas_criadas}</span>
                  ) : '—'}
                </td>
                <td>
                  {(log.relacoes_criadas > 0) ? (
                    <span style={{ color: '#6e4c84', fontWeight: 600 }}>+{log.relacoes_criadas}</span>
                  ) : '—'}
                </td>
                <td className="sync-log-duration">{formatDuration(parseInt(log.duracao_ms))}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}


// ═══ MAIN COMPONENT ═══
export default function GoogleSheetsSync({ onReload }) {
  const [fontes, setFontes] = useState([])
  const [totais, setTotais] = useState({ pessoas: 0, relacoes: 0 })
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(null) // null | 'batismos' | 'casamentos' | 'todos'
  const [message, setMessage] = useState(null) // { type: 'success'|'error', text }
  const [showLogs, setShowLogs] = useState(false)
  
  const loadData = useCallback(async () => {
    try {
      const [status, logsData] = await Promise.all([
        apiService.getSyncStatus(),
        apiService.getSyncLogs(20)
      ])
      setFontes(status.fontes || [])
      setTotais(status.totais || { pessoas: 0, relacoes: 0 })
      setLogs(logsData || [])
    } catch (e) {
      console.error('Erro ao carregar estado sync:', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])
  
  const handleSync = async (fonte) => {
    setSyncing(fonte)
    setMessage(null)
    
    try {
      const result = await apiService.triggerSync(fonte)
      
      if (fonte === 'todos') {
        const resultados = result.resultados || {}
        const totalCriadas = Object.values(resultados).reduce((sum, r) => sum + (r.pessoas_criadas || 0), 0)
        const anyChanged = Object.values(resultados).some(r => r.changed)
        
        setMessage({
          type: 'success',
          text: anyChanged 
            ? `✅ Sincronização completa! ${totalCriadas} pessoas criadas.`
            : '✅ Sem alterações detetadas nos Google Sheets.'
        })
      } else {
        if (result.error) {
          setMessage({ type: 'error', text: `❌ ${result.error}` })
        } else if (result.changed === false) {
          setMessage({ type: 'success', text: `✅ ${FONTE_META[fonte]?.label}: Sem alterações detetadas.` })
        } else {
          const criadas = result.pessoas_criadas || 0
          const reutil = result.pessoas_reutilizadas || 0
          const relacoes = result.relacoes_criadas || 0
          setMessage({
            type: 'success',
            text: `✅ ${FONTE_META[fonte]?.label}: ${criadas} pessoas criadas, ${reutil} reutilizadas, ${relacoes} relações. (${formatDuration(result.duracao_ms)})`
          })
        }
      }
      
      // Reload data
      await loadData()
      if (onReload) onReload()
      
    } catch (e) {
      setMessage({ type: 'error', text: `❌ Erro: ${e.message}` })
    } finally {
      setSyncing(null)
    }
  }
  
  if (loading) {
    return <div className="admin-loading">A carregar estado de sincronização…</div>
  }
  
  return (
    <div className="admin-tab-content sync-container">
      {/* Header */}
      <div className="sync-header">
        <div className="sync-header-info">
          <h3>📊 Google Sheets — Sincronização Automática</h3>
          <p>Lê directamente dos ficheiros Google Sheets e atualiza a base de dados.</p>
        </div>
        <div className="sync-header-actions">
          <button
            className="sync-btn sync-btn-accent"
            onClick={() => handleSync('todos')}
            disabled={syncing !== null}
          >
            {syncing === 'todos' ? (
              <><span className="sync-spinner" /> A sincronizar tudo...</>
            ) : (
              <>🔄 Sincronizar Tudo</>
            )}
          </button>
        </div>
      </div>
      
      {/* Global stats bar */}
      <div className="sync-global-stats">
        <div className="sync-global-stat">
          <span className="sync-global-stat-icon">👥</span>
          <div>
            <span className="sync-global-stat-value">{totais.pessoas.toLocaleString('pt-PT')}</span>
            <span className="sync-global-stat-label">Pessoas na BD</span>
          </div>
        </div>
        <div className="sync-global-stat">
          <span className="sync-global-stat-icon">🔗</span>
          <div>
            <span className="sync-global-stat-value">{totais.relacoes.toLocaleString('pt-PT')}</span>
            <span className="sync-global-stat-label">Relações</span>
          </div>
        </div>
        <div className="sync-global-stat">
          <span className="sync-global-stat-icon">📄</span>
          <div>
            <span className="sync-global-stat-value">{fontes.length}</span>
            <span className="sync-global-stat-label">Fontes Configuradas</span>
          </div>
        </div>
      </div>
      
      {/* Message */}
      {message && (
        <div className={`sync-message sync-message-${message.type}`}>
          {message.text}
          <button className="sync-message-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}
      
      {/* Source cards */}
      <div className="sync-sources-grid">
        {fontes.map(fonte => (
          <SourceCard
            key={fonte.fonte}
            fonte={fonte}
            onSync={handleSync}
            syncing={syncing}
          />
        ))}
      </div>
      
      {/* Logs section */}
      <div className="sync-logs-section">
        <button
          className="sync-logs-toggle"
          onClick={() => setShowLogs(!showLogs)}
        >
          📋 Histórico de Sincronizações {showLogs ? '▲' : '▼'}
          {logs.length > 0 && <span className="sync-logs-count">{logs.length}</span>}
        </button>
        
        {showLogs && <SyncLogTable logs={logs} />}
      </div>
    </div>
  )
}
