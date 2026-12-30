import {Router} from "express";
import {auth, login, logout, ping, senhaHash} from "./controller/user-controller.js";
import { memberPost, memberGet, memberDelete, memberUpdate } from "./controller/members-controller.js";
import { authMiddleware } from "./middlewares/auth.js";
import { deleteLancamento, getLancamentos, lancamentos } from "./controller/finance-controller.js";

export const router = Router();

//rota de usuario
router.get("/ping", ping);
router.post("/login", login);
router.get("/me",authMiddleware, auth);
router.post("/logout",authMiddleware, logout);

//rota de membros
router.post("/cadasHash", senhaHash);
router.post("/cadastro",authMiddleware, memberPost);
router.get("/busca", authMiddleware, memberGet);
router.delete("/delete/:id", authMiddleware, memberDelete);
router.put("/editar/:id", authMiddleware, memberUpdate);

//rotas de gestão financeira
router.post("/postLancamentos", authMiddleware, lancamentos);
router.get("/getLancamentos", authMiddleware, getLancamentos);
router.delete("/deleteLancamento/:id", authMiddleware, deleteLancamento);