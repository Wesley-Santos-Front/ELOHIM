import type { Request, Response } from "express";
import { prisma } from "../db.js";
import jwt from "jsonwebtoken";
import bscrypt from "bcrypt";
import { use } from "react";

// Função de login
export const login = async (req: Request, res: Response) => {
  try {
    const { user, password } = req.body;

    // Verifica se o utilizador preencheu os campos
    if (!user || !password) {
      return res.status(400).json({ message: "Usuário e senha obrigatórios!" });
    }

    const usuario = await prisma.usuario.findFirst({
      where: { usuario: user },
    });

    if (!usuario) {
      return res.status(401).json({ message: "Usuário e/ou senha inválidos!" });
    }

    // Corrigido: bcrypt (sem 's') e usuario.senha (objeto do Prisma)
    const match = await bscrypt.compare(password, usuario.senha);
    if (!match) {
      return res.status(401).json({ message: "Usuário e/ou senha inválidos!" });
    }

    const usuarioVer = {
      usuario: usuario.usuario,
    };

    if (!process.env.JWT_SECRET) {
      return res
        .status(500)
        .json({ message: "Erro de configuração no servidor (JWT_SECRET ausente)." });
    }

    const token = jwt.sign(usuarioVer, process.env.JWT_SECRET, {
      expiresIn: "5h",
    });

    // Definição do cookie necessária para funcionamento Cross-Site (Vercel -> Render)
    res.cookie("usuario", token, {
      maxAge: 18000000, // 5 horas
      httpOnly: true,
      secure: true,     // Obriga utilização de HTTPS
      sameSite: "none", // Permite o envio entre domínios diferentes
    });

    return res.status(200).json(usuarioVer);
  } catch (error) {
    console.error("Erro no login:", error);
    return res
      .status(500)
      .json({ message: "Erro no servidor, tente novamente mais tarde!" });
  }
};

// Função de autenticação
export const auth = async (req: Request, res: Response) => {
  try {
    const { usuario } = req;
    res.status(200).json(usuario);
  } catch (error) {
    res.status(500).json({ message: "Erro no servidor, tente novamente mais tarde!" });
  }
};

// Função de logout
export const logout = async (req: Request, res: Response) => {
  const { usuario } = req.cookies;

  // Para remover um cookie SameSite=None, as opções devem corresponder às da criação
  res.clearCookie("usuario", {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });

  res.json({ message: "Usuário deslogado" });
};

//função cadastro com hash
export const senhaHash = async (req: Request, res: Response) => {
  try{
  const {
      usuario, senha
    } = req.body;

    // 1. Validação dos campos obrigatórios do controller
    if (!usuario || !senha) {
       return res.status(400).json({
        message: "Nome, e-mail e senha são obrigatórios.",
      });
    }

    //hasheando senha
    const hash = await bscrypt.hash(senha, 10);

    const cadasHash = await prisma.usuario.create({
      data: {
        usuario: usuario,
        senha: hash
      }
    });

    return  res.status(201).json({
      message: "Usuário cadastrado com sucesso!", cadasHash
    });
    }catch(error){
    return res.status(500).json({message: "Erro no servidor!"});
    }
}

//função ping
export const ping = async (req:Request, res: Response) => {
  return res.status(200).json({
    status: "ok",
    message: "pong",
    timestamp: new Date().toISOString(),
  });
}