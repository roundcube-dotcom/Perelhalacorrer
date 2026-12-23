import React, { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import '../styles/Statistics.css';

// Cores do tema para gráficos
const COLORS = ['#589b67', '#8a68a0', '#e28437', '#d9534f', '#5bc0de', '#f0ad4e'];
const GENDER_COLORS = { 'M': '#5bc0de', 'F': '#e97cd2' }; // Masculino (azul), Feminino (rosa)

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

// Lista de nomes próprios portugueses comuns para distinguir nomes de apelidos
const COMMON_FIRST_NAMES = new Set([
  'MANUEL', 'MARIA', 'JOSÉ', 'JOSE', 'ANTONIO', 'ANTÓNIO', 'FRANCISCO', 'JOÃO', 'JOAO',
  'ANA', 'ROSA', 'JOAQUIM', 'DOMINGOS', 'CUSTÓDIO', 'CUSTODIO', 'TERESA', 'GERTRUDES',
  'MARGARIDA', 'LUÍS', 'LUIS', 'CARLOS', 'PEDRO', 'PAULO', 'FERNANDA', 'HELENA', 'ISABEL',
  'CATARINA', 'CECÍLIA', 'CECILIA', 'TOMÉ', 'TOME', 'TOMÁS', 'TOMAS', 'BERNARDO', 'RICARDO',
  'BRÁS', 'BRAS', 'CAETANO', 'BALTAZAR', 'GASPAR', 'INÁCIO', 'INACIO', 'JACINTO', 'MATIAS',
  'MIGUEL', 'LOURENÇO', 'LOURENCO', 'FILIPE', 'RITA', 'JOSEFA', 'QUITÉRIA', 'QUITERIA',
  'DOMINGAS', 'SEBASTIÃO', 'SEBASTIAO', 'BENTO', 'ANDRÉ', 'ANDRE', 'FELÍCIA', 'FELICIA',
  'LEANDRO', 'GONÇALO', 'GONCALO', 'ANTÓNIA', 'ANTONIA', 'JOANA', 'MARTA', 'CLARA',
  'BEATRIZ', 'LEONOR', 'MATILDE', 'BÁRBARA', 'BARBARA', 'LUÍSA', 'LUISA', 'FRANCISCA',
  'RODRIGO', 'AFONSO', 'DUARTE', 'SIMÃO', 'SIMAO', 'DIOGO', 'NUNO', 'MARTINHO',
  'RAIMUNDO', 'AUGUSTO', 'ALBERTO', 'ALFREDO', 'ERNESTO', 'ARTUR', 'EMÍLIA', 'EMILIA',
  'ADELAIDE', 'AMÉLIA', 'AMELIA', 'CAROLINA', 'ROSÁLIA', 'ROSALIA', 'LAURINDA',
  'ESTÊVÃO', 'ESTEVAO', 'SILVESTRE', 'VALENTIM', 'CLEMENTE', 'GREGÓRIO', 'GREGORIO',
  'VICÊNCIA', 'VICENCIA', 'ALEXANDRE', 'VITORINO', 'APOLINÁRIO', 'APOLINARIO',
  'AGOSTINHO', 'VITORINA', 'FELICIANO', 'FELICIANA', 'INOCÊNCIO', 'INOCENCIO',
  'CUSTÓDIA', 'CUSTODIA', 'JERÓNIMO', 'JERONIMO', 'CIPRIANO', 'CIPRIANA',
  'LÚCIA', 'LUCIA', 'JOSEFINA', 'ANGELINA', 'DEOLINDA', 'CONCEIÇÃO', 'CONCEICAO',
  'ARMINDA', 'PALMIRA', 'OLINDA', 'ALZIRA', 'EUGÉNIA', 'EUGENIA', 'ELVIRA',
  'AVELINO', 'AVELINA', 'ALBINO', 'ALBINA', 'FIRMINO', 'FIRMINA', 'FAUSTINO',
  'FAUSTINA', 'MAXIMIANO', 'MAXIMIANA', 'MARCELINO', 'MARCELINA', 'LAURENTINO',
  'LAURENTINA', 'BERNARDINO', 'BERNARDINA'
]);

/**
 * Parsear uma data (string) e extrair year e month.
 * Devolve { year, month } ou null se inválido.
 */
function parseDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + (dateStr.includes('T') ? '' : 'T12:00:00'));
  if (isNaN(d)) return null;
  return { year: d.getFullYear(), month: d.getMonth() }; // month 0-indexed
}

/**
 * Determinar o século de um ano (ex: 1750 → 1700)
 */
function centuryOf(year) {
  return Math.floor(year / 100) * 100;
}

