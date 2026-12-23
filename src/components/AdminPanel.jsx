import React, { useState, useEffect, useCallback } from 'react'
import { apiService } from '../services/apiService'
import ImportTool from './ImportTool'
import DashboardTab from './DashboardTab'
import '../styles/AdminPanel.css'

// ── Ícones inline simples ──────────────────────────────────────────────────
const Icon = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

const fmtDate = (d) => d ? new Date(d + (d.includes('T') ? '' : 'T12:00:00')).toLocaleDateString('pt-PT') : '—'
const fmtTs  = (ts) => ts ? new Date(ts).toLocaleString('pt-PT') : '—'

// ─── Tab: SUGESTÕES ──────────────────────────────────────────────────────────

function TabSugestoes({ onReload }) {
  const [sugestoes, setSugestoes] = useState([])
  const [loading, setLoading]     = useState(true)
  const [scanning, setScanning]   = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [filtroTipo, setFiltroTipo] = useState('') // '' | 'duplicado' | 'familia_link'
  const [mergeModal, setMergeModal] = useState(null) // { a, b, sugestaoId }

  const carregar = useCallback(async () => {
    setLoading(true)
    const data = await apiService.getSugestoes(filtroTipo || null)
    setSugestoes(data)
    setLoading(false)
  }, [filtroTipo])

  useEffect(() => { carregar() }, [carregar])

  const correrScan = async () => {
    setScanning(true)
    setScanResult(null)
    try {
      const r = await apiService.runDuplicateScan()
      setScanResult(r)
      await carregar()
      onReload?.()
    } catch (e) {
      alert('Erro ao correr scan: ' + e.message)
    } finally {
      setScanning(false)
    }
  }

  const processar = async (id, opcao) => {
    try {
      await apiService.processarSugestao(id, opcao)
      setSugestoes(prev => prev.filter(s => s.id !== id))
    } catch (e) {
      alert('Erro: ' + e.message)
    }
  }

  const iniciarMerge = async (s) => {
    setMergeModal({
      sugestaoId: s.id,
      a: { id: s.pessoa_a_id, nome: s.pa_nome, apelido: s.pa_apelido, nasc: s.pa_nasc, local: s.pa_local, genero: s.pa_gen },
      b: { id: s.pessoa_b_id, nome: s.pb_nome, apelido: s.pb_apelido, nasc: s.pb_nasc, local: s.pb_local, genero: s.pb_gen }
    })
  }

  const scoreClass = (score) => {
    if (score >= 0.8) return 'score-high'
    if (score >= 0.6) return 'score-med'
    return 'score-low'
  }

  const tipoLabel = { duplicado: '👥 Duplicado', familia_link: '🔗 Ligação Familiar' }

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-toolbar">
        <button className="admin-btn admin-btn-primary" onClick={correrScan} disabled={scanning}>
          {scanning ? '⏳ A analisar…' : '🔍 Correr Scan Agora'}
        </button>
        <select className="admin-select" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
          <option value="">Todos os tipos</option>
          <option value="duplicado">Duplicados</option>
          <option value="familia_link">Ligações Familiares</option>
        </select>
        <span className="admin-stat">{sugestoes.length} pendentes</span>
      </div>

      {scanResult && (
        <div className="admin-scan-result">
          <strong>✅ Scan concluído</strong> —{' '}
          Duplicados: {scanResult.duplicados?.criadas ?? 0} novas sugestões |{' '}
          Ligações: {scanResult.familia_links?.criadas ?? 0} novas sugestões
        </div>
      )}

      {loading ? (
        <div className="admin-loading">A carregar sugestões…</div>
      ) : sugestoes.length === 0 ? (
        <div className="admin-empty">✓ Sem sugestões pendentes. Corre um scan para verificar duplicados.</div>
      ) : (
        <div className="admin-cards">
          {sugestoes.map(s => (
            <div key={s.id} className="suggestion-card">
              <div className="suggestion-header">
                <span className={`suggestion-tipo ${s.tipo_sugestao}`}>{tipoLabel[s.tipo_sugestao]}</span>
                <span className={`suggestion-score ${scoreClass(parseFloat(s.score))}`}>
                  Score: {(parseFloat(s.score) * 100).toFixed(0)}%
                </span>
              </div>
              <div className="suggestion-pessoas">
                <div className="suggestion-pessoa">
                  <strong>{s.pa_nome} {s.pa_apelido}</strong>
                  <span>{s.pa_gen === 'F' ? '♀' : '♂'} · Nasc. {fmtDate(s.pa_nasc)}</span>
                  <span className="suggestion-local">{s.pa_local || '—'}</span>
                  <span className="suggestion-id">#{s.pessoa_a_id}</span>
                </div>
                <div className="suggestion-vs">⇌</div>
                <div className="suggestion-pessoa">
                  <strong>{s.pb_nome} {s.pb_apelido}</strong>
                  <span>{s.pb_gen === 'F' ? '♀' : '♂'} · Nasc. {fmtDate(s.pb_nasc)}</span>
                  <span className="suggestion-local">{s.pb_local || '—'}</span>
                  <span className="suggestion-id">#{s.pessoa_b_id}</span>
                </div>
              </div>
              <div className="suggestion-actions">
                {s.tipo_sugestao === 'duplicado' && (
                  <button className="admin-btn admin-btn-merge" onClick={() => iniciarMerge(s)}>
                    🔗 Fundir
                  </button>
                )}
                <button className="admin-btn admin-btn-accept" onClick={() => processar(s.id, 'aceite')}>✓ Aceitar</button>
                <button className="admin-btn admin-btn-ignore" onClick={() => processar(s.id, 'ignorado')}>— Ignorar</button>
                <button className="admin-btn admin-btn-reject" onClick={() => processar(s.id, 'rejeitado')}>✕ Rejeitar</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mergeModal && (
        <MergeModal
          {...mergeModal}
          onClose={() => setMergeModal(null)}
          onSuccess={async () => {
            setMergeModal(null)
            await carregar()
            onReload?.()
          }}
        />
      )}
    </div>
  )
}

// ─── Modal de Merge ──────────────────────────────────────────────────────────

function MergeModal({ a, b, sugestaoId, onClose, onSuccess }) {
  const [manterId, setManterId]   = useState(a.id)
  const [merging, setMerging]     = useState(false)

  const manter  = manterId === a.id ? a : b
  const eliminar = manterId === a.id ? b : a

  const confirmar = async () => {
    if (!window.confirm(
      `Tens a certeza que queres fundir "${eliminar.nome} ${eliminar.apelido || ''}" em "${manter.nome} ${manter.apelido || ''}"?\n\nEsta ação NÃO pode ser desfeita facilmente.`
    )) return

    setMerging(true)
    try {
      await apiService.mergePessoas(manterId, eliminar.id)
      // Marcar sugestão como aceite
      await apiService.processarSugestao(sugestaoId, 'aceite')
      onSuccess()
    } catch (e) {
      alert('Erro ao fundir: ' + e.message)
    } finally {
      setMerging(false)
    }
  }

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div className="admin-modal merge-modal" onClick={e => e.stopPropagation()}>
        <div className="admin-modal-header">
          <h3>🔗 Fundir Perfis</h3>
          <button className="admin-modal-close" onClick={onClose}>✕</button>
        </div>
        <p className="merge-instructions">
          Escolhe qual o perfil a <strong>manter</strong>. O outro será marcado como inativo e todos os seus dados (factos, relações) serão transferidos.
        </p>
        <div className="merge-selector">
          {[a, b].map(p => (
            <div
              key={p.id}
              className={`merge-option ${manterId === p.id ? 'merge-option-selected' : ''}`}
              onClick={() => setManterId(p.id)}
            >
              <div className="merge-option-radio">{manterId === p.id ? '●' : '○'}</div>
              <div className="merge-option-info">
                <strong>{p.nome} {p.apelido}</strong>
                <span>{p.genero === 'F' ? '♀' : '♂'} · {fmtDate(p.nasc)}</span>
                <span>{p.local || ''}</span>
                <span className="suggestion-id">ID #{p.id}</span>
              </div>
              <div className={`merge-role-tag ${manterId === p.id ? 'tag-manter' : 'tag-eliminar'}`}>
                {manterId === p.id ? 'MANTER' : 'FUNDIR'}
              </div>
            </div>
          ))}
        </div>
        <div className="admin-modal-footer">
          <button className="admin-btn" onClick={onClose}>Cancelar</button>
          <button className="admin-btn admin-btn-danger" onClick={confirmar} disabled={merging}>
            {merging ? '⏳ A fundir…' : '🔗 Confirmar Fusão'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Tab: HISTÓRICO ───────────────────────────────────────────────────────────

function TabHistorico({ people }) {
  const [selectedPessoa, setSelectedPessoa] = useState(null)
  const [historico, setHistorico]           = useState([])
  const [loading, setLoading]               = useState(false)
  const [query, setQuery]                   = useState('')
  const [reverting, setReverting]           = useState(null)

  const normalizeText = (text) => text ? text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";
  const pessoasFiltradas = people.filter(p => {
    const q = normalizeText(query);
    return !q || normalizeText([p.name, p.surname, p.alcunha].filter(Boolean).join(' ')).includes(q)
  }).slice(0, 20)

  const carregarHistorico = async (pessoa) => {
    setSelectedPessoa(pessoa)
    setLoading(true)
    const hist = await apiService.getPersonHistory(parseInt(pessoa.id))
    setHistorico(hist)
    setLoading(false)
  }

  const reverter = async (revisaoId) => {
    if (!window.confirm('Reverter para o estado desta revisão?')) return
    setReverting(revisaoId)
    try {
      await apiService.revertRevision(revisaoId)
      // Recarregar histórico
      await carregarHistorico(selectedPessoa)
    } catch (e) {
      alert('Erro ao reverter: ' + e.message)
    } finally {
      setReverting(null)
    }
  }

  const acaoLabel = {
    criar:    { icon: '✚', color: '#589b67', label: 'Criação' },
    editar:   { icon: '✎', color: '#8a68a0', label: 'Edição' },
    eliminar: { icon: '✕', color: '#d32f2f', label: 'Eliminação' },
    merge:    { icon: '⇌', color: '#e28437', label: 'Merge' },
    reverter: { icon: '↩', color: '#e28437', label: 'Reversão' },
  }

  return (
    <div className="admin-tab-content hist-layout">
      {/* Coluna esquerda: pesquisa de pessoas */}
      <div className="hist-sidebar">
        <h4>Selecionar Pessoa</h4>
        <input
          className="admin-input"
          placeholder="Pesquisar…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <ul className="hist-person-list">
          {pessoasFiltradas.map(p => (
            <li
              key={p.id}
              className={`hist-person-item ${selectedPessoa?.id === p.id ? 'selected' : ''}`}
              onClick={() => carregarHistorico(p)}
            >
              <span className={`hist-gender gender-${p.gender === 'F' ? 'f' : 'm'}`}>
                {p.gender === 'F' ? '♀' : '♂'}
              </span>
              <span className="hist-person-name">{p.name} {p.surname}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Coluna direita: timeline de revisões */}
      <div className="hist-main">
        {!selectedPessoa ? (
          <div className="admin-empty">← Seleciona uma pessoa para ver o histórico de alterações</div>
        ) : loading ? (
          <div className="admin-loading">A carregar histórico…</div>
        ) : historico.length === 0 ? (
          <div className="admin-empty">Sem alterações registadas para esta pessoa.</div>
        ) : (
          <div className="hist-timeline">
            <h4 className="hist-title">
              Histórico de {selectedPessoa.name} {selectedPessoa.surname}
              <span className="hist-count">({historico.length} entradas)</span>
            </h4>
            {historico.map(r => {
              const meta = acaoLabel[r.acao] || { icon: '•', color: '#94a3b8', label: r.acao }
              const podeReverter = !!r.snapshot_json && r.acao !== 'eliminar'
              return (
                <div key={r.id} className="hist-entry">
                  <div className="hist-entry-icon" style={{ background: meta.color }}>
                    {meta.icon}
                  </div>
                  <div className="hist-entry-body">
                    <div className="hist-entry-header">
                      <span className="hist-entry-acao" style={{ color: meta.color }}>{meta.label}</span>
                      {r.campo && r.campo !== '*' && (
                        <span className="hist-entry-campo">campo: <code>{r.campo}</code></span>
                      )}
                      <span className="hist-entry-data">{fmtTs(r.data_revisao)}</span>
                    </div>
                    {r.campo !== '*' && (r.valor_anterior || r.valor_novo) && (
                      <div className="hist-entry-diff">
                        {r.valor_anterior && (
                          <span className="diff-before">— {r.valor_anterior}</span>
                        )}
                        {r.valor_novo && (
                          <span className="diff-after">+ {r.valor_novo}</span>
                        )}
                      </div>
                    )}
                    {r.motivo && <div className="hist-entry-motivo">{r.motivo}</div>}
                    {podeReverter && (
                      <button
                        className="admin-btn admin-btn-sm admin-btn-warn"
                        onClick={() => reverter(parseInt(r.id))}
                        disabled={reverting === parseInt(r.id)}
                      >
                        {reverting === parseInt(r.id) ? '⏳' : '↩'} Reverter para aqui
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Tab: FOTOS (Sincronização Automática) ──────────────────────────────────

function TabFotos({ onReload }) {
  const [syncing, setSyncing] = useState(false)
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)

  const runSync = async () => {
    setSyncing(true)
    setError(null)
    setReport(null)
    try {
      const result = await apiService.syncPersonPhotos()
      setReport(result.report || result)
      onReload?.()
    } catch (e) {
      setError('Erro ao sincronizar: ' + e.message)
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="admin-tab-content">
      <div className="gedcom-info">
        <h4>📷 Sincronização de Fotos de Pessoas</h4>
        <p>
          Este sistema varre a pasta <code>/pessoas/</code> no servidor e atribui automaticamente
          as imagens às pessoas na base de dados. O nome do ficheiro deve ser o nome completo
          da pessoa (sem espaços, sem acentos, minúsculas) seguido do ano de nascimento.
        </p>
        <ul className="gedcom-features">
          <li>📁 Pasta: <code>/pessoas/</code> na raiz do servidor</li>
          <li>📝 Formato do nome: <code>nomecompleto+ano.jpg</code></li>
          <li>💡 Exemplo: José Valério Alves do Vale (1921) → <code>josevalerioalvesdovale1921.jpg</code></li>
          <li>✅ Formatos aceites: JPG, JPEG, PNG, WebP, GIF</li>
          <li>🔄 O sync automático corre ao carregar dados (quando há pessoas sem foto)</li>
        </ul>
        <button
          className="admin-btn admin-btn-primary gedcom-btn"
          onClick={runSync}
          disabled={syncing}
        >
          {syncing ? '⏳ A sincronizar…' : '🔄 Sincronizar Fotos Agora'}
        </button>

        {error && (
          <div className="admin-scan-result" style={{ background: '#2a1a1a', borderColor: '#d32f2f' }}>
            <strong>❌ {error}</strong>
          </div>
        )}

        {report && (
          <div style={{ marginTop: 20 }}>
            <div className="admin-scan-result">
              <strong>✅ Sincronização concluída</strong> —{' '}
              Ficheiros varridos: {report.total_files_scanned} |{' '}
              Fotos atribuídas: {report.total_updates} |{' '}
              Pessoas sem foto: {report.people_without_photo}
            </div>

            {report.matched && report.matched.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <h5 style={{ color: '#a8e6a3', marginBottom: 8 }}>✅ Correspondências encontradas ({report.matched.length})</h5>
                <div className="admin-cards">
                  {report.matched.map((m, i) => (
                    <div key={i} className="suggestion-card" style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>{m.name}</strong>
                          <span style={{ color: '#94a3b8', marginLeft: 8 }}>Nasc. {m.birth_year}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <code style={{ fontSize: 12, color: '#8a68a0' }}>{m.photo_file}</code>
                          {m.was_update && <span style={{ color: '#a8e6a3', fontSize: 12 }}>● novo</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {report.unmatched_files && report.unmatched_files.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <h5 style={{ color: '#e28437', marginBottom: 8 }}>⚠ Ficheiros sem correspondência ({report.unmatched_files.length})</h5>
                <div className="admin-cards">
                  {report.unmatched_files.map((f, i) => (
                    <div key={i} className="suggestion-card" style={{ padding: '8px 14px' }}>
                      <code style={{ color: '#e28437' }}>{f}</code>
                      <span style={{ color: '#94a3b8', fontSize: 12, marginLeft: 8 }}>— Nenhuma pessoa encontrada com este nome</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <p className="gedcom-note">
          O sync automático corre sempre que o sistema carrega os dados e deteta pessoas sem foto.
          Use este botão para forçar uma re-sincronização manual.
        </p>
      </div>
    </div>
  )
}

// ─── Tab: GEDCOM ─────────────────────────────────────────────────────────────

function TabGedcom({ people }) {
  return (
    <div className="admin-tab-content gedcom-tab">
      <div className="gedcom-info">
        <h4>📄 Exportação GEDCOM 5.5.1</h4>
        <p>
          O formato GEDCOM é o standard internacional de genealogia. Permite importar os dados desta
          base de dados em programas como <strong>Ancestry</strong>, <strong>FamilySearch</strong>,{' '}
          <strong>MyHeritage</strong>, <strong>MacFamilyTree</strong> e muitos outros.
        </p>
        <ul className="gedcom-features">
          <li>✅ Inclui {people.length} pessoas registadas</li>
          <li>✅ Famílias, nascimentos, batismos, óbitos</li>
          <li>✅ Padrinhos e notas biográficas</li>
          <li>✅ Compatível com GEDCOM 5.5.1</li>
        </ul>
        <button
          className="admin-btn admin-btn-primary gedcom-btn"
          onClick={() => apiService.exportGedcom()}
        >
          ⬇ Gerar e Descarregar GEDCOM
        </button>
        <p className="gedcom-note">
          O ficheiro será gerado automaticamente e descarregado com a data/hora atual no nome.
          Pode demorar alguns segundos dependendo do tamanho da base de dados.
        </p>
      </div>
    </div>
  )
}

import MergeTool from './MergeTool'
import GoogleSheetsSync from './GoogleSheetsSync'

const HomeIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" /></svg>;
const CubeIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>;
const ArrowsPointingInIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" /></svg>;
const ArrowDownTrayIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>;
const CloudIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" /></svg>;
const ClockIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const DocumentTextIcon = () => <svg style={{width:18, height:18, marginRight:6, verticalAlign:'text-bottom'}} fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5-3h7.5M10.5 6h.008v.008H10.5V6zm0 3h.008v.008H10.5V9zm0 3h.008v.008H10.5v-.008zm0 3h.008v.008H10.5v-.008z" /></svg>;

export default function AdminPanel({ people, onReload }) {
  const [activeTab, setActiveTab] = useState('dashboard')

  const tabs = [
    { id: 'dashboard', label: <><HomeIcon/> Visão Geral</> },
    { id: 'sugestoes', label: <><CubeIcon/> Sugestões</> },
    { id: 'merge',     label: <><ArrowsPointingInIcon/> Fusão</> },
    { id: 'fotos',     label: <>📷 Fotos</> },
    { id: 'sheets',    label: <><CloudIcon/> Google Sheets</> },
    { id: 'import',    label: <><ArrowDownTrayIcon/> Importação</> },
    { id: 'historico', label: <><ClockIcon/> Histórico</> },
    { id: 'gedcom',    label: <><DocumentTextIcon/> GEDCOM</> },
  ]

  return (
    <div className="admin-panel">
      <div className="admin-panel-header">
        <h2 className="admin-panel-title">Centro de Administração</h2>
        <p className="admin-panel-subtitle">Motor Genealógico v2 — Sugestões, Auditoria e Exportação</p>
      </div>

      <div className="admin-tabs">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`admin-tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="admin-tab-panel" style={{height: activeTab === 'merge' ? 'calc(100vh - 120px)' : 'auto'}}>
        {activeTab === 'dashboard' && <DashboardTab people={people} setTab={setActiveTab} />}
        {activeTab === 'sugestoes' && <TabSugestoes onReload={onReload} />}
        {activeTab === 'merge'     && <MergeTool />}
        {activeTab === 'fotos'     && <TabFotos onReload={onReload} />}
        {activeTab === 'sheets'    && <GoogleSheetsSync onReload={onReload} />}
        {activeTab === 'import'    && <ImportTool />}
        {activeTab === 'historico' && <TabHistorico people={people} />}
        {activeTab === 'gedcom'    && <TabGedcom people={people} />}
      </div>
    </div>
  )
}
