import { PageHeader, Shell } from '../components/Shell';
import { UserContext } from '../contexts/UserContext';
import { useContext, useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_URL = import.meta.env.VITE_API_URL;

interface Transacao {
  id: string | number;
  tipo: 'ENTRADA' | 'SAIDA';
  descricao: string;
  valor: number | string;
  categoria: string;
  data_lancamento: string;
  observacoes?: string | null;
}

interface ResumoExtrato {
  totalEntradas: number;
  totalSaidas: number;
  saldoPeriodo: number;
}

interface CategoriaResumo {
  nome: string;
  tipo: 'ENTRADA' | 'SAIDA';
  total: number;
}

type PeriodoFiltro = 'MES_ATUAL' | '30_DIAS' | 'ANO_ATUAL' | 'TODOS';

const MESES_MAP: Record<string, number> = {
  janeiro: 1,
  jan: 1,
  fevereiro: 2,
  fev: 2,
  marco: 3,
  março: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  maio: 5,
  mai: 5,
  junho: 6,
  jun: 6,
  julho: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  setembro: 9,
  set: 9,
  outubro: 10,
  out: 10,
  novembro: 11,
  nov: 11,
  dezembro: 12,
  dez: 12,
};

function extrairFiltroMes(texto: string): { mes?: number; ano?: number } {
  const limpo = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!limpo) return {};

  // Ex.: "09/2026" ou "9-2026"
  const mesAnoBarra = limpo.match(/^(\d{1,2})[/-](\d{4})$/);
  if (mesAnoBarra) {
    const m = Number(mesAnoBarra[1]);
    if (m >= 1 && m <= 12) return { mes: m, ano: Number(mesAnoBarra[2]) };
  }

  // Ex.: "2026-09"
  const anoMes = limpo.match(/^(\d{4})[/-](\d{1,2})$/);
  if (anoMes) {
    const m = Number(anoMes[2]);
    if (m >= 1 && m <= 12) return { mes: m, ano: Number(anoMes[1]) };
  }

  // Ex.: "setembro" ou "setembro 2026"
  const partes = limpo.split(/\s+/);
  for (const parte of partes) {
    if (MESES_MAP[parte]) {
      const anoMatch = limpo.match(/\b(19|20)\d{2}\b/);
      return {
        mes: MESES_MAP[parte],
        ano: anoMatch ? Number(anoMatch[0]) : undefined,
      };
    }
  }

  return {};
}

