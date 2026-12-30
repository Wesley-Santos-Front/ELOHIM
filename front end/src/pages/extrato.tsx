import { PageHeader, Shell } from '../components/Shell';
import { UserContext } from '../contexts/UserContext';
import { useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL;

interface Transacao {
  id: string | number;
  tipo: 'ENTRADA' | 'SAIDA';
  descricao: string;
  valor: number;
  categoria: string;
  formaPagamento: string;
  data: string;
  observacoes?: string;
}

export default function ExtratoFluxo() {
  const { userLog } = useContext(UserContext);

  // Estados dos dados e carregamento
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados dos filtros
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'ENTRADA' | 'SAIDA'>('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [periodo, setPeriodo] = useState<'MES_ATUAL' | '30_DIAS' | 'ANO_ATUAL' | 'TODOS'>('MES_ATUAL');

  // Paginação
  const [paginaAtual, setPaginaAtual] = useState(1);
  const itensPorPagina = 6;

  // Busca transações no backend
  const getTransacoes = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/financeiro/lancamentos`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Erro ao carregar dados do extrato");
      }

      const data = await response.json();
      setTransacoes(data);
    } catch (error) {
      console.error("Erro ao buscar lançamentos:", error);
      toast.error("Não foi possível carregar os lançamentos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getTransacoes();
  }, []);

  // Resetar página quando os filtros mudam
  useEffect(() => {
    setPaginaAtual(1);
  }, [busca, filtroTipo, filtroCategoria, periodo]);

  // Formatação de Moeda Brasileira
  const formatarMoeda = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(val);
  };

  // Formatação de Data (DD/MM/AAAA)
  const formatarData = (dataStr: string) => {
    const data = new Date(dataStr);
    return data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  };

  // 1. Filtragem dos Lançamentos
  const hoje = new Date();
  const mesAtual = hoje.getMonth();
  const anoAtual = hoje.getFullYear();

  const transacoesFiltradas = transacoes.filter((item) => {
    const dataItem = new Date(item.data);

    // Filtro de Busca por texto
    const termo = busca.toLowerCase();
    const bateBusca =
      item.descricao.toLowerCase().includes(termo) ||
      item.categoria.toLowerCase().includes(termo) ||
      (item.formaPagamento && item.formaPagamento.toLowerCase().includes(termo));

    if (!bateBusca) return false;

    // Filtro por Tipo
    if (filtroTipo !== 'TODOS' && item.tipo !== filtroTipo) return false;

    // Filtro por Categoria
    if (filtroCategoria !== 'TODAS' && item.categoria !== filtroCategoria) return false;

    // Filtro por Período
    if (periodo === 'MES_ATUAL') {
      return dataItem.getMonth() === mesAtual && dataItem.getFullYear() === anoAtual;
    }
    if (periodo === '30_DIAS') {
      const limite30Dias = new Date();
      limite30Dias.setDate(hoje.getDate() - 30);
      return dataItem >= limite30Dias;
    }
    if (periodo === 'ANO_ATUAL') {
      return dataItem.getFullYear() === anoAtual;
    }

    return true;
  });

  // 2. Cálculo dos Totais baseados no período selecionado
  const totalEntradas = transacoesFiltradas
    .filter((t) => t.tipo === 'ENTRADA')
    .reduce((acc, t) => acc + t.valor, 0);

  const totalSaidas = transacoesFiltradas
    .filter((t) => t.tipo === 'SAIDA')
    .reduce((acc, t) => acc + t.valor, 0);

  const saldoPeriodo = totalEntradas - totalSaidas;

  // 3. Paginação
  const totalItens = transacoesFiltradas.length;
  const totalPaginas = Math.ceil(totalItens / itensPorPagina) || 1;
  const indiceInicial = (paginaAtual - 1) * itensPorPagina;
  const transacoesPaginadas = transacoesFiltradas.slice(indiceInicial, indiceInicial + itensPorPagina);

  // 4. Resumo de Categorias (Cálculo dinâmico com barra de progresso)
  const resumoCategorias = transacoesFiltradas.reduce((acc: { [key: string]: { total: number; tipo: 'ENTRADA' | 'SAIDA' } }, item) => {
    if (!acc[item.categoria]) {
      acc[item.categoria] = { total: 0, tipo: item.tipo };
    }
    acc[item.categoria].total += item.valor;
    return acc;
  }, {});

  const listaCategorias = Object.entries(resumoCategorias)
    .map(([nome, info]) => ({ nome, ...info }))
    .sort((a, b) => b.total - a.total);

  const maiorValorCategoria = listaCategorias.length > 0 ? Math.max(...listaCategorias.map(c => c.total)) : 1;

  // Lista de categorias para o <select>
  const categoriasUnicas = Array.from(new Set(transacoes.map((t) => t.categoria))).sort();

  // Função para Impressão
  const handleImprimir = () => {
    toast.success("Preparando extrato para impressão...");
    window.print();
  };

  return (
    <Shell>
      <section className="content no-print">
        <p className="text-white">{userLog?.usuario}</p>

        <PageHeader
          eyebrow="GESTÃO FINANCEIRA"
          title="Extrato & Fluxo"
          description="Consulte lançamentos históricos, dízimos, ofertas, despesas ministeriais e fluxo de caixa."
        />

        {/* Três Cards no Topo */}
        <div className="grid">
          <div className="card">
            <div className="card-label">ENTRADAS NO PERÍODO</div>
            <div className="card-value text-success">
              + {formatarMoeda(totalEntradas)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">SAÍDAS NO PERÍODO</div>
            <div className="card-value text-danger">
              - {formatarMoeda(totalSaidas)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">SALDO DO PERÍODO</div>
            <div className={`card-value ${saldoPeriodo >= 0 ? 'text-gold' : 'text-danger'}`}>
              {formatarMoeda(saldoPeriodo)}
            </div>
          </div>
        </div>

        {/* Barra de Filtros */}
        <div className="card filter-card">
          <div className="filter-header">FILTRAR POR</div>
          <div className="filter-row">
            <div className="filter-group flex-2">
              <input
                type="text"
                placeholder="Buscar por descrição, obs..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="filter-input"
              />
            </div>

            <div className="filter-group">
              <label className="sr-only">Tipo</label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as any)}
                className="filter-select"
              >
                <option value="TODOS">Todos os lançamentos</option>
                <option value="ENTRADA">Entradas</option>
                <option value="SAIDA">Saídas</option>
              </select>
            </div>

            <div className="filter-group">
              <label className="sr-only">Categoria</label>
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="filter-select"
              >
                <option value="TODAS">Todas as categorias</option>
                {categoriasUnicas.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label className="sr-only">Período</label>
              <select
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value as any)}
                className="filter-select"
              >
                <option value="MES_ATUAL">Este Mês (Dezembro/2026)</option>
                <option value="30_DIAS">Últimos 30 Dias</option>
                <option value="ANO_ATUAL">Este Ano ({anoAtual})</option>
                <option value="TODOS">Todo o Histórico</option>
              </select>
            </div>

            <button className="gold-button" onClick={handleImprimir}>
              🖨️ IMPRIMIR EXTRATO
            </button>
          </div>
        </div>

        {/* Conteúdo Principal em Duas Colunas */}
        <div className="two-col-uneven">
          {/* Coluna Esquerda: Tabela de Lançamentos */}
          <div className="card table-card">
            <div className="card-head">
              <h2>Lançamentos Recentes ({totalItens})</h2>
            </div>

            {loading ? (
              <div className="empty">Carregando lançamentos...</div>
            ) : totalItens === 0 ? (
              <div className="empty">Nenhum lançamento encontrado para os filtros selecionados.</div>
            ) : (
              <>
                <div className="table-wrapper">
                  <table className="pro-table">
                    <thead>
                      <tr>
                        <th>DATA</th>
                        <th>DESCRIÇÃO</th>
                        <th>CATEGORIA</th>
                        <th>FORMA</th>
                        <th style={{ textAlign: 'right' }}>VALOR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transacoesPaginadas.map((item) => (
                        <tr key={item.id}>
                          <td style={{ opacity: 0.8, whiteSpace: 'nowrap' }}>
                            {formatarData(item.data)}
                          </td>
                          <td>
                            <span className="full-name">{item.descricao}</span>
                          </td>
                          <td style={{ opacity: 0.8 }}>{item.categoria}</td>
                          <td style={{ opacity: 0.7 }}>{item.formaPagamento || 'Pix'}</td>
                          <td
                            style={{ textAlign: 'right', fontWeight: 'bold' }}
                            className={item.tipo === 'ENTRADA' ? 'text-success' : 'text-danger'}
                          >
                            {item.tipo === 'ENTRADA' ? '+' : '-'} {formatarMoeda(item.valor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Paginação */}
                <div className="pagination-bar">
                  <span>
                    Mostrando {indiceInicial + 1}-{Math.min(indiceInicial + itensPorPagina, totalItens)} de {totalItens} lançamentos • Página {paginaAtual} de {totalPaginas}
                  </span>
                  <div className="pagination-buttons">
                    <button
                      onClick={() => setPaginaAtual(p => Math.max(p - 1, 1))}
                      disabled={paginaAtual === 1}
                      className="nav-btn"
                    >
                      Anterior
                    </button>
                    <button
                      onClick={() => setPaginaAtual(p => Math.min(p + 1, totalPaginas))}
                      disabled={paginaAtual === totalPaginas}
                      className="nav-btn"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Coluna Direita: Resumos por Categoria e Consolidado */}
          <div className="side-cards">
            {/* Resumo por Categoria */}
            <div className="card">
              <div className="card-head">
                <h2>Resumo por Categoria</h2>
              </div>
              {listaCategorias.length === 0 ? (
                <div className="empty small">Sem movimentos.</div>
              ) : (
                <div className="categories-list">
                  {listaCategorias.map((c) => {
                    const percentual = Math.min((c.total / maiorValorCategoria) * 100, 100);
                    return (
                      <div className="category-progress-item" key={c.nome}>
                        <div className="category-info">
                          <span>{c.nome}</span>
                          <span className={c.tipo === 'ENTRADA' ? 'text-success' : 'text-danger'}>
                            {formatarMoeda(c.total)}
                          </span>
                        </div>
                        <div className="progress-bg">
                          <div
                            className={`progress-fill ${c.tipo === 'ENTRADA' ? 'bg-success' : 'bg-danger'}`}
                            style={{ width: `${percentual}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fluxo de Caixa Consolidado */}
            <div className="card">
              <div className="card-head">
                <h2>Fluxo de Caixa Consolidado</h2>
              </div>
              <div className="consolidated-list">
                <div className="consolidated-row">
                  <span>Total Entradas</span>
                  <span className="text-success">+ {formatarMoeda(totalEntradas)}</span>
                </div>
                <div className="consolidated-row">
                  <span>Total Saídas</span>
                  <span className="text-danger">- {formatarMoeda(totalSaidas)}</span>
                </div>
                <div className="consolidated-divider" />
                <div className="consolidated-row total-row">
                  <span>Saldo Líquido</span>
                  <span className={saldoPeriodo >= 0 ? 'text-gold' : 'text-danger'}>
                    {formatarMoeda(saldoPeriodo)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Shell>
  );
}