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


function getRangePeriodo(
  periodo?: string,
  mesParam?: string,
  anoParam?: string
) {
  const agora = new Date();
  const anoAtual = agora.getUTCFullYear();
  const mesAtual = agora.getUTCMonth(); // 0-indexed

  const mesNum = Number(mesParam);
  const anoNum = Number(anoParam);

  // Prioridade 1: filtro explícito por mês (ex.: "setembro" -> mes=9)
  if (Number.isInteger(mesNum) && mesNum >= 1 && mesNum <= 12) {
    const y = Number.isInteger(anoNum) && anoNum >= 1900 ? anoNum : anoAtual;
    return {
      gte: new Date(Date.UTC(y, mesNum - 1, 1)),
      lt: new Date(Date.UTC(y, mesNum, 1)),
    };
  }

  const p = String(periodo ?? "mes_atual").trim().toLowerCase();

  if (p === "todos") return null;

  if (p === "mes_anterior") {
    return {
      gte: new Date(Date.UTC(anoAtual, mesAtual - 1, 1)),
      lt: new Date(Date.UTC(anoAtual, mesAtual, 1)),
    };
  }

  if (p === "30_dias") {
    const limite = new Date(agora);
    limite.setUTCDate(agora.getUTCDate() - 30);
    return { gte: limite };
  }

  if (p === "ano_atual") {
    return {
      gte: new Date(Date.UTC(anoAtual, 0, 1)),
      lt: new Date(Date.UTC(anoAtual + 1, 0, 1)),
    };
  }

  if (/^\d{4}-\d{2}$/.test(p)) {
    const [y, m] = p.split("-").map(Number);
    return {
      gte: new Date(Date.UTC(y, m - 1, 1)),
      lt: new Date(Date.UTC(y, m, 1)),
    };
  }

  // Padrão: mes_atual (UTC)
  return {
    gte: new Date(Date.UTC(anoAtual, mesAtual, 1)),
    lt: new Date(Date.UTC(anoAtual, mesAtual + 1, 1)),
  };
}

export const getLancamentos = async (req: Request, res: Response) => {
  try {
    const periodo = String(req.query.periodo ?? "mes_atual");
    const mes = req.query.mes ? String(req.query.mes) : undefined;
    const ano = req.query.ano ? String(req.query.ano) : undefined;
    const tipo = String(req.query.tipo ?? "").trim().toUpperCase();
    const categoria = String(req.query.categoria ?? "").trim();
    const busca = String(req.query.busca ?? "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(1000, Math.max(1, Number(req.query.limit) || 20));

    const rangeData = getRangePeriodo(periodo, mes, ano);

    const wherePeriodo: any = {
      ...(rangeData ? { data_lancamento: rangeData } : {}),
    };

    const whereLista: any = {
      ...wherePeriodo,
      ...(tipo === "ENTRADA" || tipo === "SAIDA" ? { tipo } : {}),
      ...(categoria && categoria !== "TODAS" ? { categoria } : {}),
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

    const [lancamentos, totalItens, totaisPorTipo, saldoGeral, porCategoria] =
      await Promise.all([
        prisma.lancament.findMany({
          where: whereLista,
          orderBy: [{ data_lancamento: "desc" }, { id: "desc" }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.lancament.count({ where: whereLista }),
        prisma.lancament.groupBy({
          by: ["tipo"],
          where: whereLista,
          _sum: { valor: true },
        }),
        prisma.lancament.groupBy({
          by: ["tipo"],
          _sum: { valor: true },
        }),
        prisma.lancament.groupBy({
          by: ["categoria", "tipo"],
          where: whereLista,
          _sum: { valor: true },
        }),
      ]);

    const somaLista = (t: "ENTRADA" | "SAIDA") =>
      Number(totaisPorTipo.find((r) => r.tipo === t)?._sum.valor ?? 0);

    const somaGeral = (t: "ENTRADA" | "SAIDA") =>
      Number(saldoGeral.find((r) => r.tipo === t)?._sum.valor ?? 0);

    const totalEntradas = somaLista("ENTRADA");
    const totalSaidas = somaLista("SAIDA");
    const saldoPeriodo = totalEntradas - totalSaidas;
    const saldoAtual = somaGeral("ENTRADA") - somaGeral("SAIDA");

    const resumoCategorias = porCategoria
      .map((r) => ({
        nome: r.categoria,
        tipo: r.tipo,
        total: Number(r._sum.valor ?? 0),
      }))
      .sort((a, b) => b.total - a.total);

    res.status(200).json({
      lancamentos,
      resumoCategorias,
      paginacao: {
        page,
        limit,
        totalItens,
        totalPaginas: Math.max(1, Math.ceil(totalItens / limit)),
      },
      resumo: {
        saldoAtual,
        totalEntradasMes: totalEntradas,
        totalSaidasMes: totalSaidas,
        totalEntradas,
        totalSaidas,
        saldoPeriodo,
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