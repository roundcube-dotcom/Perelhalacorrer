import React, { useState } from 'react'
import { apiService } from '../services/apiService'
import '../styles/DataManagement.css'
import ExcelImport from './ExcelImport'
import {
  UserGroupIcon,
  LinkIcon,
  ChartBarIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  ArchiveBoxIcon,
  WrenchIcon,
  ClockIcon,
  InformationCircleIcon,
  LockClosedIcon,
  TableCellsIcon,
} from './Icons'

export default function DataManagement({ peopleCount, relationshipCount, onExport, onImport, onImportExcel, onReloadData }) {
  const [showImportExcel, setShowImportExcel] = useState(false)
  const [isFixing, setIsFixing] = useState(false)
  const [fixResult, setFixResult] = useState(null)

  const handleFixRelationships = async () => {
    setIsFixing(true)
    setFixResult(null)
    try {
      const result = await apiService.fixRelationships()
      if (result.success) {
        const { couples_linked, marriage_data_synced } = result.updates
        setFixResult({ message: `Casais ligados: ${couples_linked}. Dados de casamento sincronizados: ${marriage_data_synced}.` })
      } else {
        setFixResult({ error: result.error || 'Ocorreu um erro desconhecido.' })
      }
    } catch (error) {
      setFixResult({ error: error.message })
    } finally {
      setIsFixing(false)
    }
  }

  if (showImportExcel) {
    return (
      <div className="data-management">
        <div className="management-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <h2><TableCellsIcon className="icon-inline" /> Importar Dados de Excel</h2>
          <button className="btn-secondary" onClick={() => setShowImportExcel(false)}>Voltar</button>
        </div>
        <ExcelImport onReloadData={onReloadData} />
      </div>
    )
  }

  return (
    <div className="data-management">
      <div className="management-header">
        <h2><WrenchIcon className="icon-inline" /> Gestão de Dados</h2>
        <p>Estatísticas gerais e backup da base de dados</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon"><UserGroupIcon className="icon-stat" /></div>
          <div className="stat-info">
            <span className="stat-label">Total de Pessoas</span>
            <span className="stat-value">{peopleCount}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><LinkIcon className="icon-stat" /></div>
          <div className="stat-info">
            <span className="stat-label">Relacionamentos</span>
            <span className="stat-value">{relationshipCount}</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><ChartBarIcon className="icon-stat" /></div>
          <div className="stat-info">
            <span className="stat-label">Estatísticas</span>
            <span className="stat-value">Ativas</span>
          </div>
        </div>
      </div>

      <div className="management-sections">
        <section className="management-section">
          <h3><ArchiveBoxIcon className="icon-inline" /> Backup e Importação</h3>
          <p>Exporte todos os dados para um ficheiro JSON ou importe um backup anterior.</p>
          <div className="action-buttons">
            <button className="btn-primary" onClick={onExport}>
              <ArrowDownTrayIcon className="icon-inline" /> Exportar JSON
            </button>
            <label className="btn-secondary-label">
              <ArrowUpTrayIcon className="icon-inline" /> Importar JSON
              <input 
                type="file" 
                accept="application/json" 
                onChange={(e) => {
                  const file = e.target.files[0]
                  if (file) {
                    const reader = new FileReader()
                    reader.onload = (event) => {
                      const data = JSON.parse(event.target.result)
                      onImport(data)
                    }
                    reader.readAsText(file)
                  }
                }}
                style={{display: 'none'}}
              />
            </label>
            <button className="btn-accent" onClick={() => setShowImportExcel(true)}>
              <TableCellsIcon className="icon-inline" /> Importar Excel (Lista)
            </button>
          </div>
        </section>

        <section className="management-section">
          <h3><WrenchIcon className="icon-inline" /> Correções de Dados</h3>
          <p>Execute rotinas para corrigir inconsistências nos dados, como pais não ligados como casais ou informações de casamento em falta.</p>
          <div className="action-buttons">
            <button className="btn-warning" onClick={handleFixRelationships} disabled={isFixing}>
              {isFixing ? 'A corrigir...' : <><WrenchIcon className="icon-inline" /> Corrigir Dados</>}
            </button>
          </div>
          {fixResult && (
            <div className={`info-box-ios ${fixResult.error ? 'error-box' : ''}`} style={{marginTop: '1rem'}}>
              <p>{fixResult.error ? `Erro: ${fixResult.error}` : `Correção concluída: ${fixResult.message}`}</p>
            </div>
          )}
        </section>

        <section className="management-section">
          <h3><ClockIcon className="icon-inline" /> Histórico de Alterações</h3>
          <div className="info-box-ios">
            <p><InformationCircleIcon className="icon-inline" /> O sistema guarda automaticamente as últimas alterações feitas na base de dados.</p>
          </div>
          <button className="btn-outline" disabled>
            <LockClosedIcon className="icon-inline" /> Ver Logs do Sistema
          </button>
        </section>
      </div>
    </div>
  )
}
