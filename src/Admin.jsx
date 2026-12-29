import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import GoogleLoginCard from './components/GoogleLoginCard';
import SiteHeader from './components/SiteHeader';

const ALLOWED_ADMINS = new Set([
  'lucasmarques630@gmail.com',
  'songdjesus@gmail.com',
]);

const STATUS_OPTIONS = ['pendente', 'confirmado', 'concluido', 'cancelado'];

const SERVICE_OPTIONS = [
  'Viagens executivas',
  'Viagens particulares',
  'Documentos e malotes',
  'Transporte de cargas e fretes',
];

const INITIAL_BOOKING_FORM = {
  customer_name: '',
  customer_phone: '',
  service: SERVICE_OPTIONS[0],
  origin: '',
  destination: '',
  scheduled_date: '',
  scheduled_time: '',
  passengers: '1 passageiro',
  luggage: 'Sem malas',
  status: 'pendente',
  notes: '',
};

const UPCOMING_WINDOW_MS = 24 * 60 * 60 * 1000;

function isAllowedEmail(email) {
  return ALLOWED_ADMINS.has((email || '').trim().toLowerCase());
}

function formatDateBR(isoDate) {
  if (!isoDate) return '—';
  const [year, month, day] = String(isoDate).split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

function getBookingDateTime(booking) {
  if (!booking?.scheduled_date) return null;
  const timePart = booking.scheduled_time
    ? String(booking.scheduled_time).slice(0, 5)
    : '00:00';
  const dt = new Date(`${booking.scheduled_date}T${timePart}:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatBrazilPhone(phoneValue) {
  const digits = String(phoneValue || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('55') ? digits : `55${digits}`;
}

function buildReminderWhatsappUrl(booking) {
  const phone = formatBrazilPhone(booking.customer_phone);
  const timeLabel = booking.scheduled_time
    ? String(booking.scheduled_time).slice(0, 5)
    : 'a confirmar';
  const text = [
    `Olá, ${booking.customer_name}! Passando para lembrar do seu agendamento com a Song Transportes.`,
    `Serviço: ${booking.service}`,
    `Rota: ${booking.origin} → ${booking.destination}`,
    `Data/Hora: ${formatDateBR(booking.scheduled_date)} às ${timeLabel}`,
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function buildConfirmationWhatsappUrl(booking) {
  const phone = formatBrazilPhone(booking.customer_phone);
  const timeLabel = booking.scheduled_time
    ? String(booking.scheduled_time).slice(0, 5)
    : 'a confirmar';
  const text = [
    `Olá, ${booking.customer_name}! Seu agendamento com a Song Transportes foi *CONFIRMADO*.`,
    `Serviço: ${booking.service}`,
    `Rota: ${booking.origin} → ${booking.destination}`,
    `Data/Hora: ${formatDateBR(booking.scheduled_date)} às ${timeLabel}`,
    booking.notes ? `Observações: ${booking.notes}` : null,
    'Qualquer dúvida, estamos à disposição.',
  ]
    .filter(Boolean)
    .join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function openConfirmationWhatsapp(booking) {
  const phone = formatBrazilPhone(booking?.customer_phone);
  if (!phone) return false;
  const url = buildConfirmationWhatsappUrl(booking);
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}

export default function AdminPage() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [feedback, setFeedback] = useState('');

  const [notifPermission, setNotifPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const notifiedIdsRef = useRef(new Set());

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingBooking, setCreatingBooking] = useState(false);
  const [newBooking, setNewBooking] = useState(INITIAL_BOOKING_FORM);

  const [editing, setEditing] = useState(null);

  const userEmail = session?.user?.email?.toLowerCase() || '';
  const isAdmin = Boolean(session && isAllowedEmail(userEmail));
  const isErrorFeedback =
    feedback.toLowerCase().startsWith('erro') ||
    feedback.toLowerCase().startsWith('falha');

  useEffect(() => {
    if (!supabase) {
      setFeedback('Erro: Cliente Supabase não configurado em lib/supabase.');
      setAuthLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setFeedback(`Erro ao verificar sessão: ${error.message}`);
      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);
      setLoginLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function loadBookings() {
    if (!supabase || !isAdmin) return;
    setLoadingBookings(true);
    setFeedback('');

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('scheduled_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });

    setLoadingBookings(false);

    if (error) {
      setFeedback(`Erro ao carregar agendamentos: ${error.message}`);
      return;
    }

    setBookings(data || []);
  }

  useEffect(() => {
    if (isAdmin) {
      loadBookings();
    } else {
      setBookings([]);
    }
  }, [isAdmin]);

  const upcomingBookings = useMemo(() => {
    const now = Date.now();
    const limit = now + UPCOMING_WINDOW_MS;

    return bookings.filter((b) => {
      if (b.status === 'cancelado' || b.status === 'concluido') return false;
      const dt = getBookingDateTime(b);
      if (!dt) return false;
      const ts = dt.getTime();
      return ts >= now && ts <= limit;
    });
  }, [bookings]);

  useEffect(() => {
    if (typeof Notification === 'undefined' || notifPermission !== 'granted') {
      return;
    }

    upcomingBookings.forEach(async (b) => {
      const key = `${b.id}-${b.scheduled_date}-${b.scheduled_time || ''}`;
      if (notifiedIdsRef.current.has(key)) return;
      notifiedIdsRef.current.add(key);

      const title = 'Song Transportes — Agendamento próximo';
      const body = `${b.customer_name} • ${b.origin} → ${b.destination} (${formatDateBR(b.scheduled_date)} às ${String(b.scheduled_time || '').slice(0, 5) || '—'})`;

      try {
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.getRegistration();
          if (registration) {
            await registration.showNotification(title, { body });
            return;
          }
        }
        new Notification(title, { body });
      } catch (err) {
        console.warn('Notificação nativa não suportada neste dispositivo:', err);
      }
    });
  }, [upcomingBookings, notifPermission]);

  async function handleEnableNotifications() {
    if (typeof Notification === 'undefined') {
      setFeedback('Erro: Este navegador não suporta notificações.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === 'granted') {
        setFeedback('Notificações do navegador ativadas para agendamentos nas próximas 24h.');
      } else {
        setFeedback('Erro: Permissão de notificação negada ou bloqueada no navegador.');
      }
    } catch (err) {
      console.warn('Falha ao pedir permissão de notificação:', err);
      setFeedback('Alertas nativos não são suportados neste navegador mobile, mas o aviso de 24h continua visível na tela.');
    }
  }

  async function handleGoogleLogin() {
    if (!supabase) {
      setFeedback('Erro: Cliente Supabase não configurado.');
      return;
    }
    setFeedback('');
    setLoginLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/admin`,
      },
    });
    if (error) {
      setLoginLoading(false);
      setFeedback(`Falha no login Google: ${error.message}`);
    }
  }

  async function handleLogout() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setFeedback(`Erro ao sair: ${error.message}`);
      return;
    }
    setEditing(null);
    setShowCreateForm(false);
    setFeedback('');
  }

  async function handleCreateBooking(event) {
    event.preventDefault();
    if (!supabase || !isAdmin) return;

    if (!newBooking.scheduled_date || !newBooking.scheduled_time) {
      setFeedback('Erro: Informe a data e o horário do agendamento.');
      return;
    }

    setCreatingBooking(true);
    setFeedback('');

    const payload = {
      customer_name: newBooking.customer_name.trim(),
      customer_phone: newBooking.customer_phone.trim(),
      service: newBooking.service,
      origin: newBooking.origin.trim(),
      destination: newBooking.destination.trim(),
      scheduled_date: newBooking.scheduled_date,
      scheduled_time: newBooking.scheduled_time,
      passengers: newBooking.passengers,
      luggage: newBooking.luggage,
      status: newBooking.status,
      notes: newBooking.notes.trim() || null,
    };

    const { data, error } = await supabase
      .from('bookings')
      .insert([payload])
      .select('*')
      .single();

    setCreatingBooking(false);

    if (error) {
      setFeedback(`Erro ao criar agendamento: ${error.message}`);
      return;
    }

    setBookings((prev) => (data ? [data, ...prev] : prev));
    setNewBooking(INITIAL_BOOKING_FORM);
    setShowCreateForm(false);

    if (data?.status === 'confirmado' && openConfirmationWhatsapp(data)) {
      setFeedback('Agendamento criado e confirmado — WhatsApp aberto para envio.');
    } else {
      setFeedback('Agendamento criado com sucesso.');
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editing || !supabase) return;
    setFeedback('');

    const previous = bookings.find((item) => item.id === editing.id);

    const { error } = await supabase
      .from('bookings')
      .update({
        customer_name: editing.customer_name.trim(),
        customer_phone: editing.customer_phone.trim(),
        service: editing.service,
        origin: editing.origin.trim(),
        destination: editing.destination.trim(),
        scheduled_date: editing.scheduled_date || null,
        scheduled_time: editing.scheduled_time || null,
        passengers: editing.passengers,
        luggage: editing.luggage,
        status: editing.status,
        notes: editing.notes || null,
      })
      .eq('id', editing.id);

    if (error) {
      setFeedback(`Erro ao atualizar: ${error.message}`);
      return;
    }

    const merged = { ...previous, ...editing };
    setBookings((prev) =>
      prev.map((item) => (item.id === editing.id ? merged : item))
    );
    setEditing(null);

    if (editing.status === 'confirmado' && previous?.status !== 'confirmado') {
      if (openConfirmationWhatsapp(merged)) {
        setFeedback('Agendamento confirmado e WhatsApp aberto para envio.');
      } else {
        setFeedback('Agendamento confirmado (telefone do cliente não informado para WhatsApp).');
      }
    } else {
      setFeedback('Agendamento atualizado com sucesso.');
    }
  }

  async function handleQuickStatus(id, status) {
    if (!supabase) return;
    setFeedback('');

    const previous = bookings.find((item) => item.id === id);

    const { error } = await supabase
      .from('bookings')
      .update({ status })
      .eq('id', id);

    if (error) {
      setFeedback(`Erro ao alterar status: ${error.message}`);
      return;
    }

    const updatedBooking = previous ? { ...previous, status } : null;
    setBookings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );

    if (status === 'confirmado' && previous?.status !== 'confirmado' && updatedBooking) {
      if (openConfirmationWhatsapp(updatedBooking)) {
        setFeedback('Agendamento confirmado e WhatsApp aberto para envio.');
      } else {
        setFeedback('Agendamento confirmado (telefone do cliente não informado para WhatsApp).');
      }
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm('Excluir este agendamento permanentemente?');
    if (!confirmed) return;

    setFeedback('');
    const { error } = await supabase.from('bookings').delete().eq('id', id);

    if (error) {
      setFeedback(`Erro ao excluir: ${error.message}`);
      return;
    }

    setBookings((prev) => prev.filter((item) => item.id !== id));
    if (editing?.id === id) setEditing(null);
    setFeedback('Agendamento excluído.');
  }

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((item) => {
      const matchesStatus = statusFilter === 'todos' || item.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return [
        item.customer_name,
        item.customer_phone,
        item.origin,
        item.destination,
        item.service,
        item.scheduled_date,
        formatDateBR(item.scheduled_date),
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [bookings, search, statusFilter]);

  if (authLoading) {
    return (
      <>
        <SiteHeader isAdminPage />
        <main className="container admin-main">
          <div className="admin-form-card">Verificando sessão...</div>
        </main>
      </>
    );
  }

  if (!session) {
    return (
      <>
        <SiteHeader isAdminPage />
        <main className="container admin-main" style={{ maxWidth: 560 }}>
          <div className="google-login-card google-login-card--standalone">
            <GoogleLoginCard
              session={null}
              isAdmin={false}
              loading={loginLoading}
              onLogin={handleGoogleLogin}
              onLogout={handleLogout}
            />
          </div>
          <div className="admin-actions" style={{ marginTop: 16 }}>
            <a href="/" className="button button-ghost">
              Voltar ao site
            </a>
          </div>
          {feedback && (
            <p className={`admin-feedback ${isErrorFeedback ? 'admin-feedback--error' : ''}`}>
              {feedback}
            </p>
          )}
        </main>
      </>
    );
  }

  if (!isAdmin) {
    return (
      <>
        <SiteHeader isAdminPage />
        <main className="container admin-main" style={{ maxWidth: 580 }}>
          <div className="google-login-card google-login-card--standalone">
            <GoogleLoginCard
              session={session}
              isAdmin={false}
              onLogin={handleGoogleLogin}
              onLogout={handleLogout}
            />
            <p>
              A conta <strong>{session.user.email}</strong> não tem permissão para acessar este painel.
            </p>
            <div className="admin-actions">
              <button type="button" className="button button-ghost" onClick={handleLogout}>
                Sair e trocar de conta
              </button>
              <a href="/" className="button button-outline">
                Voltar ao site
              </a>
            </div>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader isAdminPage />
      <main className="container admin-main">
        <header className="admin-header">
          <div>
            <h1>Agendamentos — Admin</h1>
            <a href="/" className="text-link">
              ← Voltar para a página inicial
            </a>
          </div>

          <div className="admin-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setEditing(null);
                setShowCreateForm((prev) => !prev);
              }}
            >
              {showCreateForm ? 'Fechar novo agendamento' : '+ Novo agendamento'}
            </button>
            {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
              <button
                type="button"
                className="button button-outline"
                onClick={handleEnableNotifications}
              >
                Ativar alertas
              </button>
            )}
            <button type="button" className="button button-ghost" onClick={loadBookings}>
              Atualizar
            </button>
            <GoogleLoginCard
              session={session}
              isAdmin={true}
              onLogin={handleGoogleLogin}
              onLogout={handleLogout}
            />
          </div>
        </header>

        {upcomingBookings.length > 0 && (
          <div className="admin-feedback" role="status">
            <strong>Agendamentos próximos (24h):</strong>{' '}
            {upcomingBookings
              .map(
                (b) =>
                  `${b.customer_name} (${formatDateBR(b.scheduled_date)} às ${
                    b.scheduled_time ? String(b.scheduled_time).slice(0, 5) : '—'
                  })`
              )
              .join(' • ')}
          </div>
        )}

        {feedback && (
          <p className={`admin-feedback ${isErrorFeedback ? 'admin-feedback--error' : ''}`}>
            {feedback}
          </p>
        )}

        {showCreateForm && (
          <form onSubmit={handleCreateBooking} className="admin-form-card quote-box" style={{ marginTop: 20 }}>
            <h3>Novo agendamento</h3>
            <div className="quote-fields">
              <label>
                Cliente *
                <input
                  required
                  value={newBooking.customer_name}
                  onChange={(e) => setNewBooking({ ...newBooking, customer_name: e.target.value })}
                  placeholder="Nome do passageiro ou empresa"
                />
              </label>

              <label>
                Telefone / WhatsApp *
                <input
                  required
                  value={newBooking.customer_phone}
                  onChange={(e) => setNewBooking({ ...newBooking, customer_phone: e.target.value })}
                  placeholder="(11) 99999-9999"
                />
              </label>

              <label>
                Serviço
                <select
                  value={newBooking.service}
                  onChange={(e) => setNewBooking({ ...newBooking, service: e.target.value })}
                >
                  {SERVICE_OPTIONS.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Status inicial
                <select
                  value={newBooking.status}
                  onChange={(e) => setNewBooking({ ...newBooking, status: e.target.value })}
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Origem *
                <input
                  required
                  value={newBooking.origin}
                  onChange={(e) => setNewBooking({ ...newBooking, origin: e.target.value })}
                  placeholder="Ex.: Jundiaí"
                />
              </label>

              <label>
                Destino *
                <input
                  required
                  value={newBooking.destination}
                  onChange={(e) => setNewBooking({ ...newBooking, destination: e.target.value })}
                  placeholder="Ex.: Aeroporto de Viracopos (VCP)"
                />
              </label>

              <label>
                Data *
                <input
                  type="date"
                  required
                  value={newBooking.scheduled_date}
                  onChange={(e) => setNewBooking({ ...newBooking, scheduled_date: e.target.value })}
                />
              </label>

              <label>
                Horário *
                <input
                  type="time"
                  required
                  value={newBooking.scheduled_time}
                  onChange={(e) => setNewBooking({ ...newBooking, scheduled_time: e.target.value })}
                />
              </label>

              <label>
                Passageiros
                <select
                  value={newBooking.passengers}
                  onChange={(e) => setNewBooking({ ...newBooking, passengers: e.target.value })}
                >
                  <option value="1 passageiro">1 passageiro</option>
                  <option value="2 passageiros">2 passageiros</option>
                  <option value="3 passageiros">3 passageiros</option>
                  <option value="4 passageiros">4 passageiros</option>
                </select>
              </label>

              <label>
                Malas / volumes
                <select
                  value={newBooking.luggage}
                  onChange={(e) => setNewBooking({ ...newBooking, luggage: e.target.value })}
                >
                  <option value="Sem malas">Sem malas</option>
                  <option value="1 mala">1 mala</option>
                  <option value="2 malas">2 malas</option>
                  <option value="3 malas">3 malas</option>
                  <option value="4 ou mais malas">4 ou mais malas</option>
                </select>
              </label>

              <label className="full-field">
                Observações
                <input
                  value={newBooking.notes}
                  onChange={(e) => setNewBooking({ ...newBooking, notes: e.target.value })}
                  placeholder="Número do voo, ponto de referência, etc."
                />
              </label>
            </div>

            <div className="admin-actions" style={{ marginTop: 14 }}>
              <button type="submit" className="button button-primary" disabled={creatingBooking}>
                {creatingBooking ? 'Salvando...' : 'Salvar agendamento'}
              </button>
              <button
                type="button"
                className="button button-ghost"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewBooking(INITIAL_BOOKING_FORM);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div className="admin-toolbar">
          <input
            type="search"
            placeholder="Buscar por cliente, telefone, origem, destino ou data (dd/mm/aaaa)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="todos">Todos os status</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {editing && (
          <form onSubmit={handleSaveEdit} className="admin-form-card quote-box">
            <h3>Editando agendamento</h3>
            <div className="quote-fields">
              <label>
                Cliente
                <input
                  required
                  value={editing.customer_name}
                  onChange={(e) => setEditing({ ...editing, customer_name: e.target.value })}
                />
              </label>
              <label>
                Telefone
                <input
                  required
                  value={editing.customer_phone}
                  onChange={(e) => setEditing({ ...editing, customer_phone: e.target.value })}
                />
              </label>
              <label>
                Origem
                <input
                  required
                  value={editing.origin}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                />
              </label>
              <label>
                Destino
                <input
                  required
                  value={editing.destination}
                  onChange={(e) => setEditing({ ...editing, destination: e.target.value })}
                />
              </label>
              <label>
                Data
                <input
                  type="date"
                  value={editing.scheduled_date || ''}
                  onChange={(e) => setEditing({ ...editing, scheduled_date: e.target.value })}
                />
              </label>
              <label>
                Horário
                <input
                  type="time"
                  value={editing.scheduled_time || ''}
                  onChange={(e) => setEditing({ ...editing, scheduled_time: e.target.value })}
                />
              </label>
              <label>
                Status
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="full-field">
                Observações
                <input
                  value={editing.notes || ''}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="admin-actions" style={{ marginTop: 14 }}>
              <button type="submit" className="button button-primary">
                Salvar alterações
              </button>
              <button type="button" className="button button-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {loadingBookings ? (
          <div className="admin-form-card">Carregando agendamentos...</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th align="left">Cliente</th>
                  <th align="left">Rota</th>
                  <th align="left">Data / Hora</th>
                  <th align="left">Status</th>
                  <th align="right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong>{b.customer_name}</strong>
                      <div>
                        <small style={{ color: 'var(--admin-muted)' }}>
                          {b.customer_phone} • {b.service}
                        </small>
                      </div>
                    </td>
                    <td>
                      {b.origin} → {b.destination}
                    </td>
                    <td>
                      {formatDateBR(b.scheduled_date)} {b.scheduled_time || ''}
                    </td>
                    <td>
                      <select
                        value={b.status}
                        onChange={(e) => handleQuickStatus(b.id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td align="right" style={{ whiteSpace: 'nowrap' }}>
                      <a
                        href={buildReminderWhatsappUrl(b)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="button button-ghost"
                      >
                        WhatsApp
                      </a>{' '}
                      <button
                        type="button"
                        className="button button-ghost"
                        onClick={() => setEditing(b)}
                      >
                        Editar
                      </button>{' '}
                      <button
                        type="button"
                        className="button button-outline"
                        onClick={() => handleDelete(b.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
                {!filteredBookings.length && (
                  <tr>
                    <td colSpan={5} style={{ padding: 28, textAlign: 'center', color: 'var(--admin-muted)' }}>
                      Nenhum agendamento encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}