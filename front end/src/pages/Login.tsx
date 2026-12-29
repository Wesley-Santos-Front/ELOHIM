import { FormEvent, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserContext } from '../contexts/UserContext';
import toast from 'react-hot-toast';

// Lê a variável do ambiente do Vite
const API_URL = import.meta.env.VITE_API_URL;

export default function Login() {
  const navigate = useNavigate();
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sucess, setSucess] = useState('');
  const [loadingHash, setLoadingHash] = useState(false);
  const { setUserlog } = useContext(UserContext);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      if (!user.trim() || !password.trim()) {
        setError('Preencha os campos de texto acima');
        return;
      }
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, password }),
        credentials: "include",
      });
      if (response.status === 404) {
        setError("Usuário e/ou senha não encontrado");
        return;
      }
      if (response.status === 400) {
        setError("Preencha os campos de texto acima");
        return;
      }
      if (response.status === 200) {
        setError("");
        setSucess("Usuário logado com sucesso");
        const data = await response.json();
        setUserlog(data);
        toast.success("Usuário logado com sucesso");
        navigate("/painel");
      }
    } catch (error) {
      console.log(error);
      setError("Erro ao conectar com o servidor.");
    }
  }

  // FUNÇÃO TEMPORÁRIA PARA CRIAR USUÁRIO COM HASH
  async function criarUsuarioHash() {
    setError('');
    setSucess('');
    setLoadingHash(true);

    try {
      const response = await fetch(`${API_URL}/cadasHash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario: "MinisElohim",
          senha: "Elohim@2027",
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 201) {
        setSucess(data.message || "Usuário criado com hash com sucesso!");
        toast.success("Usuário MinisElohim criado com sucesso!");
      } else {
        setError(data.message || `Erro ao criar usuário (status ${response.status})`);
        toast.error(data.message || "Erro ao criar usuário");
      }
    } catch (error) {
      console.error("Erro na requisição /cadasHash:", error);
      setError("Erro ao conectar na rota /cadasHash.");
    } finally {
      setLoadingHash(false);
    }
  }

  return (
    <div className="login">
      <form className="login-box" onSubmit={submit} noValidate>
        <div className="login-brand">
          <div className="brand-mark-container">
            <img
              src="/icon-elohim.png"
              alt="Logo Elohim"
              className="brand-mark-img"
            />
          </div>
          <span className="brand-name">Elohim</span>
          <span className="brand-sub">SISTEMA MINISTERIAL</span>
        </div>

        <label htmlFor="user">USUÁRIO</label>
        <input
          id="user"
          value={user}
          onChange={event => setUser(event.target.value)}
          required
          placeholder="Digite seu usuário"
          autoComplete="username"
        />

        <label htmlFor="password">SENHA</label>
        <input
          id="password"
          value={password}
          onChange={event => setPassword(event.target.value)}
          required
          type="password"
          placeholder="Digite sua senha"
          autoComplete="current-password"
        />

        {error && <p className="form-error" role="alert">{error}</p>}
        {sucess && <p style={{ color: 'green', textAlign: 'center', fontSize: '0.9rem' }}>{sucess}</p>}

        <button className="primary" type="submit">ENTRAR</button>

        {/* BOTÃO TEMPORÁRIO - REMOVER APÓS CRIAR O USUÁRIO */}
        <button
          type="button"
          onClick={criarUsuarioHash}
          disabled={loadingHash}
          style={{
            marginTop: '10px',
            padding: '10px',
            borderRadius: '6px',
            border: '1px solid #ccc',
            backgroundColor: '#f3f4f6',
            cursor: loadingHash ? 'not-allowed' : 'pointer',
            width: '100%',
            fontWeight: 'bold'
          }}
        >
          {loadingHash ? "Criando usuário..." : "CRIAR USUÁRIO HASH (TEMP)"}
        </button>

        <p className="muted login-note">Acesso seguro do ministério.</p>
      </form>
    </div>
  );
}