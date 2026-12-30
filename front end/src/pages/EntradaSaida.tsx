import { PageHeader, Shell } from '../components/Shell';
import { UserContext } from '../contexts/UserContext';
import { useContext, useEffect, useState, FormEvent } from 'react';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL;

interface Transacao {
  id: string | number;
  tipo: 'ENTRADA' | 'SAIDA';
  descricao: string;
  valor: number;
  categoria: string;
  formaPagamento?: string;
  data: string;
  observacoes?: string;
}

export default function NovaEntradaSaida() {
  const { userLog } = useContext(UserContext);

  // Estados dos dados e busca
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [busca, setBusca] = useState('');
  const [filtroPeriodo, setFiltroPeriodo] = useState('mes'); // 'mes' | 'todos'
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
  const [formaPagamento, setFormaPagamento] = useState('Pix');
  const [observacoes, setObservacoes] = useState('');

  // 1. Busca transações do backend
  const getTransacoes = async () => {
    try {
      const response = await fetch(`${API_URL}/financeiro/lancamentos`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Erro ao carregar transações");
      }

      const data = await response.json();
      setTransacoes(data);
    } catch (error) {
      console.error("Erro no fetch financeiro:", error);
      // Fallback local caso o endpoint backend ainda não esteja pronto
      // (Remova se preferir apenas exibir o erro)
      console.log("Usando dados simulados temporariamente até endpoint estar ativo.");
    }
  };

  useEffect(() => {
    getTransacoes();
  }, []);

  // 2. Submeter novo lançamento
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!valor || parseFloat(valor.replace(',', '.')) <= 0) {
      toast.error("Insira um valor válido maior que zero.");
      return;
    }

    if (!descricao.trim()) {
      toast.error("Insira uma descrição para o lançamento.");
      return;
    }

    setLoading(true);

    const novoLancamento = {
      tipo,
      valor: parseFloat(valor.replace(',', '.')),
      descricao: descricao.trim(),
      categoria,
      data: new Date(dataLancamento).toISOString(),
      formaPagamento,
      observacoes: observacoes.trim() || undefined,
    };

    try {
      const response = await fetch(`${API_URL}/financeiro/lancamentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(novoLancamento),
        credentials: "include",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao registrar lançamento");
      }

      toast.success(`${tipo === 'ENTRADA' ? 'Entrada' : 'Saída'} registrada com sucesso!`);

      // Limpa campos mantendo a data de hoje e tipo
      setValor('');
      setDescricao('');
      setObservacoes('');
      getTransacoes(); // Recarrega a listagem
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Erro ao conectar com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  // 3. Filtragem de dados para a busca e exibição
  const mesAtual = new Date().getMonth();
  const anoAtual = new Date().getFullYear();

  const transacoesFiltradas = transacoes.filter((item) => {
    // Filtro de Busca por descrição ou categoria
    const matchBusca =
      item.descricao.toLowerCase().includes(busca.toLowerCase()) ||
      item.categoria.toLowerCase().includes(busca.toLowerCase());

    if (!matchBusca) return false;

    // Filtro por Período
    if (filtroPeriodo === 'mes') {
      const dataItem = new Date(item.data);
      return dataItem.getMonth() === mesAtual && dataItem.getFullYear() === anoAtual;
    }

    return true;
  });

  // 4. Cálculo das Métricas dos Cards
  const totalEntradasMes = transacoes
    .filter((item) => {
      const d = new Date(item.data);
      return item.tipo === 'ENTRADA' && d.getMonth() === mesAtual && d.getFullYear() === anoAtual;
    })
    .reduce((sum, item) => sum + item.valor, 0);

  const totalSaidasMes = transacoes
    .filter((item) => {
      const d = new Date(item.data);
      return item.tipo === 'SAIDA' && d.getMonth() === mesAtual && d.getFullYear() === anoAtual;
    })
    .reduce((sum, item) => sum + item.valor, 0);

  const saldoAtual = totalEntradasMes - totalSaidasMes;

  // Formatador de Moeda Brasileira
  const formatarMoeda = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(val);
  };

  // Formatador de Data
  const formatarData = (dataStr: string) => {
    const data = new Date(dataStr);
    return data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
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

        {/* Cards Financeiros no topo */}
        <div className="grid">
          <div className="card">
            <div className="card-label">SALDO ATUAL</div>
            <div className={`card-value ${saldoAtual >= 0 ? 'text-gold' : 'text-danger'}`}>
              {formatarMoeda(saldoAtual)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">TOTAL ENTRADAS (MÊS)</div>
            <div className="card-value text-success">
              + {formatarMoeda(totalEntradasMes)}
            </div>
          </div>
          <div className="card">
            <div className="card-label">TOTAL SAÍDAS (MÊS)</div>
            <div className="card-value text-danger">
              - {formatarMoeda(totalSaidasMes)}
            </div>
          </div>
        </div>

        {/* Layout em duas colunas (Formulário à esquerda, Busca & Lista à direita) */}
        <div className="two-col">
          {/* Coluna 1: Formulário */}
          <div className="card">
            <div className="card-head">
              <h2>Novo Lançamento</h2>
            </div>

            <form onSubmit={handleSubmit} className="finance-form">
              {/* Seletor Tipo: Entrada / Saída */}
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

              {/* Valor e Descrição */}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="valor">VALOR (R$)</label>
                  <input
                    type="text"
                    id="valor"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    placeholder="0,00"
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

              {/* Categoria, Data e Forma de Pagamento */}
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

                <div className="form-group">
                  <label htmlFor="forma">FORMA</label>
                  <select
                    id="forma"
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                  >
                    <option value="Pix">Pix</option>
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="Transferência">Transferência</option>
                    <option value="Cartão">Cartão</option>
                    <option value="Boleto">Boleto</option>
                  </select>
                </div>
              </div>

              {/* Observações */}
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
                {loading ? "Processando..." : `+ REGISTRAR ${tipo}`}
              </button>
            </form>
          </div>

          {/* Coluna 2: Busca & Últimos Lançamentos */}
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
                  onChange={(e) => setFiltroPeriodo(e.target.value)}
                  className="period-select"
                >
                  <option value="mes">Este Mês</option>
                  <option value="todos">Todos</option>
                </select>
              </div>
            </div>

            {transacoesFiltradas.length === 0 ? (
              <div className="empty">Nenhum lançamento encontrado.</div>
            ) : (
              <div className="table-wrapper" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                <table className="pro-table">
                  <thead>
                    <tr>
                      <th>DESCRIÇÃO</th>
                      <th>TIPO</th>
                      <th style={{ textAlign: 'right' }}>VALOR</th>
                      <th style={{ textAlign: 'right' }}>DATA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transacoesFiltradas.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="desc-cell">
                            <span className="full-name">{item.descricao}</span>
                            <span className="sub-detail">{item.categoria} • {item.formaPagamento}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${item.tipo === 'ENTRADA' ? 'badge-in' : 'badge-out'}`}>
                            {item.tipo === 'ENTRADA' ? 'Entrada' : 'Saída'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold' }} className={item.tipo === 'ENTRADA' ? 'text-success' : 'text-danger'}>
                          {item.tipo === 'ENTRADA' ? '+' : '-'} {formatarMoeda(item.valor)}
                        </td>
                        <td style={{ textAlign: 'right', opacity: 0.8 }}>
                          {formatarData(item.data)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="table-footer">
              <span>Mostrando {transacoesFiltradas.length} lançamentos</span>
            </div>
          </div>
        </div>
      </section>
    </Shell>
  );
}