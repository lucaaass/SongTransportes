import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import GoogleLoginCard from './components/GoogleLoginCard';
import SiteHeader from './components/SiteHeader';

const ALLOWED_ADMINS = new Set([
  'lucasmarques630@gmail.com',
  'songdjesus@gmail.com',
  'songtransportes@gmail.com',
]);

const STATUS_OPTIONS = ['pendente', 'confirmado', 'concluido', 'cancelado'];

const STATUS_STYLES = {
  pendente: {
    bg: 'rgba(234, 179, 8, 0.2)',
    border: 'rgba(234, 179, 8, 0.65)',
    text: '#fef08a',
  },
  confirmado: {
    bg: 'rgba(34, 197, 94, 0.2)',
    border: 'rgba(34, 197, 94, 0.65)',
    text: '#bbf7d0',
  },
  concluido: {
    bg: 'rgba(59, 130, 246, 0.2)',
    border: 'rgba(59, 130, 246, 0.65)',
    text: '#bfdbfe',
  },
  cancelado: {
    bg: 'rgba(239, 68, 68, 0.2)',
    border: 'rgba(239, 68, 68, 0.65)',
    text: '#fecaca',
  },
};

const SERVICE_OPTIONS = [
  'Viagens executivas',
  'Viagens particulares',
  'Documentos e malotes',
  'Transporte de cargas e fretes',
];

const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const TIME_SLOTS = [
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00',
];

const INITIAL_BOOKING_FORM = {
  customer_name: '',
  customer_phone: '',
  customer_cpf: '',
  customer_email: '',
  service: SERVICE_OPTIONS[0],
  origin: '',
  origin_number: '',
  destination: '',
  destination_number: '',
  scheduled_date: '',
  scheduled_time: '',
  passengers: '1 passageiro',
  luggage: 'Sem malas',
  status: 'pendente',
  notes: '',
};

const UPCOMING_WINDOW_MS = 24 * 60 * 60 * 1000;
const ITEMS_PER_PAGE = 8;

function getStatusStyle(status) {
  return STATUS_STYLES[status] || STATUS_STYLES.pendente;
}

function isAllowedEmail(email) {
  return ALLOWED_ADMINS.has((email || '').trim().toLowerCase());
}

function navigateToHome() {
  window.location.assign('/');
}

function formatCpf(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatAddressWithNumber(address, number) {
  const addr = String(address || '').trim();
  const num = String(number || '').trim();
  if (!addr) return '';
  if (!num) return addr;
  return `${addr}, nº ${num}`;
}

function toIsoDate(dateObj) {
  return [
    dateObj.getFullYear(),
    String(dateObj.getMonth() + 1).padStart(2, '0'),
    String(dateObj.getDate()).padStart(2, '0'),
  ].join('-');
}

function getTodayIsoDate() {
  return toIsoDate(new Date());
}

function getMonthStart(isoDate) {
  const [y, m] = String(isoDate || getTodayIsoDate()).split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, 1);
}

function buildMonthCells(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDayWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDayWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, month, day);
    cells.push({
      day,
      iso: toIsoDate(dt),
    });
  }
  return cells;
}

