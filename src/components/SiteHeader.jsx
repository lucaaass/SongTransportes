import React, { useEffect, useState } from 'react';
import { Menu, X, MessageCircle } from 'lucide-react';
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
  const [session, setSession] = useState(null);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const userEmail = session?.user?.email?.toLowerCase() || '';
  const isAdmin = Boolean(session && ALLOWED_ADMINS.has(userEmail));
  const avatar =
    session?.user?.user_metadata?.avatar_url ||
    session?.user?.user_metadata?.picture ||
    '';

  const resolveHref = (hash) => (isAdminPage ? `/${hash}` : hash);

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
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav id="main-nav" className={menuOpen ? 'nav open' : 'nav'}>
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
            <a
              href="/admin"
              className="nav-admin-link"
              onClick={() => setMenuOpen(false)}
            >
              {avatar && (
                <img
                  src={avatar}
                  alt="Admin"
                  referrerPolicy="no-referrer"
                  className="nav-admin-avatar"
                />
              )}
              <span>Admin</span>
            </a>
          )}

          <a
            className="nav-cta"
            href={getWhatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} /> Orçamento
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