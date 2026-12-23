import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { apiService } from '../services/apiService';
import '../styles/AdminPanel.css'; // Reuse AdminPanel styles

export default function ImportTool() {
  const [data, setData] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [tipoImport, setTipoImport] = useState('batismos'); // 'batismos' | 'casamentos'
  const [reverting, setReverting] = useState(false);
  const [backups, setBackups] = useState([]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const dataBuffer = new Uint8Array(e.target.result);
        const workbook = XLSX.read(dataBuffer, { type: 'array' });
        
        // Grab first sheet
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Convert to Array of Arrays
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
        
        if (rows.length === 0) {
          setError('O ficheiro parece estar vazio.');
          return;
        }

        // Assuming first row is headers
        setHeaders(rows[0]);
        // Filter out completely empty rows from the grid
        const cleanedRows = rows.slice(1).filter(r => r && r.join('').trim() !== '');
        
        setData(cleanedRows);
        setError('');
        setResult(null);
      } catch (err) {
        setError('Erro a analisar Excel: ' + err.message);
      }
    };
    reader.onerror = () => setError('Erro ao ler o ficheiro.');
    reader.readAsArrayBuffer(file);
  };

  const undoImport = async () => {
    if (!window.confirm('🚨 ATENÇÃO: Tem a certeza que deseja DESFAZER a última importação? Esta ação irá APAGAR todas as pessoas geradas pelo importador de casamentos (pessoas sem UUID geradas recentemente).')) return;
    setReverting(true);
    setError('');
    try {
      const res = await apiService.reverterUltimaImportacao();
      setResult({ revertido: res.apagadas });
    } catch (err) {
      setError('Erro ao reverter: ' + err.message);
    } finally {
      setReverting(false);
    }
  };

  const processImport = async () => {
    if (data.length === 0) return;
    if (!window.confirm(`Tem a certeza que deseja processar ${data.length} ${tipoImport}? Esta ação irá inserir e ligar pessoas permanentemente.`)) return;

    setLoading(true);
    setError('');
    try {
      let res;
      if (tipoImport === 'batismos') {
        res = await apiService.importarBatismos(data);
        setResult(res.resultados);
      } else {
        res = await apiService.importarCasamentos(data);
        setResult(res); // O backend de casamentos devolve estatísticas num formato ligeiramente diferente
      }
      setData([]); // clear after finish
    } catch (err) {
      setError('Erro na importação: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const isCasamentos = tipoImport === 'casamentos';

  return (
    <div className="admin-tab-content">
      <div className="admin-tab-toolbar">
        <div>
          <h3>Importador Inteligente Excel</h3>
          <p style={{ fontSize: '14px', color: '#666', marginTop: '4px' }}>
            Faça upload do seu ficheiro <strong>Excel (.xlsx)</strong> de família.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={undoImport}
            disabled={reverting}
            style={{ padding: '8px 12px', background: '#ffecec', color: '#cc0000', border: '1px solid #fcbaba', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' }}
            title="Apaga os casais que foram criados sem UUID durante o último erro de importação"
          >
            {reverting ? 'A reverter...' : '⚠️ Desfazer Última Importação'}
          </button>

          <select 
            className="admin-select" 
            value={tipoImport} 
            onChange={e => {
              setTipoImport(e.target.value);
              setData([]);
              setResult(null);
              setError('');
            }}
            style={{ padding: '8px 12px', fontSize: '14px' }}
          >
            <option value="batismos">🍼 Importar Batismos</option>
            <option value="casamentos">💍 Importar Casamentos</option>
          </select>
        </div>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '13px', color: '#475569' }}>
          <strong>Estrutura exigida para {isCasamentos ? 'Casamentos' : 'Batismos'}:</strong><br/>
          {isCasamentos ? 
            "Ano, Dia, Mês | Noivo, Lugar Noivo | Noiva, Lugar Noiva | Pai Noivo, Lugar Pai Noivo | Mãe Noivo, Lugar Mãe Noivo | Pai Noiva, Lugar Pai Noiva | Mãe Noiva, Lugar Mãe Noiva" 
            : 
            "Ano, Dia, Mês, Nome Criança, Nome Pai, Nat Pai, Nome Mãe, Nat Mãe... (18 colunas no total de avós e padrinhos)"
          }
        </div>
        <input 
          type="file" 
          accept=".xlsx,.xls,.csv" 
          onChange={handleFileUpload} 
          style={{ padding: '10px', background: '#f5f5f5', borderRadius: '6px', border: '1px solid #ddd', width: 'fit-content' }}
        />
      </div>

      {error && <div className="error-msg" style={{ padding: '12px', background: '#ffecec', color: 'red', borderRadius: '6px', marginBottom: '20px' }}>{error}</div>}

      {result && (
        <div style={{ padding: '16px', background: result.wipe ? '#fff5f5' : result.backup ? '#ebf8ff' : result.restore ? '#f0fff4' : '#eefaee', border: `1px solid ${result.wipe ? '#feb2b2' : result.backup ? '#bee3f8' : '#c5e1c5'}`, borderRadius: '6px', marginBottom: '20px' }}>
          <h4>{result.wipe ? '🗑️ Base de Dados Limpa!' : result.backup ? '📦 Backup Criado!' : result.restore ? '♻️ Restauração Concluída!' : '✅ Ação Concluída com Sucesso!'}</h4>
          <ul style={{ marginTop: '10px', marginLeft: '20px' }}>
            {result.backup ? (
              <>
                <li>Ficheiro: <strong style={{ fontFamily: 'monospace' }}>{result.filename}</strong></li>
                <li>Pessoas guardadas: <strong>{result.pessoas}</strong></li>
                <li>Famílias guardadas: <strong>{result.familias}</strong></li>
                <li>Tamanho: <strong>{result.size} MB</strong></li>
              </>
            ) : result.restore ? (
              <>
                <li>Restaurado de: <strong style={{ fontFamily: 'monospace' }}>{result.filename}</strong></li>
                <li>Pessoas restauradas: <strong>{result.pessoas}</strong></li>
                <li>Famílias restauradas: <strong>{result.familias}</strong></li>
              </>
            ) : result.wipe ? (
              <>
                <li>Pessoas apagadas: <strong>{result.pessoas}</strong></li>
                <li>Famílias apagadas: <strong>{result.familias}</strong></li>
                <li style={{ color: '#38a169', marginTop: '8px' }}>A base de dados está vazia e pronta para reimportação.</li>
              </>
            ) : result.revertido !== undefined ? (
              <li>Pessoas limpas/removidas: <strong>{result.revertido}</strong></li>
            ) : isCasamentos ? (
              <>
                <li>Casais (Pais) reutilizados: <strong>{result.casais_reutilizados}</strong></li>
                <li>Pessoas reutilizadas/ligadas: <strong>{result.pessoas_reutilizadas}</strong></li>
                <li>Novas pessoas criadas: <strong>{result.pessoas_criadas}</strong></li>
              </>
            ) : (
              <>
                <li>Batismos Lidos/Processados: <strong>{result.processados}</strong></li>
                <li>Linhas que falharam / Erro DB: <strong>{result.erros}</strong></li>
                {result.irmaos_unidos_avos > 0 && <li>🧬 Irmãos unidos pela regra dos Avós: <strong>{result.irmaos_unidos_avos}</strong></li>}
              </>
            )}
          </ul>
        </div>
      )}

      {data.length > 0 && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <strong>{data.length} Registos Prontos a Importar ({isCasamentos ? 'Casamentos' : 'Batismos'})</strong>
            <button 
              className="admin-btn admin-btn-primary" 
              onClick={processImport} 
              disabled={loading}
            >
              {loading ? 'A injetar na Base de Dados...' : 'Iniciar Processamento Cirúrgico'}
            </button>
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid #eee', borderRadius: '6px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
              <thead style={{ background: '#f9f9f9', borderBottom: '2px solid #ddd' }}>
                <tr>
                  <th style={{ padding: '8px' }}>#</th>
                  <th style={{ padding: '8px' }}>Ano</th>
                  {isCasamentos ? (
                    <>
                      <th style={{ padding: '8px' }}>Noivo</th>
                      <th style={{ padding: '8px' }}>Noiva</th>
                      <th style={{ padding: '8px' }}>Pai Noivo</th>
                      <th style={{ padding: '8px' }}>Mãe Noiva</th>
                    </>
                  ) : (
                    <>
                      <th style={{ padding: '8px' }}>Criança</th>
                      <th style={{ padding: '8px' }}>Pai</th>
                      <th style={{ padding: '8px' }}>Mãe</th>
                      <th style={{ padding: '8px' }}>Local Vida</th>
                      <th style={{ padding: '8px' }}>Avô P.</th>
                      <th style={{ padding: '8px' }}>Avó M.</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 15).map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '8px', color: '#999' }}>{idx + 1}</td>
                    <td style={{ padding: '8px' }}>{row[0]}</td>
                    {isCasamentos ? (
                      <>
                        <td style={{ padding: '8px' }}><strong>{row[3]}</strong></td>
                        <td style={{ padding: '8px' }}><strong>{row[5]}</strong></td>
                        <td style={{ padding: '8px' }}>{row[7]}</td>
                        <td style={{ padding: '8px' }}>{row[13]}</td>
                      </>
                    ) : (
                      <>
                        <td style={{ padding: '8px' }}><strong>{row[3]}</strong></td>
                        <td style={{ padding: '8px' }}>{row[4]}</td>
                        <td style={{ padding: '8px' }}>{row[6]}</td>
                        <td style={{ padding: '8px' }}>{row[8]}</td>
                        <td style={{ padding: '8px' }}>{row[9]}</td>
                        <td style={{ padding: '8px' }}>{row[15]}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.length > 15 && <div style={{ padding: '10px', textAlign: 'center', color: '#666' }}>Mostrando as primeiras 15 linhas como pré-visualização...</div>}
        </div>
      )}
    </div>
  );
}