function normalizeTimeSlot(timeValue) {
  return timeValue ? String(timeValue).slice(0, 5) : '';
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

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function exportBookingsToCsv(rows, filename) {
  const headers = [
    'Cliente',
    'Telefone',
    'CPF',
    'E-mail',
    'Serviço',
    'Origem',
    'Destino',
    'Data',
    'Hora',
    'Passageiros',
    'Malas',
    'Status',
    'Observações',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((b) =>
      [
        b.customer_name,
        b.customer_phone,
        b.customer_cpf || '',
        b.customer_email || '',
        b.service || '',
        b.origin || '',
        b.destination || '',
        formatDateBR(b.scheduled_date),
        normalizeTimeSlot(b.scheduled_time),
        b.passengers || '',
        b.luggage || '',
        b.status || '',
        b.notes || '',
      ]
        .map(escapeCsvCell)
        .join(';')
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function fetchViaCepAddress(cepValue) {
  const digits = String(cepValue || '').replace(/\D/g, '').slice(0, 8);
  const formatted =
    digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

  if (digits.length !== 8) {
    return { digits, formatted, address: null, notFound: false, error: false };
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    const data = await response.json();
    if (data.erro) {
      return { digits, formatted, address: null, notFound: true, error: false };
    }
    const streetParts = [
      data.logradouro,
      data.bairro,
      data.localidade && data.uf ? `${data.localidade} - ${data.uf}` : data.localidade,
    ].filter(Boolean);
    return {
      digits,
      formatted,
      address: streetParts.join(', '),
      notFound: false,
      error: false,
    };
  } catch {
    return { digits, formatted, address: null, notFound: false, error: true };
  }
}

export default function AdminPage() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState('');

  const [notifPermission, setNotifPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const notifiedIdsRef = useRef(new Set());

  const todayIso = getTodayIsoDate();
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(todayIso);
  const [calendarMonth, setCalendarMonth] = useState(() => getMonthStart(todayIso));

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingBooking, setCreatingBooking] = useState(false);
  const [newBooking, setNewBooking] = useState({
    ...INITIAL_BOOKING_FORM,
    scheduled_date: todayIso,
  });

  const [originCep, setOriginCep] = useState('');
  const [loadingOriginCep, setLoadingOriginCep] = useState(false);
  const [destCep, setDestCep] = useState('');
  const [loadingDestCep, setLoadingDestCep] = useState(false);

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

  const bookingsByDate = useMemo(() => {
    const map = new Map();
    bookings.forEach((b) => {
      if (!b.scheduled_date) return;
      const list = map.get(b.scheduled_date) || [];
      list.push(b);
      map.set(b.scheduled_date, list);
    });
    map.forEach((list) => {
      list.sort((a, b) =>
        normalizeTimeSlot(a.scheduled_time).localeCompare(normalizeTimeSlot(b.scheduled_time))
      );
    });
    return map;
  }, [bookings]);

  const todayBookings = useMemo(
    () => (bookingsByDate.get(todayIso) || []).filter((b) => b.status !== 'cancelado'),
    [bookingsByDate, todayIso]
  );

  const monthCells = useMemo(() => buildMonthCells(calendarMonth), [calendarMonth]);
  const monthLabel = useMemo(
    () =>
      calendarMonth.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      }),
    [calendarMonth]
  );

  const dayBookings = useMemo(
    () => bookingsByDate.get(selectedCalendarDate) || [],
    [bookingsByDate, selectedCalendarDate]
  );

  const bookedTimeMap = useMemo(() => {
    const map = new Map();
    dayBookings.forEach((b) => {
      if (b.status === 'cancelado') return;
      const slot = normalizeTimeSlot(b.scheduled_time);
      if (slot) map.set(slot, b);
    });
    return map;
  }, [dayBookings]);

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
      setFeedback(
        'Alertas nativos não são suportados neste navegador mobile, mas o aviso de 24h continua visível na tela.'
      );
    }
  }

  async function handleOriginCepChange(value) {
    const res = await fetchViaCepAddress(value);
    setOriginCep(res.formatted);
    if (res.digits.length !== 8) return;

    setLoadingOriginCep(true);
    setFeedback('');
    if (res.notFound) {
      setFeedback('Erro: CEP da origem não encontrado.');
    } else if (res.error) {
      setFeedback('Erro ao consultar o CEP da origem.');
    } else if (res.address) {
      setNewBooking((prev) => ({ ...prev, origin: res.address }));
    }
    setLoadingOriginCep(false);
  }

  async function handleDestinationCepChange(value) {
    const res = await fetchViaCepAddress(value);
    setDestCep(res.formatted);
    if (res.digits.length !== 8) return;

    setLoadingDestCep(true);
    setFeedback('');
    if (res.notFound) {
      setFeedback('Erro: CEP do destino não encontrado.');
    } else if (res.error) {
      setFeedback('Erro ao consultar o CEP do destino.');
    } else if (res.address) {
      setNewBooking((prev) => ({ ...prev, destination: res.address }));
    }
    setLoadingDestCep(false);
  }

  function handleSelectCalendarDay(isoDate, openForm = true) {
    setSelectedCalendarDate(isoDate);
    setCalendarMonth(getMonthStart(isoDate));
    setEditing(null);
    setNewBooking((prev) => ({
      ...prev,
      scheduled_date: isoDate,
    }));
    if (openForm) {
      setShowCreateForm(true);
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
    window.location.assign('/');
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
      customer_cpf: newBooking.customer_cpf.trim() || null,
      customer_email: newBooking.customer_email.trim() || null,
      service: newBooking.service,
      origin: formatAddressWithNumber(newBooking.origin, newBooking.origin_number),
      destination: formatAddressWithNumber(newBooking.destination, newBooking.destination_number),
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
    setSelectedCalendarDate(payload.scheduled_date);
    setCalendarMonth(getMonthStart(payload.scheduled_date));
    setNewBooking({
      ...INITIAL_BOOKING_FORM,
      scheduled_date: payload.scheduled_date,
    });
    setOriginCep('');
    setDestCep('');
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

    const updatedOrigin = formatAddressWithNumber(editing.origin, editing.origin_number);
    const updatedDestination = formatAddressWithNumber(
      editing.destination,
      editing.destination_number
    );

    const { error } = await supabase
      .from('bookings')
      .update({
        customer_name: editing.customer_name.trim(),
        customer_phone: editing.customer_phone.trim(),
        customer_cpf: editing.customer_cpf?.trim() || null,
        customer_email: editing.customer_email?.trim() || null,
        service: editing.service,
        origin: updatedOrigin,
        destination: updatedDestination,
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

    const merged = {
      ...previous,
      ...editing,
      origin: updatedOrigin,
      destination: updatedDestination,
    };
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
        item.customer_cpf,
        item.customer_email,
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

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / ITEMS_PER_PAGE));
  const paginatedBookings = filteredBookings.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Dashboard acompanha o mês exibido no calendário
  const dashboardStats = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = String(calendarMonth.getMonth() + 1).padStart(2, '0');
    const monthPrefix = `${year}-${month}`;
    const monthBookings = bookings.filter(
      (item) => item.scheduled_date?.startsWith(monthPrefix)
    );

    const pending = monthBookings.filter((item) => item.status === 'pendente').length;
    const confirmed = monthBookings.filter((item) => item.status === 'confirmado').length;
    const completed = monthBookings.filter((item) => item.status === 'concluido').length;
    const cancelled = monthBookings.filter((item) => item.status === 'cancelado').length;
    const activeTotal = pending + confirmed + completed;
    const completionRate =
      activeTotal > 0 ? Math.round((completed / activeTotal) * 100) : 0;

    const serviceMap = new Map();
    SERVICE_OPTIONS.forEach((srv) => serviceMap.set(srv, 0));
    monthBookings.forEach((item) => {
      if (item.status === 'cancelado') return;
      const srv = item.service || 'Outros';
      serviceMap.set(srv, (serviceMap.get(srv) || 0) + 1);
    });

    const serviceBreakdown = Array.from(serviceMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        percent: activeTotal > 0 ? Math.round((count / activeTotal) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total: monthBookings.length,
      pending,
      confirmed,
      completed,
      cancelled,
      completionRate,
      serviceBreakdown,
    };
  }, [bookings, calendarMonth]);

  function handleExportCsv() {
    if (!filteredBookings.length) {
      setFeedback('Erro: Não há agendamentos para exportar com o filtro atual.');
      return;
    }
    const year = calendarMonth.getFullYear();
    const month = String(calendarMonth.getMonth() + 1).padStart(2, '0');
    exportBookingsToCsv(
      filteredBookings,
      `song-transportes-agendamentos-${year}-${month}.csv`
    );
    setFeedback(`${filteredBookings.length} agendamento(s) exportado(s) para CSV.`);
  }

  if (authLoading) {
    return (
      <>
        <SiteHeader isAdminPage />
        <main className="container admin-main admin-main--auth">
          <div className="admin-form-card">Verificando sessão...</div>
        </main>
      </>
    );
  }

  if (!session) {
    return (
      <>
        <SiteHeader isAdminPage />
        <main className="container admin-main admin-main--auth">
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
            <button type="button" className="button button-ghost" onClick={navigateToHome}>
              Voltar ao site
            </button>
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
        <main className="container admin-main admin-main--auth">
          <div className="google-login-card google-login-card--standalone">
            <p>
              A conta <strong>{session.user.email}</strong> não tem permissão para acessar este painel.
            </p>
            <div className="admin-actions">
              <button type="button" className="button button-ghost" onClick={handleLogout}>
                ✕ Sair
              </button>
              <button type="button" className="button button-outline" onClick={navigateToHome}>
                Voltar ao site
              </button>
            </div>
          </div>
        </main>
      </>
    );
  }

  const statCards = [
    {
      key: 'todos',
      label: 'Total no mês',
      value: dashboardStats.total,
      hint: `${dashboardStats.completionRate}% de conclusão`,
      modifier: 'admin-stat-card--total',
    },
    {
      key: 'pendente',
      label: 'Pendentes',
      value: dashboardStats.pending,
      hint: 'Aguardando confirmação',
      modifier: 'admin-stat-card--pending',
    },
    {
      key: 'confirmado',
      label: 'Confirmados',
      value: dashboardStats.confirmed,
      hint: 'Serviços confirmados',
      modifier: 'admin-stat-card--confirmed',
    },
    {
      key: 'concluido',
      label: 'Concluídos',
      value: dashboardStats.completed,
      hint: `${dashboardStats.cancelled} cancelado(s)`,
      modifier: 'admin-stat-card--completed',
    },
  ];

  return (
    <>
      <SiteHeader isAdminPage />
      <main className="container admin-main">
        <header className="admin-header">
          <div>
            <h1>Agendamentos — Admin</h1>
            <button
              type="button"
              className="text-link"
              onClick={navigateToHome}
              style={{ background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}
            >
              ← Voltar para a página inicial
            </button>
          </div>

          <div className="admin-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setEditing(null);
                setShowCreateForm((prev) => {
                  const next = !prev;
                  if (next) {
                    setNewBooking({
                      ...INITIAL_BOOKING_FORM,
                      scheduled_date: selectedCalendarDate,
                    });
                    setOriginCep('');
                    setDestCep('');
                  }
                  return next;
                });
              }}
            >
              {showCreateForm ? 'Fechar formulário' : '+ Novo agendamento'}
            </button>
            <button type="button" className="button button-outline" onClick={handleExportCsv}>
              Exportar CSV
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

        <section className="admin-dashboard-section" aria-label="Resumo mensal dos agendamentos">
          <div className="admin-dashboard-heading">
            <div>
              <span className="admin-section-kicker">VISÃO GERAL</span>
              <h2>Resumo de agendamentos</h2>
              <p>
                Indicadores de <strong>{monthLabel}</strong> • clique em um card para filtrar a tabela
              </p>
            </div>
            <span className="admin-month-context">
              <span aria-hidden="true">▦</span> {monthLabel}
            </span>
          </div>

          <div className="admin-dashboard">
            {statCards.map((card) => {
              const isActive = statusFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setStatusFilter(card.key)}
                  className={`admin-stat-card ${card.modifier}`}
                  aria-pressed={isActive}
                  style={{
                    cursor: 'pointer',
                    textAlign: 'left',
                    borderColor: isActive ? 'var(--green-bright)' : undefined,
                    boxShadow: isActive
                      ? '0 0 0 2px rgba(59, 224, 78, 0.25), 0 15px 34px rgba(0, 0, 0, 0.28)'
                      : undefined,
                  }}
                >
                  <span>{card.label}</span>
                  <strong>{card.value}</strong>
                  <small>{card.hint}</small>
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 15,
              marginTop: 15,
            }}
          >
            {/* Fila operacional de hoje */}
            <article className="admin-form-card" style={{ marginBottom: 0, padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>Viagens de hoje</h3>
                <small style={{ color: 'var(--admin-muted)' }}>
                  {todayBookings.length} agendada(s)
                </small>
              </div>
              {todayBookings.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--admin-muted)' }}>
                  Nenhuma viagem ativa para hoje ({formatDateBR(todayIso)}).
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {todayBookings.slice(0, 4).map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.07)',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {normalizeTimeSlot(b.scheduled_time) || '—'} • {b.customer_name}
                        </strong>
                        <small style={{ color: 'var(--admin-muted)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {b.origin} → {b.destination}
                        </small>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        {b.status === 'pendente' && (
                          <button
                            type="button"
                            className="button button-primary"
                            style={{ padding: '6px 10px', fontSize: 11 }}
                            onClick={() => handleQuickStatus(b.id, 'confirmado')}
                          >
                            Confirmar
                          </button>
                        )}
                        <a
                          href={buildReminderWhatsappUrl(b)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button-ghost"
                          style={{ padding: '6px 10px', fontSize: 11 }}
                        >
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Distribuição por serviço */}
            <article className="admin-form-card" style={{ marginBottom: 0, padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>Distribuição por serviço</h3>
                <small style={{ color: 'var(--admin-muted)' }}>{monthLabel}</small>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {dashboardStats.serviceBreakdown.map((item) => (
                  <div key={item.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: 'var(--text-soft)' }}>{item.name}</span>
                      <strong>
                        {item.count} <small style={{ color: 'var(--admin-muted)', fontWeight: 500 }}>({item.percent}%)</small>
                      </strong>
                    </div>
                    <div
                      style={{
                        height: 6,
                        borderRadius: 999,
                        background: 'rgba(255, 255, 255, 0.08)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${item.percent}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: 'linear-gradient(90deg, var(--green), var(--green-bright))',
                          transition: 'width 0.3s ease',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="admin-form-card admin-calendar-card" style={{ marginTop: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h2 style={{ margin: 0, textTransform: 'capitalize' }}>{monthLabel}</h2>
              <small style={{ color: 'var(--admin-muted)' }}>
                Clique em um dia para agendar • Selecionado: {formatDateBR(selectedCalendarDate)}
              </small>
            </div>
            <div className="admin-actions">
              <button
                type="button"
                className="button button-ghost"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
              >
                ← Mês anterior
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setSelectedCalendarDate(todayIso);
                  setCalendarMonth(getMonthStart(todayIso));
                }}
              >
                Hoje
              </button>
              <button
                type="button"
                className="button button-ghost"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
              >
                Próximo mês →
              </button>
            </div>
          </div>

          <div className="admin-calendar-legend" aria-label="Legenda dos status">
            <span><i className="legend-dot legend-dot--pending" /> Pendente</span>
            <span><i className="legend-dot legend-dot--confirmed" /> Confirmado</span>
            <span><i className="legend-dot legend-dot--completed" /> Concluído</span>
            <span><i className="legend-dot legend-dot--cancelled" /> Cancelado</span>
          </div>

          <div className="admin-calendar-scroll">
            <div className="admin-calendar-grid">
              {WEEKDAYS_PT.map((weekday) => (
                <div key={weekday} className="admin-calendar-weekday">
                  {weekday}
                </div>
              ))}

              {monthCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="admin-calendar-empty" aria-hidden="true" />;
                }

                const dayItems = bookingsByDate.get(cell.iso) || [];
                const isSelected = cell.iso === selectedCalendarDate;
                const isToday = cell.iso === todayIso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    className={`admin-calendar-day${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${dayItems.length ? ' has-bookings' : ''}`}
                    onClick={() => handleSelectCalendarDay(cell.iso, true)}
                    aria-pressed={isSelected}
                    aria-label={`${formatDateBR(cell.iso)} — ${dayItems.length} agendamento(s)`}
                  >
                    <div className="admin-calendar-day-heading">
                      <span className="admin-calendar-date-number">{cell.day}</span>
                      {isToday && <span className="admin-calendar-today-label">HOJE</span>}
                      {dayItems.length > 0 && (
                        <span className="admin-calendar-count">{dayItems.length}</span>
                      )}
                    </div>

                    <div className="admin-calendar-events">
                      {dayItems.slice(0, 3).map((b) => {
                        const timeStr = normalizeTimeSlot(b.scheduled_time) || '—';
                        return (
                          <div
                            key={b.id}
                            className={`admin-calendar-event admin-calendar-event--${b.status}`}
                            title={`${timeStr} — ${b.customer_name} (${b.status})`}
                          >
                            <span className="admin-calendar-event-time">{timeStr}</span>
                            <span className="admin-calendar-event-name">{b.customer_name}</span>
                          </div>
                        );
                      })}
                      {dayItems.length > 3 && (
                        <span className="admin-calendar-more">+{dayItems.length - 3} outro(s)</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {showCreateForm && (
          <form onSubmit={handleCreateBooking} className="admin-form-card quote-box" style={{ marginTop: 20 }}>
            <h3>Novo agendamento — {formatDateBR(selectedCalendarDate)}</h3>

            <div className="admin-calendar-panel" style={{ marginBottom: 16 }}>
              <small style={{ display: 'block', marginBottom: 8, color: 'var(--admin-muted)' }}>
                Horários do dia ({bookedTimeMap.size} marcado(s) — clique em um horário livre para preencher):
              </small>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 8 }}>
                {TIME_SLOTS.map((slot) => {
                  const booked = bookedTimeMap.get(slot);
                  const isSelected = normalizeTimeSlot(newBooking.scheduled_time) === slot;

                  if (booked) {
                    const stStyle = getStatusStyle(booked.status);
                    return (
                      <div
                        key={slot}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: `1px solid ${stStyle.border}`,
                          background: stStyle.bg,
                          color: stStyle.text,
                          fontSize: 12,
                        }}
                      >
                        <strong>{slot} • Marcado</strong>
                        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {booked.customer_name} ({booked.status})
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`button ${isSelected ? 'button-primary' : 'button-outline'}`}
                      style={{ justifyContent: 'space-between', padding: '8px 10px', fontSize: 12 }}
                      onClick={() =>
                        setNewBooking((prev) => ({
                          ...prev,
                          scheduled_date: selectedCalendarDate,
                          scheduled_time: slot,
                        }))
                      }
                    >
                      <span>{slot}</span>
                      <span>Livre</span>
                    </button>
                  );
                })}
              </div>
            </div>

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
                CPF
                <input
                  type="text"
                  inputMode="numeric"
                  value={newBooking.customer_cpf}
                  onChange={(e) => setNewBooking({ ...newBooking, customer_cpf: formatCpf(e.target.value) })}
                  placeholder="000.000.000-00"
                  maxLength={14}
                />
              </label>

              <label>
                E-mail
                <input
                  type="email"
                  value={newBooking.customer_email}
                  onChange={(e) => setNewBooking({ ...newBooking, customer_email: e.target.value })}
                  placeholder="cliente@email.com"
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
                CEP da origem {loadingOriginCep ? '(buscando...)' : ''}
                <input
                  type="text"
                  inputMode="numeric"
                  value={originCep}
                  onChange={(e) => handleOriginCepChange(e.target.value)}
                  placeholder="00000-000"
                  maxLength={9}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                <label>
                  Origem *
                  <input
                    required
                    value={newBooking.origin}
                    onChange={(e) => setNewBooking({ ...newBooking, origin: e.target.value })}
                    placeholder="Rua, bairro, cidade - UF"
                  />
                </label>

                <label>
                  Nº
                  <input
                    type="text"
                    value={newBooking.origin_number}
                    onChange={(e) => setNewBooking({ ...newBooking, origin_number: e.target.value })}
                    placeholder="123"
                  />
                </label>
              </div>

              <label>
                CEP do destino {loadingDestCep ? '(buscando...)' : ''}
                <input
                  type="text"
                  inputMode="numeric"
                  value={destCep}
                  onChange={(e) => handleDestinationCepChange(e.target.value)}
                  placeholder="00000-000"
                  maxLength={9}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                <label>
                  Destino *
                  <input
                    required
                    value={newBooking.destination}
                    onChange={(e) => setNewBooking({ ...newBooking, destination: e.target.value })}
                    placeholder="Rua, bairro, cidade - UF"
                  />
                </label>

                <label>
                  Nº
                  <input
                    type="text"
                    value={newBooking.destination_number}
                    onChange={(e) => setNewBooking({ ...newBooking, destination_number: e.target.value })}
                    placeholder="456"
                  />
                </label>
              </div>

              <label>
                Data *
                <input
                  type="date"
                  required
                  value={newBooking.scheduled_date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setNewBooking({ ...newBooking, scheduled_date: nextDate });
                    if (nextDate) {
                      setSelectedCalendarDate(nextDate);
                      setCalendarMonth(getMonthStart(nextDate));
                    }
                  }}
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
                  setOriginCep('');
                  setDestCep('');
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
            placeholder="Buscar por cliente, telefone, CPF, e-mail, origem, destino ou data..."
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
                CPF
                <input
                  type="text"
                  inputMode="numeric"
                  value={editing.customer_cpf || ''}
                  onChange={(e) => setEditing({ ...editing, customer_cpf: formatCpf(e.target.value) })}
                  placeholder="000.000.000-00"
                  maxLength={14}
                />
              </label>
              <label>
                E-mail
                <input
                  type="email"
                  value={editing.customer_email || ''}
                  onChange={(e) => setEditing({ ...editing, customer_email: e.target.value })}
                  placeholder="cliente@email.com"
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                <label>
                  Origem
                  <input
                    required
                    value={editing.origin}
                    onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                  />
                </label>
                <label>
                  Nº
                  <input
                    type="text"
                    value={editing.origin_number || ''}
                    onChange={(e) => setEditing({ ...editing, origin_number: e.target.value })}
                    placeholder="123"
                  />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
                <label>
                  Destino
                  <input
                    required
                    value={editing.destination}
                    onChange={(e) => setEditing({ ...editing, destination: e.target.value })}
                  />
                </label>
                <label>
                  Nº
                  <input
                    type="text"
                    value={editing.destination_number || ''}
                    onChange={(e) => setEditing({ ...editing, destination_number: e.target.value })}
                    placeholder="456"
                  />
                </label>
              </div>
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
                  style={{
                    background: getStatusStyle(editing.status).bg,
                    borderColor: getStatusStyle(editing.status).border,
                    color: getStatusStyle(editing.status).text,
                  }}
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
                {paginatedBookings.map((b) => {
                  const stStyle = getStatusStyle(b.status);
                  return (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.customer_name}</strong>
                        <div>
                          <small style={{ color: 'var(--admin-muted)' }}>
                            {b.customer_phone} • {b.service}
                          </small>
                        </div>
                        {(b.customer_cpf || b.customer_email) && (
                          <div>
                            <small style={{ color: 'var(--admin-muted)' }}>
                              {[b.customer_cpf, b.customer_email].filter(Boolean).join(' • ')}
                            </small>
                          </div>
                        )}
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
                          style={{
                            background: stStyle.bg,
                            border: `1px solid ${stStyle.border}`,
                            color: stStyle.text,
                            borderRadius: 6,
                            padding: '4px 8px',
                            fontWeight: 600,
                          }}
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
                  );
                })}
                {!filteredBookings.length && (
                  <tr>
                    <td colSpan={5} style={{ padding: 28, textAlign: 'center', color: 'var(--admin-muted)' }}>
                      Nenhum agendamento encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="admin-pagination">
              <span>
                Exibindo {filteredBookings.length ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}–
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredBookings.length)} de {filteredBookings.length} agendamento(s)
              </span>
              <div className="admin-pagination-controls">
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  aria-label="Página anterior"
                >
                  ‹
                </button>
                <span style={{ minWidth: 72, textAlign: 'center' }}>
                  Página {currentPage} de {totalPages}
                </span>
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  aria-label="Próxima página"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}