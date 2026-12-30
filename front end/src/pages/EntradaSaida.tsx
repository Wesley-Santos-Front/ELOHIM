import { PageHeader, Shell } from '../components/Shell';
import { UserContext } from '../contexts/UserContext';
import { useContext, useEffect, useState, useCallback, FormEvent } from 'react';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL;

interface Transacao {
  id: string | number;
  tipo: 'ENTRADA' | 'SAIDA';
  descricao: string;
  valor: number | string;
  categoria: string;
  formaPagamento?: string;
  data_lancamento: string;
  observacoes?: string | null;
}

interface ResumoFinanceiro {
  saldoAtual: number;
  totalEntradasMes: number;
  totalSaidasMes: number;
  saldoPeriodo: number;
}

export default function NovaEntradaSaida() {
  const { userLog } = useContext(UserContext);

  // Estados dos dados, resumo e filtros
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [resumo, setResumo] = useState<ResumoFinanceiro>({
    saldoAtual: 0,
    totalEntradasMes: 0,
    totalSaidasMes: 0,
    saldoPeriodo: 0,
  });
  const [busca, setBusca] = useState('');
  const [filtroPeriodo, setFiltroPeriodo] = useState<'mes_atual' | 'todos'>('mes_atual');
  const [loadingLista, setLoadingLista] = useState(false);
  const [loading, setLoading] = useState(false);

  // Estados do formulário de lançamento
  const [tipo, setTipo] = useState<'ENTRADA' | 'SAIDA'>('ENTRADA');
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('Dízimos / Ofertas');
  const [dataLancamento, setDataLancamento] = useState(() => {
    const hoje = new Date();
    return hoje.toISOString().split('T')[0];
  });
  const [observacoes, setObservacoes] = useState('');

  const aplicarMascaraMoeda = (val: string) => {
    const numeros = val.replace(/\D/g, '');
    if (!numeros) return '';
    return (Number(numeros) / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  };

  // 1. Busca transações + resumo já calculados no backend
  const getTransacoes = useCallback(
    async (buscaAtual = busca, periodoAtual = filtroPeriodo) => {
      setLoadingLista(true);
      try {
        const params = new URLSearchParams({
          periodo: periodoAtual,
          page: '1',
          limit: '50',
        });

        if (buscaAtual.trim()) {
          params.set('busca', buscaAtual.trim());
        }

        const response = await fetch(`${API_URL}/getLancamentos?${params.toString()}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Erro ao carregar transações');
        }

        const data = await response.json();
        setTransacoes(Array.isArray(data.lancamentos) ? data.lancamentos : []);

        if (data.resumo) {
          setResumo({
            saldoAtual: Number(data.resumo.saldoAtual ?? 0),
            totalEntradasMes: Number(data.resumo.totalEntradasMes ?? 0),
            totalSaidasMes: Number(data.resumo.totalSaidasMes ?? 0),
            saldoPeriodo: Number(data.resumo.saldoPeriodo ?? 0),
          });
        }
      } catch (error) {
        console.error('Erro no fetch financeiro:', error);
        toast.error('Não foi possível carregar os lançamentos.');
      } finally {
        setLoadingLista(false);
      }
    },
    [busca, filtroPeriodo]
  );

  // Carrega ao trocar período e aplica debounce na busca
  useEffect(() => {
    const timer = setTimeout(() => {
      getTransacoes(busca, filtroPeriodo);
    }, 300);

    return () => clearTimeout(timer);
  }, [busca, filtroPeriodo, getTransacoes]);

  // 2. Submeter novo lançamento
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const valorNumerico = Number(valor.replace(/\D/g, '')) / 100;

    if (!valor || valorNumerico <= 0) {
      toast.error('Insira um valor válido maior que zero.');
      return;
    }

    if (!descricao.trim()) {
      toast.error('Insira uma descrição para o lançamento.');
      return;
    }

    setLoading(true);

    const novoLancamento = {
      tipo,
      valor: valorNumerico,
      descricao: descricao.trim(),
      categoria,
      data_lancamento: dataLancamento,
      observacoes: observacoes.trim() || undefined,
    };

    try {
      const response = await fetch(`${API_URL}/postLancamentos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(novoLancamento),
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Erro ao registrar lançamento');
      }

      toast.success(`${tipo === 'ENTRADA' ? 'Entrada' : 'Saída'} registrada com sucesso!`);

      setValor('');
      setDescricao('');
      setObservacoes('');

      // Atualiza cards e tabela com o estado mais recente do banco
      await getTransacoes(busca, filtroPeriodo);
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'Erro ao conectar com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Remover lançamento
  const handleDelete = async (id: string | number) => {
    if (!confirm('Tem certeza que deseja remover este lançamento?')) return;

    try {
      const response = await fetch(`${API_URL}/deleteLancamento/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.ok) {
        toast.success('Lançamento removido com sucesso!');
        await getTransacoes(busca, filtroPeriodo);
      } else {
        toast.error('Erro ao remover lançamento.');
      }
    } catch (error) {
      toast.error('Erro de conexão ao remover lançamento.');
    }
  };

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

  return (
    <Shell>
      <section className="content">
        <p className="text-white">{userLog?.usuario}</p>

        <PageHeader
          eyebrow="GESTÃO FINANCEIRA"
          title="Nova Entrada / Saída"
          description="Cadastre dízimos, ofertas, doações ou despesas e acompanhe os lançamentos recentes."
        />

        {/* Cards Financeiros vindos do backend */}
        <div className="grid">
          <div className="card">
            <div className="card-label">SALDO ATUAL</div>
            <div className={`card-value ${resumo.saldoAtual >= 0 ? 'text-gold' : 'text-danger'}`}>
              {formatarMoeda(resumo.saldoAtual)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">TOTAL ENTRADAS (MÊS)</div>
            <div className="card-value text-success">
              + {formatarMoeda(resumo.totalEntradasMes)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">TOTAL SAÍDAS (MÊS)</div>
            <div className="card-value text-danger">
              - {formatarMoeda(resumo.totalSaidasMes)}
            </div>
          </div>
        </div>

        <div className="two-col">
          {/* Coluna 1: Formulário */}
          <div className="card">
            <div className="card-head">
              <h2>Novo Lançamento</h2>
            </div>

            <form onSubmit={handleSubmit} className="finance-form">
              <div className="toggle-group">
                <button
                  type="button"
                  className={`toggle-btn btn-entrada ${tipo === 'ENTRADA' ? 'active' : ''}`}
                  onClick={() => setTipo('ENTRADA')}
                >
                  + ENTRADA
                </button>
                <button
                  type="button"
                  className={`toggle-btn btn-saida ${tipo === 'SAIDA' ? 'active' : ''}`}
                  onClick={() => setTipo('SAIDA')}
                >
                  — SAÍDA
                </button>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="valor">VALOR (R$)</label>
                  <input
                    type="text"
                    id="valor"
                    value={valor}
                    onChange={(e) => setValor(aplicarMascaraMoeda(e.target.value))}
                    placeholder="R$ 0,00"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="descricao">DESCRIÇÃO</label>
                  <input
                    type="text"
                    id="descricao"
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Ex: Dízimos e Ofertas - Culto Domingo"
                    required
                  />
                </div>
              </div>

              <div className="form-row-three">
                <div className="form-group">
                  <label htmlFor="categoria">CATEGORIA</label>
                  <select
                    id="categoria"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                  >
                    {tipo === 'ENTRADA' ? (
                      <>
                        <option value="Dízimos / Ofertas">Dízimos / Ofertas</option>
                        <option value="Doações">Doações</option>
                        <option value="Eventos / Cantina">Eventos / Cantina</option>
                        <option value="Missões">Missões</option>
                        <option value="Outras Entradas">Outras Entradas</option>
                      </>
                    ) : (
                      <>
                        <option value="Manutenção do Templo">Manutenção do Templo</option>
                        <option value="Água / Luz / Internet">Água / Luz / Internet</option>
                        <option value="Apoio Social / Cestas">Apoio Social / Cestas</option>
                        <option value="Eventos / Departamentos">Eventos / Departamentos</option>
                        <option value="Missões / Viagens">Missões / Viagens</option>
                        <option value="Outras Despesas">Outras Despesas</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="data">DATA DO LANÇAMENTO</label>
                  <input
                    type="date"
                    id="data"
                    value={dataLancamento}
                    onChange={(e) => setDataLancamento(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="observacoes">OBSERVAÇÕES (OPCIONAL)</label>
                <textarea
                  id="observacoes"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Informações adicionais sobre o movimento..."
                />
              </div>

              <button
                type="submit"
                className={`btn-submit ${tipo === 'ENTRADA' ? 'submit-entrada' : 'submit-saida'}`}
                disabled={loading}
              >
                {loading ? 'Processando...' : `+ REGISTRAR ${tipo}`}
              </button>
            </form>
          </div>

          {/* Coluna 2: Busca & Últimos Lançamentos (compacta) */}
          <div className="card">
            <div className="card-head">
              <h2>Buscar & Últimos Lançamentos</h2>
              <div className="filter-controls">
                <input
                  type="text"
                  placeholder="Buscar por descrição, categoria..."
                  className="search-input"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
                <select
                  value={filtroPeriodo}
                  onChange={(e) =>
                    setFiltroPeriodo(e.target.value as 'mes_atual' | 'todos')
                  }
                  className="period-select"
                >
                  <option value="mes_atual">Este Mês</option>
                  <option value="todos">Todos</option>
                </select>
              </div>
            </div>

            {loadingLista ? (
              <div className="empty">Carregando lançamentos...</div>
            ) : transacoes.length === 0 ? (
              <div className="empty">Nenhum lançamento encontrado.</div>
            ) : (
              <div
                className="table-wrapper"
                style={{ maxHeight: '280px', overflowY: 'auto', overflowX: 'auto' }}
              >
                <table className="pro-table" style={{ fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '6px 8px' }}>DESCRIÇÃO</th>
                      <th style={{ padding: '6px 8px' }}>TIPO</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>VALOR</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>DATA</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>AÇÃO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transacoes.map((item) => (
                      <tr key={item.id}>
                        <td style={{ padding: '6px 8px' }}>
                          <div className="desc-cell">
                            <span className="full-name" style={{ fontSize: '0.84rem' }}>
                              {item.descricao}
                            </span>
                            <span className="sub-detail" style={{ fontSize: '0.72rem' }}>
                              {item.categoria}
                              {item.formaPagamento ? ` • ${item.formaPagamento}` : ''}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '6px 8px' }}>
                          <span
                            className={`badge ${
                              item.tipo === 'ENTRADA' ? 'badge-in' : 'badge-out'
                            }`}
                            style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                          >
                            {item.tipo === 'ENTRADA' ? 'Entrada' : 'Saída'}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '6px 8px',
                            textAlign: 'right',
                            fontWeight: 'bold',
                            whiteSpace: 'nowrap',
                          }}
                          className={item.tipo === 'ENTRADA' ? 'text-success' : 'text-danger'}
                        >
                          {item.tipo === 'ENTRADA' ? '+' : '-'} {formatarMoeda(item.valor)}
                        </td>
                        <td
                          style={{
                            padding: '6px 8px',
                            textAlign: 'right',
                            opacity: 0.8,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatarData(item.data_lancamento)}
                        </td>
                        <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn-delete"
                            style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                            onClick={() => handleDelete(item.id)}
                          >
                            🗑️
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="table-footer">
              <span>Mostrando {transacoes.length} lançamentos</span>
            </div>
          </div>
        </div>
      </section>
    </Shell>
  );
}