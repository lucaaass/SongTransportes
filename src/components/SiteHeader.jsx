
import React, { useEffect, useState } from 'react';
import { Menu, X, MessageCircle, ChevronDown, LogOut, LayoutDashboard } from 'lucide-react';
import { supabase } from '../lib/supabase';

const CONTACT = {
  phone: '5511973399265',
  formattedPhone: '(11) 9.7339-9265',
};

const NAV_ITEMS = [
  { label: 'Início', hash: '#inicio' },
  { label: 'Serviços', hash: '#servicos' },
  { label: 'Sobre nós', hash: '#sobre' },
  { label: 'FAQ', hash: '#faq' },
  { label: 'Avaliações', hash: '#avaliacoes' },
  { label: 'Contato', hash: '#contato' },
];

const ALLOWED_ADMINS = new Set([
  'lucasmarques630@gmail.com',
  'songdjesus@gmail.com',
]);

const getWhatsappUrl = (
  message = 'Olá! Gostaria de solicitar um orçamento com a Song Transportes.'
) => `https://wa.me/${CONTACT.phone}?text=${encodeURIComponent(message)}`;

export default function SiteHeader({ isAdminPage = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession ?? null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const user = session?.user;
  const userEmail = user?.email?.toLowerCase() || '';
  const isAdmin = Boolean(session && ALLOWED_ADMINS.has(userEmail));

  const avatar =
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    '';

  const userName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.display_name ||
    user?.email?.split('@')[0] ||
    'Administrador';

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const resolveHref = (hash) => (isAdminPage ? `/${hash}` : hash);

  const handleLogout = async () => {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Erro ao sair da conta:', error.message);
      return;
    }

    setProfileOpen(false);
    setMenuOpen(false);
    window.location.href = '/';
  };

  return (
    <header className="header">
      <div className="container nav-wrap">
        <a
          className="brand"
          href={isAdminPage ? '/' : '#inicio'}
          aria-label="Song Transportes - início"
        >
          <img
            src="/images/logo-song.png"
            alt="Song Transportes"
            className="brand-logo-img"
          />
        </a>

        <button
          type="button"
          className="mobile-toggle"
          onClick={() => {
            setMenuOpen((prev) => !prev);
            setProfileOpen(false);
          }}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav
          id="main-nav"
          className={menuOpen ? 'nav open' : 'nav'}
        >
          {NAV_ITEMS.map(({ label, hash }) => (
            <a
              key={hash}
              href={resolveHref(hash)}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}

          {isAdmin && (
            <div className="nav-admin-profile">
              <button
                type="button"
                className="nav-admin-trigger"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
              >
                {avatar ? (
                  <img
                    src={avatar}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="nav-admin-avatar"
                  />
                ) : (
                  <span className="nav-admin-avatar nav-admin-initials">
                    {initials}
                  </span>
                )}

                <span className="nav-admin-name">{userName}</span>

                <ChevronDown
                  size={16}
                  className={profileOpen ? 'admin-chevron rotated' : 'admin-chevron'}
                />
              </button>

              {profileOpen && (
                <div className="nav-admin-dropdown">
                  <div className="nav-admin-dropdown-user">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt=""
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="nav-admin-avatar nav-admin-initials">
                        {initials}
                      </span>
                    )}

                    <div>
                      <strong>{userName}</strong>
                      <small>{userEmail}</small>
                    </div>
                  </div>

                  <div className="nav-admin-divider" />

                  <a
                    href="/admin"
                    onClick={() => {
                      setProfileOpen(false);
                      setMenuOpen(false);
                    }}
                  >
                    <LayoutDashboard size={17} />
                    Acessar painel
                  </a>

                  <button
                    type="button"
                    className="nav-admin-logout"
                    onClick={handleLogout}
                  >
                    <LogOut size={17} />
                    Sair da conta
                  </button>
                </div>
              )}
            </div>
          )}

          <a
            className="nav-cta"
            href={getWhatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} />
            Orçamento
          </a>
        </nav>

        <a
          className="header-phone"
          href={getWhatsappUrl()}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} />
          <span>{CONTACT.formattedPhone}</span>
        </a>
      </div>
    </header>
  );
}
