import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import '../styles/MergeTool.css';

export default function MergeTool() {
  const [sugestoes, setSugestoes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [selectedPair, setSelectedPair] = useState(null);

  // Campos para a mesa de operações
  const bioGroups = [
    { key: 'nome', label: 'Nome' },
    { key: 'apelido', label: 'Apelido' },
    { key: 'data_nascimento', label: 'Data de Nascimento' },
    { key: 'local_nascimento', label: 'Local Nascimento' },
    { key: 'genero', label: 'Género' },
    { key: 'conjuge_nome', label: 'Cônjuge (Referência)' },
    { key: 'pai_nome', label: 'Pai' },
    { key: 'mae_nome', label: 'Mãe' },
    { key: 'avo_paterno_nome', label: 'Avô Paterno' },
    { key: 'ava_paterna_nome', label: 'Avó Paterna' },
    { key: 'avo_materno_nome', label: 'Avô Materno' },
    { key: 'ava_materna_nome', label: 'Avó Materna' },
    { key: 'notas', label: 'Notas' },
    { key: 'biografia', label: 'Biografia' },
  ];

  const loadSugestoes = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiService.getSugestoes('duplicado', 'pendente', 100);
      setSugestoes(data || []);
    } catch (err) {
      setError('Erro ao carregar sugestões.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSugestoes();
  }, []);

  const handleScan = async () => {
    setScanning(true);
    setError('');
    try {
      await apiService.scanSugestoes(true);
      await loadSugestoes();
    } catch (err) {
      setError('Erro ao correr o scan.');
    } finally {
      setScanning(false);
    }
  };

  const [activeTab, setActiveTab] = useState('auto');
  const [manualPersonA, setManualPersonA] = useState(null);
  const [manualPersonB, setManualPersonB] = useState(null);

  // Generate an ephemeral pair object identically to the API's format so the MergeBoard can consume it
  const generateManualPair = () => {
     if (!manualPersonA || !manualPersonB) return null;
     const fullName = (nome, apelido) => [nome, apelido].filter(Boolean).join(' ').trim();
     return {
        id: 'manual', // flag especial
        pessoa_a_id: manualPersonA.id,
        pa_nome: manualPersonA.nome,
        pa_apelido: manualPersonA.apelido,
        pa_nasc: manualPersonA.data_nascimento,
        pa_local: manualPersonA.local_nascimento,
        pa_gen: manualPersonA.genero,
        pa_conj_nome: fullName(manualPersonA.conj_nome, manualPersonA.conj_apelido),
        pa_pai_nome: fullName(manualPersonA.pai_nome, manualPersonA.pai_apelido),
        pa_mae_nome: fullName(manualPersonA.mae_nome, manualPersonA.mae_apelido),
        pa_avopat_nome: fullName(manualPersonA.avopat_nome, manualPersonA.avopat_apelido),
        pa_avamat_nome: fullName(manualPersonA.avamat_nome, manualPersonA.avamat_apelido),
        pa_avomat_nome: fullName(manualPersonA.avomat_nome, manualPersonA.avomat_apelido),
        pa_avamaterna_nome: fullName(manualPersonA.avamaterna_nome, manualPersonA.avamaterna_apelido),
        pa_notas: manualPersonA.notas,
        pa_biografia: manualPersonA.biografia,
        pa_filhos_nomes: '',

        pessoa_b_id: manualPersonB.id,
        pb_nome: manualPersonB.nome,
        pb_apelido: manualPersonB.apelido,
        pb_nasc: manualPersonB.data_nascimento,
        pb_local: manualPersonB.local_nascimento,
        pb_gen: manualPersonB.genero,
        pb_conj_nome: fullName(manualPersonB.conj_nome, manualPersonB.conj_apelido),
        pb_pai_nome: fullName(manualPersonB.pai_nome, manualPersonB.pai_apelido),
        pb_mae_nome: fullName(manualPersonB.mae_nome, manualPersonB.mae_apelido),
        pb_avopat_nome: fullName(manualPersonB.avopat_nome, manualPersonB.avopat_apelido),
        pb_avamat_nome: fullName(manualPersonB.avamat_nome, manualPersonB.avamat_apelido),
        pb_avomat_nome: fullName(manualPersonB.avomat_nome, manualPersonB.avomat_apelido),
        pb_avamaterna_nome: fullName(manualPersonB.avamaterna_nome, manualPersonB.avamaterna_apelido),
        pb_notas: manualPersonB.notas,
        pb_biografia: manualPersonB.biografia,
        pb_filhos_nomes: ''
     };
  };

  useEffect(() => {
     if (activeTab === 'manual') {
        const generated = generateManualPair();
        setSelectedPair(generated);
     }
  }, [manualPersonA, manualPersonB, activeTab]);

  return (
    <div className="merge-tool-container">
      <div className="merge-sidebar">
        
        <div className="merge-tabs">
           <button className={`merge-tab ${activeTab === 'auto' ? 'active' : ''}`} onClick={() => setActiveTab('auto')}>Automático</button>
           <button className={`merge-tab ${activeTab === 'manual' ? 'active' : ''}`} onClick={() => setActiveTab('manual')}>Manual</button>
        </div>

        {activeTab === 'auto' && (
           <>
        <h3>Diagnóstico de Duplicados</h3>
        <p className="description">
          O motor compara algoritmicamente os nomes fonéticos (ex: Ana vs Anna) para encontrar possíveis duplicados na base de dados inteira.
        </p>

        <button 
          className="btn-scan" 
          onClick={handleScan} 
          disabled={scanning}
        >
          {scanning ? 'A investigar...' : 'Correr Diagnóstico Local'}
        </button>

        {error && <div className="error-msg">{error}</div>}

        <div className="sugestoes-list">
          {loading && <p>A carregar...</p>}
          {!loading && sugestoes.length === 0 && <p className="success-msg">Muitos parabéns! A sua árvore não aparenta ter pessoas duplicadas.</p>}
          {!loading && sugestoes.map(s => {
            const isSelected = selectedPair && selectedPair.id === s.id;
            return (
              <div 
                key={s.id} 
                className={`sugestao-card ${isSelected ? 'active' : ''}`}
                onClick={() => setSelectedPair(s)}
              >
                <div className="score-badge">{(s.score * 100).toFixed(0)}%</div>
                <div className="names-preview">
                  <div><strong>A:</strong> {s.pa_nome} {s.pa_apelido} {s.pa_conj_nome ? ` (c: ${s.pa_conj_nome})` : ''}</div>
                  <div><strong>B:</strong> {s.pb_nome} {s.pb_apelido} {s.pb_conj_nome ? ` (c: ${s.pb_conj_nome})` : ''}</div>
                </div>
              </div>
            );
          })}
        </div>
           </>
        )}

        {activeTab === 'manual' && (
           <div className="manual-merge-section">
              <p className="description" style={{marginBottom: '1rem'}}>
                 Pesquise e selecione duas pessoas distintas da base de dados para forçar o sistema a projetá-las na Mesa de Operações ao lado.
              </p>
              
              <ManualSearchSelect 
                 label="Pesquisar Persona A" 
                 value={manualPersonA} 
                 onChange={setManualPersonA} 
              />

              <div style={{textAlign: 'center', color: '#94a3b8', margin: '1rem 0'}}>VS</div>

              <ManualSearchSelect 
                 label="Pesquisar Persona B" 
                 value={manualPersonB} 
                 onChange={setManualPersonB} 
              />
           </div>
        )}
      </div>

      <div className="merge-board">
        {selectedPair ? (
          <MergeOperationBoard 
            pair={selectedPair} 
            bioGroups={bioGroups}
            onComplete={loadSugestoes} 
            onClose={() => setSelectedPair(null)} 
          />
        ) : (
          <div className="empty-board">
            <h2>Mesa de Operações</h2>
            <p>Selecione um par sospeito à esquerda para iniciar a dissecação Lado-a-Lado e proceder à fusão.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function MergeOperationBoard({ pair, bioGroups, onComplete, onClose }) {
  const [manterId, setManterId] = useState(pair.pessoa_a_id);
  const [camposPreferidos, setCamposPreferidos] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [deepCascade, setDeepCascade] = useState(true);

  // Dados crus vindos da API de Sugestões
  const pA = {
    id: pair.pessoa_a_id,
    nome: pair.pa_nome,
    apelido: pair.pa_apelido,
    data_nascimento: pair.pa_nasc,
    local_nascimento: pair.pa_local,
    genero: pair.pa_gen,
    conjuge_nome: pair.pa_conj_nome,
    pai_nome: pair.pa_pai_nome,
    mae_nome: pair.pa_mae_nome,
    avo_paterno_nome: pair.pa_avopat_nome,
    ava_paterna_nome: pair.pa_avamat_nome,
    avo_materno_nome: pair.pa_avomat_nome,
    ava_materna_nome: pair.pa_avamaterna_nome,
    notas: pair.pa_notas,
    biografia: pair.pa_biografia,
    filhos: pair.pa_filhos_nomes
  };

  const pB = {
    id: pair.pessoa_b_id,
    nome: pair.pb_nome,
    apelido: pair.pb_apelido,
    data_nascimento: pair.pb_nasc,
    local_nascimento: pair.pb_local,
    genero: pair.pb_gen,
    conjuge_nome: pair.pb_conj_nome,
    pai_nome: pair.pb_pai_nome,
    mae_nome: pair.pb_mae_nome,
    avo_paterno_nome: pair.pb_avopat_nome,
    ava_paterna_nome: pair.pb_avamat_nome,
    avo_materno_nome: pair.pb_avomat_nome,
    ava_materna_nome: pair.pb_avamaterna_nome,
    notas: pair.pb_notas,
    biografia: pair.pb_biografia,
    filhos: pair.pb_filhos_nomes
  };

  const isA = manterId === pA.id;
  const basePerson = isA ? pA : pB;
  const deletePerson = isA ? pB : pA;

  const togglePreference = (key) => {
    if (camposPreferidos.includes(key)) {
      setCamposPreferidos(camposPreferidos.filter(k => k !== key));
    } else {
      setCamposPreferidos([...camposPreferidos, key]);
    }
  };

  const handleMerge = async () => {
    if (!window.confirm("Atenção! Esta ação é destrutiva e irreversível. A pessoa não-base será arquivada e todas as suas relações (esposas, filhos, avós) serão transferidas cirurgicamente para a Pessoa Base. Tem a certeza que pretende fundir?")) return;

    setProcessing(true);
    try {
      // Faz Merge cirurgicamente
      await apiService.mergePessoas(basePerson.id, deletePerson.id, camposPreferidos, deepCascade);
      // Apaga (Dá como fechada) a Sugestão apenas se for id numérico (Sugestões Automáticas)
      if (pair.id && pair.id !== 'manual') {
          await apiService.processarSugestao(pair.id, 'aceite');
      }
      onComplete(); // recarrega a lista
      onClose(); // fecha aba
    } catch (err) {
      alert("Erro ao validar fusão: " + err.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleIgnorar = async () => {
    setProcessing(true);
    try {
      await apiService.processarSugestao(pair.id, 'rejeitado');
      onComplete();
      onClose();
    } catch (err) {
      alert("Erro: " + err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="merge-desk">
      <div className="desk-header">
        <h2>Comparação Lado-a-Lado</h2>
        <div className="desk-actions">
          <label className="override-lbl" style={{ marginRight: '15px', color: '#dc2626', borderColor: '#fca5a5', background: '#fef2f2' }} title="Fusão Destrutiva em Cascata">
             <input type="checkbox" checked={deepCascade} onChange={(e) => setDeepCascade(e.target.checked)} /> 
             FUSÃO DEEP (Juntar Pais e Esposas)
          </label>

          <button className="btn-ignorar" disabled={processing} onClick={handleIgnorar}>Não são duplicados</button>
          <button className="btn-fundir" disabled={processing} onClick={handleMerge}>
            {processing ? 'A fundir...' : 'Realizar Fusão Cirúrgica'}
          </button>
          <button className="btn-close" disabled={processing} onClick={onClose}>&times;</button>
        </div>
      </div>

      <div className="warning-box">
        Escolha qual coluna de qual pessoa será a <strong>Base Sobrevivente</strong>. 
        Se houver um dado da pessoa eliminada que queria manter (ex: a data está mais correta), 
        marque a <i>checkbox</i> nessa linha que ela será puxada na operação. Filhos e cônjuges transferem-se automaticamente.
      </div>

      <div className="desk-grid">
        <div className="desk-trees-header">
           <div className="tree-empty"></div>
           <div className="tree-col">
              <MergeTreeVisualizer person={pA} />
           </div>
           <div className="tree-col">
              <MergeTreeVisualizer person={pB} />
           </div>
        </div>

        <div className="col-headers">
           <div className="col-empty"></div>
           <div className={`col-head ${isA ? 'base' : 'elimina'}`} onClick={() => { setManterId(pA.id); setCamposPreferidos([]); }}>
              Personagem A
              <div className="status-label">{isA ? 'BASE (SOBREVIVE)' : 'ELIMINAR'}</div>
           </div>
           <div className={`col-head ${!isA ? 'base' : 'elimina'}`} onClick={() => { setManterId(pB.id); setCamposPreferidos([]); }}>
              Personagem B
              <div className="status-label">{!isA ? 'BASE (SOBREVIVE)' : 'ELIMINAR'}</div>
           </div>
        </div>

        {bioGroups.map(bg => {
          const valA = pA[bg.key] || '-';
          const valB = pB[bg.key] || '-';
          const isSame = valA === valB;
          const isPref = camposPreferidos.includes(bg.key);
          
          return (
            <div className={`data-row ${isSame ? 'same' : 'diff'}`} key={bg.key}>
              <div className="row-label">{bg.label}</div>
              
              {/* Célula A */}
              <div className={`cell-val ${isA ? (isPref ? 'discard' : 'keep') : (isPref ? 'keep' : 'discard')}`}>
                <div className="val-text">{valA}</div>
                {/* Checkbox para puxar da pessoa a ser eliminada */}
                {!isA && !isSame && valA !== '-' && (
                  <label className="override-lbl">
                    <input type="checkbox" checked={isPref} onChange={() => togglePreference(bg.key)} /> Puxar
                  </label>
                )}
              </div>

              {/* Célula B */}
              <div className={`cell-val ${!isA ? (isPref ? 'discard' : 'keep') : (isPref ? 'keep' : 'discard')}`}>
                <div className="val-text">{valB}</div>
                {/* Checkbox para puxar da pessoa a ser eliminada */}
                {isA && !isSame && valB !== '-' && (
                  <label className="override-lbl">
                     <input type="checkbox" checked={isPref} onChange={() => togglePreference(bg.key)} /> Puxar
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}

function ManualSearchSelect({ label, value, onChange }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (query.length < 3) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiService.searchPeople(query);
        setResults(res.slice(0, 10)); // max 10
      } catch (err) { }
      setSearching(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="manual-search-box">
      <label>{label}</label>
      {value ? (
        <div className="selected-person">
          <div className="names"><strong>[{value.id}] {value.nome} {value.apelido}</strong></div>
          <button className="btn-clear-search" onClick={() => { onChange(null); setQuery(''); }}>&times;</button>
        </div>
      ) : (
        <div className="search-input-wrap">
          <input 
            type="text" 
            placeholder="Digite o nome..." 
            value={query} 
            onChange={e => setQuery(e.target.value)}
          />
          {searching && <span className="searching-spin">⏳</span>}
          {results.length > 0 && (
            <ul className="search-results">
              {results.map(r => (
                <li key={r.id} onClick={() => onChange(r)}>
                  <strong>[{r.id}]</strong> {r.nome} {r.apelido} {r.data_nascimento && `(* ${r.data_nascimento})`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function MergeTreeVisualizer({ person }) {
  const hasParents = person.pai_nome || person.mae_nome;
  const hasChildren = person.filhos && person.filhos.trim() !== '';
  const filhosList = hasChildren ? person.filhos.split(',').slice(0, 4) : [];

  return (
    <div className="mini-tree-wrapper">
      {/* Pais */}
      <div className="tree-parents">
        {hasParents ? (
          <>
            <div className="tree-node">{person.pai_nome || 'Pai Incóg.'}</div>
            <div className="tree-node">{person.mae_nome || 'Mãe Incóg.'}</div>
          </>
        ) : (
          <div className="tree-node empty">Pais Desconhecidos</div>
        )}
      </div>

      {/* Alvo e Cônjuge */}
      <div className="tree-central-row">
         <div className={`tree-base-person ${hasChildren ? 'has-children' : ''}`}>
            {person.nome} {person.apelido}
         </div>
         {person.conjuge_nome && (
            <>
               <div className="tree-spouse-connector"></div>
               <div className="tree-spouse">{person.conjuge_nome}</div>
            </>
         )}
      </div>

      {/* Filhos (max 4 exibições textuais) */}
      {hasChildren && (
        <div className="tree-children">
           {filhosList.map((f, idx) => (
             <div key={idx} className="tree-child-node">{f.trim()}</div>
           ))}
           {person.filhos.split(',').length > 4 && (
             <div className="tree-child-node">+{person.filhos.split(',').length - 4} mais...</div>
           )}
        </div>
      )}
    </div>
  );
}
