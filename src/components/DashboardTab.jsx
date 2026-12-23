import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';

// Heroicons - Outline
const UsersIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" /></svg>;
const LinkIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" /></svg>;
const ChartBarIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13h2.25V3H3v10zm6-5h2.25v5H9V8zm6-3h2.25v8H15V5zm6 4h2.25v4H21V9zm-6 9v3H3v-3h12zm6 0v3h-3v-3h3z" /></svg>;
const DocumentArrowDownIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m6.75 12-3-3m0 0-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>;
const DocumentArrowUpIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m3 12l3-3m0 0 3 3m-3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>;
const WrenchScrewdriverIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.673 4.673a2.25 2.25 0 01-3.182 0l-3.369-3.369a2.25 2.25 0 010-3.182l4.673-4.673M15.424 7.622l-.12-.119m-4.882 4.882l-.462-.462M15.424 7.622a5.25 5.25 0 00-7.424 0M15.424 7.622a5.25 5.25 0 010 7.424m-7.424-7.424l4.95-4.95a5.25 5.25 0 017.424 0m-7.424 7.424l4.95 4.95a5.25 5.25 0 000-7.424" /></svg>;
const ClockIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const TrashIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>;
const BeakerIcon = () => <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" /></svg>;

export default function DashboardTab({ people, setTab }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });

  useEffect(() => {
    carregarBackups();
  }, []);

  const carregarBackups = async () => {
    try {
      setBackups(await apiService.listBackups());
    } catch (e) {
      console.error(e);
    }
  };

  const showMsg = (text, type = 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: '' }), 5000);
  };

  const handleBackup = async () => {
    try {
      setLoading(true);
      const res = await apiService.backupGenealogia();
      showMsg(`Backup criado com sucesso: ${res.filename} (${res.size_mb} MB)`);
      carregarBackups();
    } catch (err) {
      showMsg('Erro ao criar backup: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (filename) => {
    if (!window.confirm(`Restaurar backup "${filename}"? Isto irá SUBSTITUIR toda a base de dados actual!`)) return;
    if (!window.confirm('ÚLTIMO AVISO: Todas as alterações desde este backup serão perdidas. Deseja avançar?')) return;
    
    try {
      setLoading(true);
      await apiService.restoreGenealogia(filename);
      showMsg('Base de dados restaurada com sucesso! Recarregue a página.');
      setTimeout(() => window.location.reload(), 2000);
    } catch (err) {
      showMsg('Erro ao restaurar: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleWipe = async () => {
    const c1 = window.confirm('⚠️ AVISO CRÍTICO: Tem a certeza que quer APAGAR TUDO da base de dados? Esta ação é IRREVERSÍVEL.');
    if (!c1) return;
    const c2 = window.prompt('🔐 Para confirmar, escreva "APAGAR" em maiúsculas.');
    if (c2 !== 'APAGAR') { alert('Cancelado. Deve escrever exatamente "APAGAR".'); return; }
    
    try {
      setLoading(true);
      await apiService.wipeGenealogia('APAGAR_TUDO_PERELHAL');
      showMsg('A base de dados foi completamente limpa. Pronta para recomeçar.');
      setTimeout(() => window.location.reload(), 2000);
    } catch (err) {
      showMsg('Erro ao limpar: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Contadores
  const totalPessoas = people ? people.length : 0;
  // Um valor placeholder de relacionamentos se não tivermos os dados completos da API, mas podemos estimar
  const estimativaRels = totalPessoas * 3;

  return (
    <div className="dashboard-grid">
      
      {msg.text && (
        <div style={{ gridColumn: '1 / -1', padding: '15px', borderRadius: '8px', background: msg.type === 'error' ? '#fef2f2' : '#f0fdf4', color: msg.type === 'error' ? '#991b1b' : '#166534', border: `1px solid ${msg.type === 'error' ? '#fecaca' : '#bbf7d0'}` }}>
          {msg.text}
        </div>
      )}

      {/* GESTÃO DE DADOS */}
      <div className="dashboard-card">
        <h3 className="dashboard-card-title"><ChartBarIcon style={{width: 24, height: 24}}/> Gestão de Dados</h3>
        <p className="dashboard-card-desc">Estatísticas gerais da base de dados genealógica.</p>
        
        <div className="dash-stat-group">
          <div className="dash-stat-item">
            <div className="dash-stat-icon"><UsersIcon /></div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Total de Pessoas</span>
              <span className="dash-stat-value">{totalPessoas}</span>
            </div>
          </div>
          
          <div className="dash-stat-item">
            <div className="dash-stat-icon"><LinkIcon /></div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Relacionamentos Familiares (Est.)</span>
              <span className="dash-stat-value">{estimativaRels}</span>
            </div>
          </div>
          
          <div className="dash-stat-item">
            <div className="dash-stat-icon"><BeakerIcon /></div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Estado do Motor</span>
              <span className="dash-stat-value" style={{color: '#16a34a', fontSize: '1.2rem'}}>Online</span>
            </div>
          </div>
        </div>
      </div>

      {/* BACKUP E IMPORTAÇÃO */}
      <div className="dashboard-card">
        <h3 className="dashboard-card-title"><DocumentArrowDownIcon style={{width: 24, height: 24}}/> Backups & Rotinas</h3>
        <p className="dashboard-card-desc">Guarde a saúde dos dados num ficheiro ou importe novos registos.</p>

        <div className="dash-actions" style={{ marginBottom: '1.5rem' }}>
          <button className="dash-action-btn primary" onClick={handleBackup} disabled={loading}>
            <DocumentArrowDownIcon /> {loading ? 'A processar...' : 'Criar Backup Completo (JSON)'}
          </button>
          <button className="dash-action-btn" onClick={() => setTab('import')} disabled={loading}>
            <DocumentArrowUpIcon /> Importador Inteligente Excel (.xlsx)
          </button>
        </div>

        <h4 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 10px' }}>Histórico de Backups</h4>
        {backups.length > 0 ? (
          <div style={{ overflowY: 'auto', maxHeight: '180px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            {backups.map(b => (
              <div key={b.filename} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderBottom: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                <div>
                  <div style={{ fontWeight: '500', color: '#334155' }}>{b.date}</div>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{b.size_mb} MB</div>
                </div>
                <button onClick={() => handleRestore(b.filename)} disabled={loading} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '4px 8px', borderRadius: '6px', cursor: 'pointer' }}>
                  Restaurar
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', textAlign: 'center', fontSize: '0.85rem', color: '#94a3b8' }}>
            Nenhum backup encontrado.
          </div>
        )}
      </div>

      {/* MANUTENÇÃO */}
      <div className="dashboard-card">
        <h3 className="dashboard-card-title"><WrenchScrewdriverIcon style={{width: 24, height: 24}}/> Manutenção Avançada</h3>
        <p className="dashboard-card-desc">Ferramentas perigosas e correções cirúrgicas de dados.</p>

        <div className="dash-actions">
          <button className="dash-action-btn" onClick={() => setTab('sugestoes')}>
            <UsersIcon /> Ver Sugestões de Fusão
          </button>
          
          <button className="dash-action-btn" onClick={() => setTab('merge')}>
            <LinkIcon /> Ferramenta de Fusão Cirúrgica
          </button>

          <button className="dash-action-btn" onClick={() => setTab('historico')}>
            <ClockIcon /> Consultar Histórico de Alterações
          </button>

          <div style={{ margin: '1rem 0' }}><hr style={{ border: 0, borderTop: '1px solid #e2e8f0' }}/></div>

          <button className="dash-action-btn danger" onClick={handleWipe} disabled={loading}>
            <TrashIcon /> Apagar Toda a Base de Dados
          </button>
        </div>
      </div>

    </div>
  );
}
