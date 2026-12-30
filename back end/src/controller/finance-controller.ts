import type { Request, Response } from "express";
import { prisma } from "../db.js";

export const lancamentos = async (req: Request, res: Response) => {
  try {
    const {
      tipo,
      valor,
      descricao,
      categoria,
      data_lancamento,
      observacoes,
      usuario_id
    } = req.body;

    const valorNum = Number(valor);
    const usuarioIdNum = Number(usuario_id);

    if (
      !tipo ||
      !Number.isFinite(valorNum) ||
      valorNum <= 0 ||
      !descricao?.trim() ||
      !categoria?.trim() ||
      !data_lancamento ||
      !Number.isInteger(usuarioIdNum) ||
      usuarioIdNum <= 0
    ) {
      res.status(400).json({
        message: "Todas as informações obrigatórias são exigidas!"
      });
      return;
    }

    const dataObj = /^\d{4}-\d{2}-\d{2}$/.test(String(data_lancamento).trim())
      ? new Date(`${String(data_lancamento).trim()}T12:00:00.000Z`)
      : new Date(data_lancamento);

    const novoLancamento = await prisma.lancamentos.create({
      data: {
        tipo: String(tipo).trim().toUpperCase(),
        valor: valorNum,
        descricao: descricao.trim().toUpperCase(),
        categoria: categoria.trim(),
        data_lancamento: dataObj,
        observacoes: observacoes?.trim().toUpperCase() || null,
        usuario_id: usuarioIdNum,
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
export const getLancamentos = async (req: Request, res: Response) => {

}

//função que realiza o calculo dos valores
export const calcValores = async (req: Request, res: Response) => {


}