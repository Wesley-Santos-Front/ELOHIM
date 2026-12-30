import { Link, NavLink } from 'react-router-dom'
import { UserContext } from '../contexts/UserContext';
import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

// Lê a variável do ambiente do Vite ou usa a URL base como fallback
const API_URL = import.meta.env.VITE_API_URL;

const linksMembros = [
  ['Painel', '/painel'],
  ['Membros', '/membros'],
  ['Novo Cadastro', '/novo-cadastro'],
  ['Aniversariantes', '/aniversariantes'],
  ['Carta de Recomendação', '/carta-recomendacao'],
]

const linksFinanceiro = [
  ['Entrada / Saída', '/entrada_saida'],
  ['Extrato / Fluxo', '/extrato'],
]

export function Shell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const { userLog, setUserlog } = useContext(UserContext);

  const handleLogout = async () => {
    try {
      const response = await fetch(`${API_URL}/logout`, {
        credentials: "include",
        method: "POST",
      })

      if (!response.ok) {
        return;
      }
      setUserlog(null);
      toast.success("LogOut realizado com sucesso!");
      navigate("/login");
    } catch (error) {
      console.log(error);
      return;
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/painel">
          {/* Imagem do ícone arredondada substituindo a letra 'E' */}
          <img 
            src="/icon-elohim.png" 
            alt="Elohim Logo" 
            className="brand-mark-icon"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              objectFit: 'cover',
              border: '1px solid #3f3f46',
              flexShrink: 0
            }}
          />
          <span>
            <span className="brand-name">Elohim</span>
            <span className="brand-sub">MINISTÉRIO</span>
          </span>
        </Link>
        <aside className="sidebar">
        <nav className="nav">
          <span className="brand-sub">GESTÃO DE MEMBROS</span>
          {linksMembros.map(([label, path]) => (
            <NavLink key={path} to={path}>{label}</NavLink>
          ))}
        </nav>
        </aside>

         <aside className="sidebar">
        <nav className="nav">
          <span className="brand-sub">GESTÃO FINANCEIRA</span>
          {linksFinanceiro.map(([label, path]) => (
            <NavLink key={path} to={path}>{label}</NavLink>
          ))}
        </nav>
        </aside>
        <button className="logout" onClick={() => handleLogout()} type="button">Sair</button>
      </aside>
      <main className="main">
        <header className="topbar">SISTEMA MINISTERIAL</header>
        {children}
      </main>
    </div>
  )
}

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <>
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
    </>
  )
}