import { Link, NavLink } from 'react-router-dom'
import { UserContext } from '../contexts/UserContext';
import { useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const sidebarRef = useRef<HTMLElement>(null);
  const { userLog, setUserlog } = useContext(UserContext);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 760px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
      if (!event.matches) setMenuOpen(false);
    };

    setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!isMobile) return;

    if (menuOpen) {
      document.body.style.overflow = 'hidden';
      sidebarRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    } else {
      document.body.style.overflow = '';
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isMobile, menuOpen]);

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
    <div className={`app-shell${menuOpen ? ' menu-open' : ''}`}>
      <button
        className="sidebar-overlay"
        type="button"
        aria-label="Fechar menu"
        onClick={() => setMenuOpen(false)}
      />
      <aside
        ref={sidebarRef}
        className="sidebar"
        aria-label="Menu principal"
        aria-hidden={isMobile && !menuOpen ? true : undefined}
        inert={isMobile && !menuOpen ? true : undefined}
      >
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
        <nav className="nav">
          <span className="brand-sub">GESTÃO DE MEMBROS</span>
          {linksMembros.map(([label, path]) => (
            <NavLink key={path} to={path}>{label}</NavLink>
          ))}
        </nav>

        <nav className="nav">
          <span className="brand-sub">GESTÃO FINANCEIRA</span>
          {linksFinanceiro.map(([label, path]) => (
            <NavLink key={path} to={path}>{label}</NavLink>
          ))}
        </nav>
        <button className="logout" onClick={() => handleLogout()} type="button">Sair</button>
      </aside>
      <main className="main">
        <header className="topbar">
          <button
            className="menu-button"
            type="button"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <span>SISTEMA MINISTERIAL</span>
        </header>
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