import React, { useState } from 'react';

function getGoogleUserInfo(session) {
  const user = session?.user;
  const meta = user?.user_metadata || {};

  return {
    email: user?.email || '',
    name: meta.full_name || meta.name || 'Administrador',
    avatar: meta.avatar_url || meta.picture || '',
  };
}

export default function GoogleLoginCard({
  session,
  isAdmin,
  onLogin,
  onLogout,
  loading = false,
}) {
  const [imgError, setImgError] = useState(false);

  if (!session) {
    return (
      <div className="google-auth-card">
        <div>
          <span className="auth-badge auth-badge-off">Deslogado</span>
          <h2>Acesso Administrativo</h2>
          <p>Entre com uma conta Google autorizada para gerenciar agendamentos.</p>
        </div>

        <button
          type="button"
          className="button button-primary"
          disabled={loading}
          onClick={onLogin}
        >
          {loading ? 'Conectando...' : 'Entrar com Google'}
        </button>
      </div>
    );
  }

  const { email, name, avatar } = getGoogleUserInfo(session);
  const initial = (name || email || 'A').charAt(0).toUpperCase();

  return (
    <div className="google-auth-card is-logged">
      <div className="google-user-row">
        {avatar && !imgError ? (
          <img
            src={avatar}
            alt={`Foto de ${name}`}
            className="google-avatar"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="google-avatar-fallback" aria-hidden="true">
            {initial}
          </div>
        )}

        <div className="google-user-meta">
          <div className="google-status-line">
            <span className="auth-dot" />
            <strong>Logado com Google</strong>
            <span className={`auth-badge ${isAdmin ? 'auth-badge-ok' : 'auth-badge-denied'}`}>
              {isAdmin ? 'Admin autorizado' : 'Sem permissão'}
            </span>
          </div>
          <div className="google-user-name">{name}</div>
          <div className="google-user-email">{email}</div>
        </div>
      </div>

      <button
        type="button"
        className="button button-outline"
        onClick={onLogout}
      >
        Sair
      </button>
    </div>
  );
}