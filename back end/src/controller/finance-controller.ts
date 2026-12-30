import type { Request, Response } from "express";
import {prisma} from "../db.js";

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

    if (
      !tipo ||
      valor === undefined ||
      valor === null ||
      !descricao ||
      !categoria ||
      !data_lancamento ||
      !usuario_id
    ) {
      res.status(400).json({
        message: "Todas as informações obrigatórias são exigidas!"
      });
      return;
    }

    const novoLancamento = await prisma.lancamentos.create({
      data: {
        tipo: tipo.trim(),
        valor: Number(valor),
        descricao: descricao.trim(),
        categoria: categoria.trim(),
        data_lancamento: new Date(data_lancamento),
        observacoes: observacoes?.trim() || null,
        usuario_id: Number(usuario_id),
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