/**
 * Etiqueta do século (ex: 1700 → "Séc. XVIII")
 */
function centuryLabel(centuryStart) {
  const num = centuryStart / 100 + 1;
  const romans = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
  return `Séc. ${romans[num] || num}`;
}

/**
 * Extrair o primeiro nome de uma pessoa.
 */
function extractFirstName(person) {
  const name = (person.name || '').trim();
  if (!name) return null;
  const first = name.split(/\s+/)[0].toUpperCase();
  return first.length > 2 ? first : null;
}

/**
 * Extrair o apelido real de uma pessoa.
 * - Se `surname` existe e não é vazio → é o apelido
 * - Se `surname` é vazio e o nome tem 2+ palavras, a última é apelido
 *   MAS se essa última palavra é um nome próprio comum → sem apelido
 * - Se só tem 1 palavra → sem apelido
 */
function extractSurname(person) {
  // 1. Se tem campo apelido definido, verificar se é válido
  if (person.surname && person.surname.trim()) {
    const surnameUpper = person.surname.trim().toUpperCase();
    // Verificar se o "apelido" é na verdade um nome próprio comum
    if (COMMON_FIRST_NAMES.has(surnameUpper)) return null;
    return surnameUpper.length > 2 ? surnameUpper : null;
  }
  
  // 2. Sem campo apelido — verificar o nome completo
  const name = (person.name || '').trim();
  if (!name) return null;
  
  const parts = name.split(/\s+/);
  if (parts.length <= 1) return null; // Só um nome → sem apelido
  
  const lastWord = parts[parts.length - 1].toUpperCase();
  
  // Se a última palavra é um nome próprio → sem apelido
  if (COMMON_FIRST_NAMES.has(lastWord)) return null;
  
  return lastWord.length > 2 ? lastWord : null;
}

/**
 * Componente de filtro por Século e Mês para cada cartão
 */
function CardFilters({ century, setCentury, month, setMonth, availableCenturies }) {
  return (
    <div className="stat-card-filters">
      <select 
        className="stat-filter-select" 
        value={century} 
        onChange={e => setCentury(e.target.value)}
      >
        <option value="">Todos os séculos</option>
        {availableCenturies.map(c => (
          <option key={c} value={c}>{centuryLabel(c)}</option>
        ))}
      </select>
      <select 
        className="stat-filter-select" 
        value={month} 
        onChange={e => setMonth(e.target.value)}
      >
        <option value="">Todos os meses</option>
        {MONTH_NAMES.map((m, i) => (
          <option key={i} value={i}>{m}</option>
        ))}
      </select>
    </div>
  );
}


