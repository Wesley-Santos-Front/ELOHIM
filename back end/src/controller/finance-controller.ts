import type { Request, Response } from "express";
import { prisma } from "../db.js";

//função para lançamentos financeiros
export const lancamentos = async (req: Request, res: Response) => {
  try {
    const {
      tipo,
      valor,
      descricao,
      categoria,
      data_lancamento,
      observacoes
    } = req.body;

    const valorNum = Number(valor);

    if (
      !tipo ||
      !Number.isFinite(valorNum) ||
      valorNum <= 0 ||
      !descricao?.trim() ||
      !categoria?.trim() ||
      !data_lancamento 
    ) {
      res.status(400).json({
        message: "Todas as informações obrigatórias são exigidas!"
      });
      return;
    }

    const dataObj = /^\d{4}-\d{2}-\d{2}$/.test(String(data_lancamento).trim())
      ? new Date(`${String(data_lancamento).trim()}T12:00:00.000Z`)
      : new Date(data_lancamento);

    const novoLancamento = await prisma.lancament.create({
      data: {
        tipo: String(tipo).trim().toUpperCase(),
        valor: valorNum,
        descricao: descricao.trim().toUpperCase(),
        categoria: categoria.trim(),
        data_lancamento: dataObj,
        observacoes: observacoes,
      }
    });

    res.status(201).json({
      message: "Lançamento realizado com sucesso!",
      lancamento: novoLancamento
    });

    return;

  } catch (error: any) {
    console.error("Erro ao realizar o lançamento:", error);

    res.status(500).json({
      message: "Erro no servidor, tente mais tarde!"
    });

    return;
  }
};


//função que busca os lançamentos
function getRangePeriodo(periodo?: string) {
  const agora = new Date();
  const ano = agora.getUTCFullYear();
  const mes = agora.getUTCMonth(); // 0-indexed

  if (periodo === "todos") return null;

  if (periodo === "mes_anterior") {
    return {
      gte: new Date(Date.UTC(ano, mes - 1, 1)),
      lt: new Date(Date.UTC(ano, mes, 1)),
    };
  }

  if (periodo && /^\d{4}-\d{2}$/.test(periodo)) {
    const [y, m] = periodo.split("-").map(Number);
    return {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lt: new Date(Date.UTC(y, m, 1)),
    };
  }

  // Padrão: Este Mês (UTC)
  return {
    gte: new Date(Date.UTC(ano, mes, 1)),
    lt: new Date(Date.UTC(ano, mes + 1, 1)),
  };
}

export const getLancamentos = async (req: Request, res: Response) => {
  try {
    const periodo = String(req.query.periodo ?? "mes_atual");
    const tipo = String(req.query.tipo ?? "").trim().toUpperCase();
    const busca = String(req.query.busca ?? "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const rangeData = getRangePeriodo(periodo);

    // Base do período (usada nos cards do mês para não zerar entradas/saídas ao filtrar só a lista)
    const wherePeriodo: any = {
      ...(rangeData ? { data_lancamento: rangeData } : {}),
    };

    // Filtro da lista (inclui tipo e busca textual)
    const whereLista: any = {
      ...wherePeriodo,
      ...(tipo === "ENTRADA" || tipo === "SAIDA" ? { tipo } : {}),
      ...(busca
        ? {
            OR: [
              { descricao: { contains: busca, mode: "insensitive" } },
              { categoria: { contains: busca, mode: "insensitive" } },
              { observacoes: { contains: busca, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [lancamentos, totalItens, totaisPorTipo, saldoGeral] = await Promise.all([
      prisma.lancament.findMany({
        where: whereLista,
        orderBy: [{ data_lancamento: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.lancament.count({ where: whereLista }),
      prisma.lancament.groupBy({
        by: ["tipo"],
        where: wherePeriodo,
        _sum: { valor: true },
      }),
      prisma.lancament.groupBy({
        by: ["tipo"],
        _sum: { valor: true },
      }),
    ]);

    const somaPeriodo = (t: "ENTRADA" | "SAIDA") =>
      Number(totaisPorTipo.find((r) => r.tipo === t)?._sum.valor ?? 0);

    const somaGeral = (t: "ENTRADA" | "SAIDA") =>
      Number(saldoGeral.find((r) => r.tipo === t)?._sum.valor ?? 0);

    const totalEntradasMes = somaPeriodo("ENTRADA");
    const totalSaidasMes = somaPeriodo("SAIDA");
    const saldoAtual = somaGeral("ENTRADA") - somaGeral("SAIDA");

    res.status(200).json({
      lancamentos,
      paginacao: {
        page,
        limit,
        totalItens,
        totalPaginas: Math.ceil(totalItens / limit),
      },
      resumo: {
        saldoAtual,
        totalEntradasMes,
        totalSaidasMes,
        saldoPeriodo: totalEntradasMes - totalSaidasMes,
      },
    });
  } catch (error) {
    console.error("Erro ao buscar lançamentos:", error);
    res.status(500).json({ message: "Erro ao buscar lançamentos." });
  }
};

//função para deletar lançamento financeiro
export const deleteLancamento = async (req: Request, res: Response) => {
  try{
    const {id} = req.params;

    if(!id){
      res.status(400).json({message: "Lançamento não encontrado!"});
      return;
    }

    //Convertemos para number 
    const numberId = Number(id);

    const verLanc = await prisma.lancament.findUnique({
      where: {id: numberId
      }
    });
    if(!verLanc){
      res.status(400).json({message: "Lançamento não encontrado!"});
      return;
    }

    //execulta a deleção
    await prisma.lancament.delete({
      where: {id: numberId}
    });

    //retorna resposta de sucesso
    res.status(200).json({message: "Lançamento excluído com sucesso!"});

  }catch(error: any) {
    console.error("Erro ao excluír lançamento: ", error);
    res.status(500).json({message: "Erro no servidor, tente novamente mais tarde!"});
    return;

  }
}