export default function ExtratoFluxo() {
  const { userLog } = useContext(UserContext);

  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [resumo, setResumo] = useState<ResumoExtrato>({
    totalEntradas: 0,
    totalSaidas: 0,
    saldoPeriodo: 0,
  });
  const [categoriasApi, setCategoriasApi] = useState<CategoriaResumo[] | null>(null);
  const [categoriasOpcoes, setCategoriasOpcoes] = useState<string[]>([]);
  const [totalItens, setTotalItens] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [loading, setLoading] = useState(true);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'ENTRADA' | 'SAIDA'>('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('MES_ATUAL');

  const [paginaAtual, setPaginaAtual] = useState(1);
  const itensPorPagina = 6;

  const montarQueryParams = useCallback(
    (page: number, limit: number) => {
      const params = new URLSearchParams({
        periodo,
        page: String(page),
        limit: String(limit),
      });

      if (filtroTipo !== 'TODOS') {
        params.set('tipo', filtroTipo);
      }
      if (filtroCategoria !== 'TODAS') {
        params.set('categoria', filtroCategoria);
      }

      const { mes, ano } = extrairFiltroMes(busca);
      if (mes) {
        params.set('mes', String(mes));
        if (ano) params.set('ano', String(ano));
      } else if (busca.trim()) {
        params.set('busca', busca.trim());
      }

      return params;
    },
    [busca, filtroTipo, filtroCategoria, periodo]
  );

  const getTransacoes = useCallback(async () => {
    setLoading(true);
    try {
      const params = montarQueryParams(paginaAtual, itensPorPagina);

      const response = await fetch(`${API_URL}/getLancamentos?${params.toString()}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Erro ao carregar dados do extrato');
      }

      const data = await response.json();
      let lista: Transacao[] = Array.isArray(data.lancamentos)
        ? data.lancamentos
        : Array.isArray(data)
          ? data
          : [];

      // Garantia local caso o backend ainda não trate `mes` na query
      const { mes, ano } = extrairFiltroMes(busca);
      if (mes) {
        lista = lista.filter((item) => {
          const d = new Date(item.data_lancamento);
          if (Number.isNaN(d.getTime())) return false;
          const bateMes = d.getUTCMonth() + 1 === mes;
          const bateAno = ano ? d.getUTCFullYear() === ano : true;
          return bateMes && bateAno;
        });
      }

      setTransacoes(lista);

      const pagTotalItens = Number(data.paginacao?.totalItens ?? lista.length);
      const pagTotalPaginas = Number(
        data.paginacao?.totalPaginas ?? (Math.ceil(pagTotalItens / itensPorPagina) || 1)
      );
      setTotalItens(mes ? lista.length : pagTotalItens);
      setTotalPaginas(mes ? Math.max(1, Math.ceil(lista.length / itensPorPagina)) : Math.max(1, pagTotalPaginas));

      if (Array.isArray(data.categoriasDisponiveis)) {
        setCategoriasOpcoes(data.categoriasDisponiveis);
      } else {
        setCategoriasOpcoes((prev) =>
          Array.from(new Set([...prev, ...lista.map((t) => t.categoria)])).sort()
        );
      }

      if (Array.isArray(data.resumoCategorias)) {
        setCategoriasApi(
          data.resumoCategorias.map((c: any) => ({
            nome: String(c.nome ?? c.categoria),
            tipo: c.tipo === 'SAIDA' ? 'SAIDA' : 'ENTRADA',
            total: Number(c.total ?? 0),
          }))
        );
      } else {
        setCategoriasApi(null);
      }

      if (data.resumo && !mes) {
        const entradas = Number(
          data.resumo.totalEntradas ?? data.resumo.totalEntradasMes ?? 0
        );
        const saidas = Number(
          data.resumo.totalSaidas ?? data.resumo.totalSaidasMes ?? 0
        );
        const saldo = Number(
          data.resumo.saldoPeriodo ?? data.resumo.saldoAtual ?? entradas - saidas
        );
        setResumo({ totalEntradas: entradas, totalSaidas: saidas, saldoPeriodo: saldo });
      } else {
        const entradas = lista
          .filter((t) => t.tipo === 'ENTRADA')
          .reduce((acc, t) => acc + (Number(t.valor) || 0), 0);
        const saidas = lista
          .filter((t) => t.tipo === 'SAIDA')
          .reduce((acc, t) => acc + (Number(t.valor) || 0), 0);
        setResumo({
          totalEntradas: entradas,
          totalSaidas: saidas,
          saldoPeriodo: entradas - saidas,
        });
      }
    } catch (error) {
      console.error('Erro ao buscar lançamentos:', error);
      toast.error('Não foi possível carregar os lançamentos.');
    } finally {
      setLoading(false);
    }
  }, [montarQueryParams, paginaAtual, busca]);

  useEffect(() => {
    setPaginaAtual(1);
  }, [busca, filtroTipo, filtroCategoria, periodo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      getTransacoes();
    }, 300);

    return () => clearTimeout(timer);
  }, [getTransacoes]);

  const formatarMoeda = (val: number | string) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(Number(val) || 0);

  const formatarData = (dataStr: string) => {
    const data = new Date(dataStr);
    return Number.isNaN(data.getTime())
      ? dataStr
      : data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  };

  const resumoCategoriasLocal = transacoes.reduce(
    (acc: { [key: string]: { total: number; tipo: 'ENTRADA' | 'SAIDA' } }, item) => {
      if (!acc[item.categoria]) {
        acc[item.categoria] = { total: 0, tipo: item.tipo };
      }
      acc[item.categoria].total += Number(item.valor) || 0;
      return acc;
    },
    {}
  );

  const listaCategorias: CategoriaResumo[] =
    categoriasApi ??
    Object.entries(resumoCategoriasLocal)
      .map(([nome, info]) => ({ nome, ...info }))
      .sort((a, b) => b.total - a.total);

  const maiorValorCategoria =
    listaCategorias.length > 0 ? Math.max(...listaCategorias.map((c) => c.total)) : 1;

  const indiceInicial = (paginaAtual - 1) * itensPorPagina;
  const anoAtual = new Date().getFullYear();

  // Gera PDF em duas colunas: Entradas (com total abaixo) e Saídas (valor diminuindo + total abaixo)
  const handleImprimir = async () => {
    setGerandoPdf(true);
    toast.success('Gerando PDF do extrato...');

    try {
      const params = montarQueryParams(1, 1000);
      const response = await fetch(`${API_URL}/getLancamentos?${params.toString()}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      let todosLancamentos: Transacao[] = transacoes;
      if (response.ok) {
        const data = await response.json();
        todosLancamentos = Array.isArray(data.lancamentos) ? data.lancamentos : transacoes;
      }

      const { mes, ano } = extrairFiltroMes(busca);
      if (mes) {
        todosLancamentos = todosLancamentos.filter((item) => {
          const d = new Date(item.data_lancamento);
          if (Number.isNaN(d.getTime())) return false;
          return d.getUTCMonth() + 1 === mes && (ano ? d.getUTCFullYear() === ano : true);
        });
      }

      const entradas = todosLancamentos.filter((t) => t.tipo === 'ENTRADA');
      const saidas = todosLancamentos
        .filter((t) => t.tipo === 'SAIDA')
        .sort((a, b) => (Number(b.valor) || 0) - (Number(a.valor) || 0));

      const totalEntradasPdf = entradas.reduce((acc, t) => acc + (Number(t.valor) || 0), 0);
      const totalSaidasPdf = saidas.reduce((acc, t) => acc + (Number(t.valor) || 0), 0);
      const saldoLiquidoPdf = totalEntradasPdf - totalSaidasPdf;

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 12;
      const colGap = 6;
      const colWidth = (pageWidth - margin * 2 - colGap) / 2;

      doc.setFontSize(15);
      doc.text('Extrato & Fluxo de Caixa', margin, 16);
      doc.setFontSize(9);
      doc.text(
        `Filtro: ${busca.trim() || periodo} | Gerado em: ${new Date().toLocaleDateString('pt-BR')}`,
        margin,
        22
      );

      const linhasEntradas = entradas.map((item) => [
        formatarData(item.data_lancamento),
        item.descricao,
        formatarMoeda(item.valor),
      ]);

      const linhasSaidas = saidas.map((item) => [
        formatarData(item.data_lancamento),
        item.descricao,
        `- ${formatarMoeda(item.valor)}`,
      ]);

      autoTable(doc, {
        startY: 28,
        margin: { left: margin, right: margin + colWidth + colGap },
        tableWidth: colWidth,
        head: [['Data', 'Entradas', 'Valor']],
        body: linhasEntradas.length > 0 ? linhasEntradas : [['-', 'Sem entradas', 'R$ 0,00']],
        foot: [['', 'Total Entradas', formatarMoeda(totalEntradasPdf)]],
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [22, 101, 52] },
        footStyles: { fillColor: [230, 244, 234], textColor: [22, 101, 52], fontStyle: 'bold' },
      });

      autoTable(doc, {
        startY: 28,
        margin: { left: margin + colWidth + colGap, right: margin },
        tableWidth: colWidth,
        head: [['Data', 'Saídas (maior p/ menor)', 'Valor']],
        body: linhasSaidas.length > 0 ? linhasSaidas : [['-', 'Sem saídas', '- R$ 0,00']],
        foot: [['', 'Total Saídas', `- ${formatarMoeda(totalSaidasPdf)}`]],
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [153, 27, 27] },
        footStyles: { fillColor: [254, 226, 226], textColor: [153, 27, 27], fontStyle: 'bold' },
      });

      const finalY = (doc as any).lastAutoTable?.finalY ?? 80;
      doc.setFontSize(11);
      doc.text(`Saldo Líquido: ${formatarMoeda(saldoLiquidoPdf)}`, margin, finalY + 12);

      const nomeArquivo = busca.trim()
        ? `extrato-${busca.trim().toLowerCase().replace(/\s+/g, '-')}.pdf`
        : `extrato-${periodo.toLowerCase()}.pdf`;

      doc.save(nomeArquivo);
    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
      toast.error('Não foi possível gerar o PDF.');
    } finally {
      setGerandoPdf(false);
    }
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

        <div className="grid">
          <div className="card">
            <div className="card-label">ENTRADAS NO PERÍODO</div>
            <div className="card-value text-success">
              + {formatarMoeda(resumo.totalEntradas)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">SAÍDAS NO PERÍODO</div>
            <div className="card-value text-danger">
              - {formatarMoeda(resumo.totalSaidas)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">SALDO DO PERÍODO</div>
            <div className={`card-value ${resumo.saldoPeriodo >= 0 ? 'text-gold' : 'text-danger'}`}>
              {formatarMoeda(resumo.saldoPeriodo)}
            </div>
          </div>
        </div>

        <div className="card filter-card">
          <div className="filter-header">FILTRAR POR</div>
          <div className="filter-row">
            <div className="filter-group flex-2">
              <input
                type="text"
                placeholder="Buscar por mês (ex: setembro), descrição, obs..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="filter-input"
              />
            </div>

            <div className="filter-group">
              <label className="sr-only">Tipo</label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value as 'TODOS' | 'ENTRADA' | 'SAIDA')}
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
                {categoriasOpcoes.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label className="sr-only">Período</label>
              <select
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value as PeriodoFiltro)}
                className="filter-select"
              >
                <option value="MES_ATUAL">Este Mês (Dezembro/{anoAtual})</option>
                <option value="30_DIAS">Últimos 30 Dias</option>
                <option value="ANO_ATUAL">Este Ano ({anoAtual})</option>
                <option value="TODOS">Todo o Histórico</option>
              </select>
            </div>

            <button className="gold-button" onClick={handleImprimir} disabled={gerandoPdf}>
              {gerandoPdf ? 'GERANDO PDF...' : '🖨️ IMPRIMIR EXTRATO'}
            </button>
          </div>
        </div>

        <div className="two-col-uneven">
          <div className="card table-card">
            <div className="card-head">
              <h2>Lançamentos Recentes ({totalItens})</h2>
            </div>

            {loading ? (
              <div className="empty">Carregando lançamentos...</div>
            ) : totalItens === 0 || transacoes.length === 0 ? (
              <div className="empty">
                Nenhum lançamento encontrado para os filtros selecionados.
              </div>
            ) : (
              <>
                <div className="table-wrapper">
                  <table className="pro-table">
                    <thead>
                      <tr>
                        <th>DATA</th>
                        <th>DESCRIÇÃO</th>
                        <th>CATEGORIA</th>
                        <th style={{ textAlign: 'right' }}>VALOR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transacoes.map((item) => (
                        <tr key={item.id}>
                          <td style={{ opacity: 0.8, whiteSpace: 'nowrap' }}>
                            {formatarData(item.data_lancamento)}
                          </td>
                          <td>
                            <div className="desc-cell">
                              <span className="full-name">{item.descricao}</span>
                              {item.observacoes && (
                                <span className="sub-detail">{item.observacoes}</span>
                              )}
                            </div>
                          </td>
                          <td style={{ opacity: 0.8 }}>{item.categoria}</td>
                          <td
                            style={{ textAlign: 'right', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                            className={item.tipo === 'ENTRADA' ? 'text-success' : 'text-danger'}
                          >
                            {item.tipo === 'ENTRADA' ? '+' : '-'} {formatarMoeda(item.valor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pagination-bar">
                  <span>
                    Mostrando {indiceInicial + 1}-{Math.min(indiceInicial + transacoes.length, totalItens)} de{' '}
                    {totalItens} lançamentos • Página {paginaAtual} de {totalPaginas}
                  </span>
                  <div className="pagination-buttons">
                    <button
                      onClick={() => setPaginaAtual((p) => Math.max(p - 1, 1))}
                      disabled={paginaAtual === 1}
                      className="nav-btn"
                    >
                      Anterior
                    </button>
                    <button
                      onClick={() => setPaginaAtual((p) => Math.min(p + 1, totalPaginas))}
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

          <div className="side-cards">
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
                            className={`progress-fill ${
                              c.tipo === 'ENTRADA' ? 'bg-success' : 'bg-danger'
                            }`}
                            style={{ width: `${percentual}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-head">
                <h2>Fluxo de Caixa Consolidado</h2>
              </div>
              <div className="consolidated-list">
                <div className="consolidated-row">
                  <span>Total Entradas</span>
                  <span className="text-success">+ {formatarMoeda(resumo.totalEntradas)}</span>
                </div>
                <div className="consolidated-row">
                  <span>Total Saídas</span>
                  <span className="text-danger">- {formatarMoeda(resumo.totalSaidas)}</span>
                </div>
                <div className="consolidated-divider" />
                <div className="consolidated-row total-row">
                  <span>Saldo Líquido</span>
                  <span className={resumo.saldoPeriodo >= 0 ? 'text-gold' : 'text-danger'}>
                    {formatarMoeda(resumo.saldoPeriodo)}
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