export default function Statistics({ people, relationships }) {
  // Filtros por cartão: cada cartão tem o seu próprio state de century/month
  const [timelineCentury, setTimelineCentury] = useState('');
  const [timelineMonth, setTimelineMonth] = useState('');
  const [seasonCentury, setSeasonCentury] = useState('');
  const [seasonMonth, setSeasonMonth] = useState('');
  const [lifeExpCentury, setLifeExpCentury] = useState('');
  const [lifeExpMonth, setLifeExpMonth] = useState('');
  const [namesCentury, setNamesCentury] = useState('');
  const [namesMonth, setNamesMonth] = useState('');
  const [surnamesCentury, setSurnamesCentury] = useState('');
  const [surnamesMonth, setSurnamesMonth] = useState('');
  const [genderCentury, setGenderCentury] = useState('');
  const [genderMonth, setGenderMonth] = useState('');
  const [placesCentury, setPlacesCentury] = useState('');
  const [placesMonth, setPlacesMonth] = useState('');

  // Estados de Agrupamento (mantidos do original)
  const [timelineGrouping, setTimelineGrouping] = useState('decade');
  const [lifeExpGrouping, setLifeExpGrouping] = useState('century');
  const [seasonalityGrouping, setSeasonalityGrouping] = useState('month');

  // Séculos disponíveis (calculados a partir dos dados)
  const availableCenturies = useMemo(() => {
    const centuries = new Set();
    people.forEach(p => {
      const bd = parseDate(p.birthDate);
      const dd = parseDate(p.deathDate);
      if (bd && bd.year >= 1500) centuries.add(centuryOf(bd.year));
      if (dd && dd.year >= 1500) centuries.add(centuryOf(dd.year));
    });
    return Array.from(centuries).sort((a, b) => a - b);
  }, [people]);

  // Helper de filtragem que cada cartão usa
  function filterPeople(centuryStr, monthStr) {
    const century = centuryStr !== '' ? parseInt(centuryStr) : null;
    const month = monthStr !== '' ? parseInt(monthStr) : null;

    return people.filter(p => {
      const bd = parseDate(p.birthDate);
      const dd = parseDate(p.deathDate);

      // Filtro de século: a pessoa "pertence" ao século se nasceu ou morreu nele
      if (century !== null) {
        const bCentury = bd ? centuryOf(bd.year) : null;
        const dCentury = dd ? centuryOf(dd.year) : null;
        if (bCentury !== century && dCentury !== century) return false;
      }

      // Filtro de mês: nasceu nesse mês
      if (month !== null) {
        if (!bd || bd.month !== month) return false;
      }

      return true;
    });
  }

  // KPI Gerais (sem filtros — mostram totais)
  const kpis = useMemo(() => {
    let totalPessoas = people.length;
    let totalHomens = 0;
    let totalMulheres = 0;
    let totalCasamentos = relationships.filter(r => r.type === 'spouse' || r.type === 'casado').length;
    let totalAgeAtDeath = 0;
    let deathCountWithAge = 0;

    people.forEach(p => {
      if (p.gender === 'M') totalHomens++;
      else if (p.gender === 'F') totalMulheres++;

      if (p.deathDate && p.birthDate) {
        const bDate = new Date(p.birthDate + (p.birthDate.includes('T') ? '' : 'T12:00:00'));
        const dDate = new Date(p.deathDate + (p.deathDate.includes('T') ? '' : 'T12:00:00'));
        if (!isNaN(bDate) && !isNaN(dDate)) {
          let age = dDate.getFullYear() - bDate.getFullYear();
          const m = dDate.getMonth() - bDate.getMonth();
          if (m < 0 || (m === 0 && dDate.getDate() < bDate.getDate())) age--;
          if (age >= 0 && age < 120) {
            totalAgeAtDeath += age;
            deathCountWithAge++;
          }
        }
      }
    });

    return {
      totalPessoas, totalHomens, totalMulheres, totalCasamentos,
      mediaIdadeFalecimento: deathCountWithAge > 0 ? Math.round(totalAgeAtDeath / deathCountWithAge) : 0,
      percentagemMulheres: Math.round((totalMulheres / (totalMulheres + totalHomens)) * 100 || 0)
    };
  }, [people, relationships]);

  // Evolução (Nascimentos vs Óbitos) — com filtros
  const timelineData = useMemo(() => {
    const filtered = filterPeople(timelineCentury, timelineMonth);
    const births = {};
    const deaths = {};

    filtered.forEach(p => {
      if (p.birthDate) {
        const d = parseDate(p.birthDate);
        if (d && d.year >= 1500) {
          let key = d.year;
          if (timelineGrouping === 'decade') key = Math.floor(d.year / 10) * 10;
          if (timelineGrouping === 'century') key = centuryOf(d.year);
          births[key] = (births[key] || 0) + 1;
        }
      }
      if (p.deathDate) {
        const d = parseDate(p.deathDate);
        if (d && d.year >= 1500) {
          let key = d.year;
          if (timelineGrouping === 'decade') key = Math.floor(d.year / 10) * 10;
          if (timelineGrouping === 'century') key = centuryOf(d.year);
          deaths[key] = (deaths[key] || 0) + 1;
        }
      }
    });

    const allKeys = new Set([...Object.keys(births), ...Object.keys(deaths)]);
    return Array.from(allKeys)
      .map(k => parseInt(k))
      .filter(k => k >= 1500 && k <= new Date().getFullYear())
      .sort((a, b) => a - b)
      .map(key => ({
        Período: timelineGrouping === 'year' ? `${key}` : `${key}s`,
        Nascimentos: births[key] || 0,
        Óbitos: deaths[key] || 0
      }));
  }, [people, timelineCentury, timelineMonth, timelineGrouping]);

  // Sazonalidade de Nascimentos — com filtros
  const seasonalityData = useMemo(() => {
    const filtered = filterPeople(seasonCentury, seasonMonth);
    if (seasonalityGrouping === 'month') {
      const counts = Array(12).fill(0);
      filtered.forEach(p => {
        if (p.birthDate) {
          const d = parseDate(p.birthDate);
          if (d) counts[d.month]++;
        }
      });
      return counts.map((count, i) => ({ Período: MONTH_SHORT[i], Nascimentos: count }));
    } else {
      const counts = Array(31).fill(0);
      filtered.forEach(p => {
        if (p.birthDate) {
          const d = new Date(p.birthDate + (p.birthDate.includes('T') ? '' : 'T12:00:00'));
          if (!isNaN(d)) counts[d.getDate() - 1]++;
        }
      });
      return counts.map((count, i) => ({ Período: `Dia ${i + 1}`, Nascimentos: count }));
    }
  }, [people, seasonCentury, seasonMonth, seasonalityGrouping]);

  // Esperança Média de Vida — com filtros
  const lifeExpectancyData = useMemo(() => {
    const filtered = filterPeople(lifeExpCentury, lifeExpMonth);
    const exp = {};
    filtered.forEach(p => {
      if (p.deathDate && p.birthDate) {
        const bDate = new Date(p.birthDate + (p.birthDate.includes('T') ? '' : 'T12:00:00'));
        const dDate = new Date(p.deathDate + (p.deathDate.includes('T') ? '' : 'T12:00:00'));
        if (!isNaN(bDate) && !isNaN(dDate)) {
          let age = dDate.getFullYear() - bDate.getFullYear();
          const m = dDate.getMonth() - bDate.getMonth();
          if (m < 0 || (m === 0 && dDate.getDate() < bDate.getDate())) age--;
          
          if (age >= 0 && age < 120) {
            const year = dDate.getFullYear();
            let key = year;
            if (lifeExpGrouping === 'decade') key = Math.floor(year / 10) * 10;
            if (lifeExpGrouping === 'century') key = centuryOf(year);
            
            if (!exp[key]) exp[key] = { sum: 0, count: 0 };
            exp[key].sum += age;
            exp[key].count++;
          }
        }
      }
    });

    return Object.keys(exp)
      .map(k => parseInt(k))
      .sort((a, b) => a - b)
      .map(key => ({
        Período: lifeExpGrouping === 'year' ? `${key}` : `${key}s`,
        'Média de Idade': Math.round(exp[key].sum / exp[key].count)
      }));
  }, [people, lifeExpCentury, lifeExpMonth, lifeExpGrouping]);

  // Top Nomes Próprios — com filtros + corrigido: só primeiro nome
  const topNames = useMemo(() => {
    const filtered = filterPeople(namesCentury, namesMonth);
    const names = {};
    filtered.forEach(p => {
      const first = extractFirstName(p);
      if (first) names[first] = (names[first] || 0) + 1;
    });
    return Object.entries(names)
      .map(([name, count]) => ({ Nome: name, Registos: count }))
      .sort((a, b) => b.Registos - a.Registos)
      .slice(0, 10);
  }, [people, namesCentury, namesMonth]);

  // Top Apelidos — com filtros + corrigido: exclui nomes próprios
  const topSurnames = useMemo(() => {
    const filtered = filterPeople(surnamesCentury, surnamesMonth);
    const surnames = {};
    filtered.forEach(p => {
      const surname = extractSurname(p);
      if (surname) surnames[surname] = (surnames[surname] || 0) + 1;
    });
    return Object.entries(surnames)
      .map(([name, count]) => ({ Apelido: name, Registos: count }))
      .sort((a, b) => b.Registos - a.Registos)
      .slice(0, 10);
  }, [people, surnamesCentury, surnamesMonth]);

  // Locais de Nascimento — com filtros
  const topBirthPlaces = useMemo(() => {
    const filtered = filterPeople(placesCentury, placesMonth);
    const places = {};
    filtered.forEach(p => {
      if (p.birthPlace) {
        const bp = p.birthPlace.trim();
        if (bp) places[bp] = (places[bp] || 0) + 1;
      }
    });
    return Object.entries(places)
      .map(([name, count]) => ({ Local: name, Registos: count }))
      .sort((a, b) => b.Registos - a.Registos)
      .slice(0, 10);
  }, [people, placesCentury, placesMonth]);

  // Demografia (Género) — com filtros
  const genderData = useMemo(() => {
    const filtered = filterPeople(genderCentury, genderMonth);
    let homens = 0, mulheres = 0;
    filtered.forEach(p => {
      if (p.gender === 'M') homens++;
      else if (p.gender === 'F') mulheres++;
    });
    return [
      { name: 'Homens', value: homens, color: GENDER_COLORS['M'] },
      { name: 'Mulheres', value: mulheres, color: GENDER_COLORS['F'] }
    ];
  }, [people, genderCentury, genderMonth]);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: '#fff', border: '1px solid #ccc', padding: '10px', borderRadius: '5px' }}>
          <p style={{ margin: 0, fontWeight: 'bold' }}>{label}</p>
          {payload.map((entry, index) => (
            <p key={index} style={{ margin: 0, color: entry.color }}>
              {entry.name}: {entry.value}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="stat-page">
      <div className="stat-header">
        <h1>Painel Analítico</h1>
        <p>Estatísticas demográficas e evolução ao longo do tempo</p>
      </div>

      <div className="stat-kpi-row">
        <div className="stat-kpi-card">
          <div className="stat-kpi-value">{kpis.totalPessoas}</div>
          <div className="stat-kpi-label">Indivíduos Registados</div>
        </div>
        <div className="stat-kpi-card">
          <div className="stat-kpi-value">{kpis.totalCasamentos}</div>
          <div className="stat-kpi-label">Casais/Casamentos</div>
        </div>
        <div className="stat-kpi-card">
          <div className="stat-kpi-value">{kpis.mediaIdadeFalecimento} <span style={{fontSize: '1rem'}}>anos</span></div>
          <div className="stat-kpi-label">Esperança Média de Vida</div>
        </div>
        <div className="stat-kpi-card">
          <div className="stat-kpi-value">{kpis.percentagemMulheres}%</div>
          <div className="stat-kpi-label">Mulheres</div>
        </div>
      </div>

      <div className="stat-charts-grid">
        {/* Nascimentos vs Óbitos */}
        <div className="stat-chart-container full-width">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Evolução Temporal (Nascimentos vs Óbitos)</h2>
            <div className="stat-chart-controls">
              <CardFilters century={timelineCentury} setCentury={setTimelineCentury} month={timelineMonth} setMonth={setTimelineMonth} availableCenturies={availableCenturies} />
              <select className="stat-chart-select" value={timelineGrouping} onChange={e => setTimelineGrouping(e.target.value)}>
                <option value="year">Anual</option>
                <option value="decade">Por Década</option>
                <option value="century">Por Século</option>
              </select>
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="Período" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar dataKey="Nascimentos" fill="#589b67" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Óbitos" fill="#8c8b8b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Sazonalidade dos Nascimentos */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Sazonalidade de Nascimentos</h2>
            <div className="stat-chart-controls">
              <CardFilters century={seasonCentury} setCentury={setSeasonCentury} month={seasonMonth} setMonth={setSeasonMonth} availableCenturies={availableCenturies} />
              <select className="stat-chart-select" value={seasonalityGrouping} onChange={e => setSeasonalityGrouping(e.target.value)}>
                <option value="month">Por Mês</option>
                <option value="day">Por Dia do Mês</option>
              </select>
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seasonalityData} margin={{ top: 20, right: 20, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="Período" />
                <YAxis />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Nascimentos" fill="#e28437" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Esperança Média de Vida */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Esperança Média de Vida</h2>
            <div className="stat-chart-controls">
              <CardFilters century={lifeExpCentury} setCentury={setLifeExpCentury} month={lifeExpMonth} setMonth={setLifeExpMonth} availableCenturies={availableCenturies} />
              <select className="stat-chart-select" value={lifeExpGrouping} onChange={e => setLifeExpGrouping(e.target.value)}>
                <option value="year">Anual</option>
                <option value="decade">Por Década</option>
                <option value="century">Por Século</option>
              </select>
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lifeExpectancyData} margin={{ top: 20, right: 30, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="Período" />
                <YAxis domain={['auto', 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="Média de Idade" stroke="#d9534f" strokeWidth={3} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 10 Nomes */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Top 10 Nomes Próprios</h2>
            <div className="stat-chart-controls">
              <CardFilters century={namesCentury} setCentury={setNamesCentury} month={namesMonth} setMonth={setNamesMonth} availableCenturies={availableCenturies} />
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topNames} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="Nome" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Registos" fill="#5bc0de" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 10 Apelidos */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Top 10 Apelidos de Família</h2>
            <div className="stat-chart-controls">
              <CardFilters century={surnamesCentury} setCentury={setSurnamesCentury} month={surnamesMonth} setMonth={setSurnamesMonth} availableCenturies={availableCenturies} />
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topSurnames} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="Apelido" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Registos" fill="#8a68a0" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Demografia */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Demografia (Género)</h2>
            <div className="stat-chart-controls">
              <CardFilters century={genderCentury} setCentury={setGenderCentury} month={genderMonth} setMonth={setGenderMonth} availableCenturies={availableCenturies} />
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={genderData}
                  cx="50%"
                  cy="50%"
                  labelLine={true}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {genderData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 10 Locais de Nascimento */}
        <div className="stat-chart-container">
          <div className="stat-chart-header">
            <h2 className="stat-chart-title">Top 10 Locais de Nascimento</h2>
            <div className="stat-chart-controls">
              <CardFilters century={placesCentury} setCentury={setPlacesCentury} month={placesMonth} setMonth={setPlacesMonth} availableCenturies={availableCenturies} />
            </div>
          </div>
          <div className="stat-chart-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topBirthPlaces} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="Local" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Registos" fill="#e28437" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </div>
  );
}
