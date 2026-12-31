import { supabase } from './lib/supabase';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import AdminPage from './Admin';
import SiteHeader from './components/SiteHeader';
import { DayPicker } from 'react-day-picker';
import { ptBR } from 'date-fns/locale';
import 'react-day-picker/style.css';
import {
  ArrowRight,
  X,
  Plane,
  CarFront,
  Package,
  ShieldCheck,
  Clock3,
  Handshake,
  MapPin,
  Mail,
  MessageCircle,
  Star,
  Quote,
  CheckCircle2,
  Send,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Route,
  Calendar as CalendarIcon,
} from 'lucide-react';

// --- CONFIGURAÇÃO E DADOS ---
const CONTACT = {
  phone: '5511973399265',
  formattedPhone: '(11) 9.7339-9265',
  email: 'songtransportes@gmail.com',
  region: 'Interior de São Paulo',
};

const MEDIA = {
  heroExecutive: '/images/hero-executivo.jpg',
  privateTravel: '/images/viagem-particular.jpg',
  documentsCourier: '/images/documentos-malotes.jpg',
  transportCargas: '/images/transportes-cargas.jpg',
};

const MAX_MEDIA_BYTES = 20 * 1024 * 1024; // 20 MB

const getWhatsappUrl = (
  message = 'Olá! Gostaria de solicitar um orçamento com a Song Transportes.'
) => `https://wa.me/${CONTACT.phone}?text=${encodeURIComponent(message)}`;

function formatDateBR(isoDate) {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

function toIsoDate(day) {
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-');
}

const QUICK_ROUTES = [
  { label: 'Aeroporto de Viracopos', destination: 'Aeroporto de Viracopos (VCP)' },
  { label: 'Aeroporto de Guarulhos', destination: 'Aeroporto de Guarulhos (GRU)' },
  { label: 'Aeroporto de Congonhas', destination: 'Aeroporto de Congonhas (CGH)' },
  { label: 'Interior de São Paulo', destination: 'Interior de São Paulo' },
];

const SERVICES = [
  {
    icon: Plane,
    image: MEDIA.heroExecutive,
    imageAlt: 'Sedã executivo preto próximo ao aeroporto ao entardecer',
    title: 'Viagens Executivas',
    text: 'Traslados com conforto, pontualidade e discrição para reuniões, eventos e voos.',
    tag: 'Aeroporto de Viracopos, Guarulhos e Congonhas',
  },
  {
    icon: CarFront,
    image: MEDIA.privateTravel,
    imageAlt: 'Veículo executivo em rodovia do interior de São Paulo',
    title: 'Viagens Particulares',
    text: 'Deslocamentos sob medida para você e sua família viajarem com tranquilidade.',
    tag: 'Atendimento sob consulta',
  },
  {
    icon: Package,
    image: MEDIA.documentsCourier,
    imageAlt: 'Documentos corporativos e malote em interior executivo',
    title: 'Documentos e Malotes',
    text: 'Coleta e entrega de documentos, contratos e volumes com responsabilidade e agilidade.',
    tag: 'Compromisso e agilidade',
  },
  {
    icon: Package,
    image: MEDIA.transportCargas,
    imageAlt: 'Transportes de cargas Jundiaí e região',
    title: 'Transporte de Cargas e Fretes',
    text: 'Soluções de transportes de cargas, fretes e entregas para atender às suas necessidades, com responsabilidade e segurança.',
    tag: 'Responsabilidade e segurança',
  },
];

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: 'Segurança',
    text: 'Condução responsável e cuidado em cada quilômetro.',
  },
  {
    icon: Sparkles,
    title: 'Conforto',
    text: 'Uma viagem tranquila e bem cuidada do início ao fim.',
  },
  {
    icon: Clock3,
    title: 'Pontualidade',
    text: 'Respeito rigoroso aos horários combinados.',
  },
  {
    icon: Handshake,
    title: 'Confiança',
    text: 'Atendimento direto, transparente e próximo.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Como solicito um orçamento e agendo uma viagem?',
    answer:
      'Você pode preencher o gerador rápido nesta página ou clicar nos botões de WhatsApp informando serviço, origem, destino, data e horário. Respondemos diretamente para confirmar os detalhes.',
  },
  {
    question: 'Quais regiões e destinos a Song Transportes atende?',
    answer:
      'Atendemos em todo o interior de São Paulo, incluindo traslados para aeroportos (como Viracopos, Guarulhos e Congonhas), viagens particulares e entregas de documentos e malotes.',
  },
  {
    question: 'Posso agendar coleta e entrega de documentos ou malotes?',
    answer:
      'Sim. Realizamos a coleta e a entrega de documentos, contratos, pequenos volumes e malotes com atenção e cuidado em cada etapa do trajeto.',
  },
  {
    question: 'Com quanta antecedência devo reservar?',
    answer:
      'Recomendamos entrar em contato com a maior antecedência possível para garantir disponibilidade no horário desejado, mas também verificamos demandas mais próximas conforme a agenda do dia.',
  },
];

// --- COMPONENTES ---

function Brand({ footer = false }) {
  return (
    <a
      className={`brand ${footer ? 'brand-footer' : ''}`}
      href="#inicio"
      aria-label="Song Transportes - início"
    >
      <img
        src="/images/logo-song.png"
        alt="Song Transportes"
        className="brand-logo-img"
      />
    </a>
  );
}

function Stars({ value = 5, size = 18, interactive = false, onChange }) {
  return (
    <div
      className={`stars ${interactive ? 'stars-interactive' : ''}`}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={`Avaliação: ${value} de 5 estrelas`}
    >
      {[1, 2, 3, 4, 5].map((starNumber) => {
        const isActive = starNumber <= value;
        return (
          <button
            key={starNumber}
            type="button"
            disabled={!interactive}
            onClick={() => onChange?.(starNumber)}
            aria-label={`${starNumber} estrela${starNumber > 1 ? 's' : ''}`}
            aria-pressed={interactive ? isActive : undefined}
            className={isActive ? 'star active' : 'star'}
          >
            <Star
              size={size}
              fill={isActive ? 'currentColor' : 'none'}
              strokeWidth={2.2}
            />
          </button>
        );
      })}
    </div>
  );
}

function Hero() {
  return (
    <section className="hero" id="inicio">
      <div className="hero-ambient" aria-hidden="true" />

      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="eyebrow">
            <span /> TRANSPORTE EXECUTIVO &amp; LOGÍSTICA
          </span>

          <h1>
            Seu destino,
            <br />
            <em>Nossa Responsabilidade.</em>
          </h1>

          <p>
            Traslados executivos, viagens particulares e logística de entregas, com compromisso,
            segurança e pontualidade em todo o interior de São Paulo.
          </p>

          <div className="hero-actions">
            <a className="button button-primary" href="#contato">
              <MessageCircle size={20} />
              Solicite um orçamento
              <ArrowRight size={18} />
            </a>

            <a className="button button-ghost" href="#servicos">
              Ver serviços
            </a>
          </div>

          <div className="hero-points">
            <span>
              <ShieldCheck size={16} /> Segurança
            </span>
            <span>
              <Clock3 size={16} /> Pontualidade
            </span>
            <span>
              <CheckCircle2 size={16} /> Confiança
            </span>
          </div>
        </div>

        <div className="hero-media">
          <div className="hero-frame">
            <img
              src="/images/hero-frame.png"
              alt="Veículo executivo preto"
              loading="eager"
            />

            <div className="hero-frame-overlay" />

            <div className="hero-badge-card">
              <span className="hero-badge-dot" />
              <div>
                <strong>Atendimento sob medida</strong>
                <small>Interior de SP • Viracopos e região</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-bottom">
        <div className="container hero-bottom-inner">
          <span>
            <MapPin size={17} /> Atendimento em todo o {CONTACT.region}
          </span>

          <span className="hero-bottom-divider" aria-hidden="true" />

          <span>
            <Clock3 size={17} /> Agendamento rápido e direto pelo WhatsApp
          </span>
        </div>
      </div>
    </section>
  );
}


function ServicesSection() {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  function scrollToIndex(index) {
    const track = trackRef.current;
    if (!track) return;

    const cards = track.querySelectorAll('.service-card');
    if (!cards.length) return;

    const safeIndex = (index + cards.length) % cards.length;
    const target = cards[safeIndex];

    if (target) {
      track.scrollTo({
        left: target.offsetLeft - track.offsetLeft,
        behavior: 'smooth',
      });
      setActiveIndex(safeIndex);
    }
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');

    // No desktop, os serviços ficam estáticos.
    if (desktop.matches || isPaused) return;

    const interval = setInterval(() => {
      scrollToIndex(activeIndex + 1);
    }, 4000);

    return () => clearInterval(interval);
  }, [activeIndex, isPaused]);

  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;

    const cards = Array.from(track.querySelectorAll('.service-card'));
    const trackLeft = track.scrollLeft + track.offsetLeft;

    let closestIndex = 0;
    let minDistance = Infinity;

    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - trackLeft);
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = index;
      }
    });

    setActiveIndex(closestIndex);
  }

  return (
    <section
      className="section services-section"
      id="servicos"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
    <style>{`
        /* DESKTOP: imagens visíveis e serviços estáticos */
        @media (min-width: 1024px) {
          .services-section .service-carousel-track {
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 24px;
            overflow: visible !important;
            scroll-snap-type: none !important;
          }

          .services-section .service-card {
            width: auto !important;
            min-width: 0 !important;
            transform: none !important;
          }

          .services-section .service-media {
            display: block !important;
          }

          .services-section .carousel-controls,
          .services-section .carousel-dots {
            display: none !important;
          }
        }
      `}</style>

      <div className="container">
        <div className="services-top-row">
          <div className="section-heading">
            <span className="eyebrow">
              <span /> COMO PODEMOS AJUDAR
            </span>
            <h2>
              Nossos <em>Serviços</em>
            </h2>
            <p>
              Soluções de mobilidade e transporte pensadas para acompanhar a sua
              rotina.
            </p>
          </div>

          <div className="carousel-controls" aria-label="Controles do carrossel">
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollToIndex(activeIndex - 1)}
              aria-label="Serviço anterior"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="carousel-btn"
              onClick={() => scrollToIndex(activeIndex + 1)}
              aria-label="Próximo serviço"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>

        <div
          className="service-carousel-track"
          ref={trackRef}
          onScroll={handleScroll}
        >
          {SERVICES.map(
            ({ icon: Icon, image, imageAlt, title, text, tag }, index) => (
              <article className="service-card" key={title}>
                <div className="service-media">
                  <img src={image} alt={imageAlt} loading="lazy" />
                  <span className="service-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="service-body">
                  <div className="service-header-row">
                    <span className="service-icon">
                      <Icon size={22} />
                    </span>
                    <span className="service-tag">{tag}</span>
                  </div>

                  <h3>{title}</h3>
                  <p>{text}</p>

                  <a
                    href={getWhatsappUrl(
                      `Olá! Gostaria de saber mais sobre ${title.toLowerCase()}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link"
                  >
                    <span>Consultar serviço</span>
                    <ArrowRight size={16} />
                  </a>
                </div>
              </article>
            )
          )}
        </div>

        <div className="carousel-dots" role="tablist" aria-label="Ir para serviço">
          {SERVICES.map((service, index) => (
            <button
              key={service.title}
              type="button"
              role="tab"
              aria-selected={activeIndex === index}
              aria-label={`Ir para ${service.title}`}
              className={`carousel-dot ${activeIndex === index ? 'active' : ''}`}
              onClick={() => scrollToIndex(index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function AboutSection() {
  return (
    <section className="about-section" id="sobre">
      <div className="container about-grid">
        <div className="about-art">
          <div className="about-logo-stage">
            <img
              src="/images/logo-song.png"
              alt="Song Transportes"
              className="about-logo-img"
            />
          </div>
        </div>

        <div className="about-copy">
          <span className="eyebrow">
            <span /> SOBRE A SONG
          </span>

          <h2>
            Seu destino, <em>Nossa Responsabilidade.</em>
          </h2>

          <p className="about-lead">
            A Song Transportes, fundada em 2026, nasceu para conectar pessoas,
            transportar cargas e oferecer soluções de transporte com segurança,
            compromisso e confiança em todo o interior de São Paulo.
          </p>

          <p className="about-body">
            Atendemos viagens executivas, deslocamentos particulares, traslados
            para aeroportos, entregas de documentos e malotes e transporte de
            cargas, com orçamentos e agendamentos ágeis pelo WhatsApp.
          </p>

          <div className="about-actions">
            <a
              className="button button-primary"
              href={getWhatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
            >
              Fale com a Song Transportes <ArrowRight size={18} />
            </a>

            <a className="button button-outline" href="#contato">
              Solicitar orçamento
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function BenefitsSection() {
  return (
    <section className="benefits-section">
      <div className="container">
        <div className="section-heading compact">
          <span className="eyebrow">
            <span /> NOSSO COMPROMISSO
          </span>
          <h2>
            Por que escolher a <em>Song Transportes?</em>
          </h2>
        </div>

        <div className="benefit-grid">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <div className="benefit" key={title}>
              <span className="benefit-icon">
                <Icon size={25} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="section faq-section" id="faq">
      <div className="container faq-container">
        <div className="section-heading">
          <span className="eyebrow">
            <span /> DÚVIDAS FREQUENTES
          </span>
          <h2>
            Perguntas <em>Comuns</em>
          </h2>
          <p>
            Informações objetivas para facilitar seu agendamento antes mesmo da
            viagem.
          </p>
        </div>

        <div className="faq-list">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                className={`faq-item ${isOpen ? 'open' : ''}`}
                key={item.question}
              >
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                >
                  <span>{item.question}</span>
                  <ChevronDown size={19} className="faq-chevron" />
                </button>
                {isOpen && (
                  <div className="faq-panel">
                    <p>{item.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ReviewsSection() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', rating: 5, comment: '' });
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [showAll, setShowAll] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadReviews() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('reviews')
        .select('id, name, rating, comment, media_url, media_type, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!active) return;

      if (error) {
        console.error('Erro ao carregar avaliações:', error);
        setFeedback(`Erro ao carregar (${error.code || 'sem código'}): ${error.message}`);
      } else if (Array.isArray(data)) {
        setReviews(data);
      }
      setLoading(false);
    }

    loadReviews();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mediaFile) {
      setMediaPreview(null);
      return;
    }

    const url = URL.createObjectURL(mediaFile);
    const kind = mediaFile.type.startsWith('video/') ? 'video' : 'image';
    setMediaPreview({ url, kind });

    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);

  useEffect(() => {
    if (!lightboxImage) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setLightboxImage(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxImage]);

  const average = useMemo(() => {
    if (!reviews.length) return 0;
    return reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length;
  }, [reviews]);

  const visibleReviews = showAll ? reviews : reviews.slice(0, 3);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    setFeedback('');

    if (!file) {
      setMediaFile(null);
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      event.target.value = '';
      setFeedback('Envie apenas um arquivo de imagem ou vídeo.');
      return;
    }

    if (file.size > MAX_MEDIA_BYTES) {
      event.target.value = '';
      setFeedback('O arquivo deve ter no máximo 20 MB.');
      return;
    }

    setMediaFile(file);
  }

  function clearMedia() {
    setMediaFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback('');

    const cleanName = form.name.trim();
    const cleanComment = form.comment.trim();
    if (!cleanName || cleanComment.length < 5) return;

    if (!supabase) {
      setFeedback('Configure as variáveis do Supabase no arquivo .env para salvar avaliações.');
      return;
    }

    setSubmitting(true);

    let mediaUrl = null;
    let mediaType = null;

    if (mediaFile) {
      const ext =
        mediaFile.name.split('.').pop()?.toLowerCase() ||
        (mediaFile.type.startsWith('video/') ? 'mp4' : 'jpg');
      const filePath = `${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('review-media')
        .upload(filePath, mediaFile, {
          contentType: mediaFile.type,
          upsert: false,
        });

      if (uploadError) {
        setSubmitting(false);
        console.error('Erro no upload de mídia:', uploadError);
        setFeedback(`Erro ao enviar mídia: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('review-media')
        .getPublicUrl(filePath);

      mediaUrl = publicUrlData?.publicUrl || null;
      mediaType = mediaFile.type.startsWith('video/') ? 'video' : 'image';
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert([
        {
          name: cleanName,
          rating: form.rating,
          comment: cleanComment,
          media_url: mediaUrl,
          media_type: mediaType,
        },
      ])
      .select('id, name, rating, comment, media_url, media_type, created_at')
      .single();

    setSubmitting(false);

    if (error) {
      console.error('Erro ao salvar avaliação:', error);
      setFeedback(`Erro ao salvar (${error.code || 'sem código'}): ${error.message}`);
      return;
    }

    setReviews((prev) => [data, ...prev]);
    setForm({ name: '', rating: 5, comment: '' });
    clearMedia();
    setFeedback('Avaliação publicada com sucesso! Obrigado por compartilhar sua experiência.');
  }

  return (
    <section className="reviews-section section" id="avaliacoes">
      <div className="container">
        <div className="section-heading">
          <span className="eyebrow">
            <span /> A EXPERIÊNCIA DE QUEM VIAJA COM A GENTE
          </span>
          <h2>
            O que dizem Nossos <em>Clientes</em>
          </h2>
          <p>Sua opinião ajuda a Song Transportes a evoluir continuamente.</p>
        </div>

        <div className="reviews-layout">
          <div className="rating-summary">
            <span className="summary-label">AVALIAÇÃO DOS CLIENTES</span>
            <div className="rating-number">
              {reviews.length ? average.toFixed(1).replace('.', ',') : '—'}
            </div>
            <Stars value={reviews.length ? Math.round(average) : 0} size={22} />
            <p>
              {loading
                ? 'Carregando avaliações...'
                : reviews.length
                  ? `${reviews.length} avaliação${reviews.length > 1 ? 'ões' : ''} publicada${reviews.length > 1 ? 's' : ''}`
                  : 'Seja o primeiro a avaliar'}
            </p>
            <div className="rating-note">
              <Star size={15} fill="currentColor" />
              <span>Avaliações reais verificadas de clientes.</span>
            </div>
          </div>

          <div className="review-list">
            {loading ? (
              <div className="empty-reviews">
                <strong>Carregando depoimentos...</strong>
                <span>Buscando avaliações recentes dos nossos passageiros.</span>
              </div>
            ) : reviews.length > 0 ? (
              <>
                {visibleReviews.map((review) => (
                  <article className="review-card" key={review.id}>
                    <Quote className="quote-icon" size={22} />
                    <Stars value={review.rating} size={16} />
                    <p>“{review.comment}”</p>

                    {review.media_url && review.media_type === 'image' && (
                      <div className="review-media">
                        <img
                          src={review.media_url}
                          alt={`Foto enviada por ${review.name}`}
                          className="review-media-img"
                          loading="lazy"
                          onClick={() =>
                            setLightboxImage({
                              src: review.media_url,
                              alt: `Foto enviada por ${review.name}`,
                            })
                          }
                        />
                      </div>
                    )}

                    {review.media_url && review.media_type === 'video' && (
                      <div className="review-media">
                        <video src={review.media_url} controls preload="metadata" />
                      </div>
                    )}

                    <div className="review-author">
                      <span className="avatar">
                        {review.name?.charAt(0)?.toUpperCase() || 'C'}
                      </span>
                      <div>
                        <strong>{review.name}</strong>
                        <small>
                          {new Date(review.created_at).toLocaleDateString('pt-BR')}
                        </small>
                      </div>
                    </div>
                  </article>
                ))}
                {reviews.length > 3 && (
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => setShowAll((prev) => !prev)}
                  >
                    {showAll
                      ? 'Mostrar menos'
                      : `Ver todas as ${reviews.length} avaliações`}
                  </button>
                )}
              </>
            ) : (
              <div className="empty-reviews">
                <Star size={24} />
                <strong>As primeiras avaliações começam aqui.</strong>
                <span>
                  Compartilhe como foi sua experiência com a Song Transportes.
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="review-form-wrap">
          <div>
            <span className="eyebrow">
              <span /> CONTE SUA EXPERIÊNCIA
            </span>
            <h3>Deixe sua avaliação</h3>
            <p>
              Selecione uma nota, conte como foi o atendimento e, se quiser,
              anexe uma foto ou vídeo.
            </p>
          </div>

          <form className="review-form" onSubmit={handleSubmit}>
            <label>
              Seu nome
              <input
                required
                minLength={2}
                maxLength={60}
                disabled={submitting}
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Como podemos chamar você?"
              />
            </label>

            <label>
              Sua nota
              <Stars
                interactive={!submitting}
                value={form.rating}
                onChange={(rating) => setForm((prev) => ({ ...prev, rating }))}
                size={27}
              />
            </label>

            <label className="full-field">
              Seu comentário
              <textarea
                required
                minLength={5}
                maxLength={700}
                rows={3}
                disabled={submitting}
                value={form.comment}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, comment: e.target.value }))
                }
                placeholder="Conte como foi sua experiência..."
              />
            </label>

            <div className="full-field review-upload-box">
              <label htmlFor="review-media-input">
                Foto ou vídeo (opcional — até 20 MB)
              </label>
              <input
                ref={fileInputRef}
                id="review-media-input"
                type="file"
                accept="image/*,video/*"
                disabled={submitting}
                onChange={handleFileChange}
              />

              {mediaPreview && (
                <div className="review-preview">
                  {mediaPreview.kind === 'image' ? (
                    <img src={mediaPreview.url} alt="Prévia da foto selecionada" />
                  ) : (
                    <video src={mediaPreview.url} controls />
                  )}
                  <button
                    type="button"
                    className="button button-ghost"
                    onClick={clearMedia}
                    disabled={submitting}
                  >
                    Remover mídia
                  </button>
                </div>
              )}
            </div>

            <div className="form-bottom">
              <span className="form-feedback" role="status" aria-live="polite">
                {feedback}
              </span>
              <button
                className="button button-primary"
                type="submit"
                disabled={submitting}
              >
                {submitting ? 'Enviando...' : 'Enviar avaliação'}{' '}
                <Send size={17} />
              </button>
            </div>
          </form>
        </div>
      </div>

      {lightboxImage && (
        <div
          className="lightbox-overlay"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da foto"
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setLightboxImage(null)}
            aria-label="Fechar foto ampliada"
          >
            <X size={22} />
          </button>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.alt}
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}

async function lookupViaCep(rawCep) {
  const digits = String(rawCep || '').replace(/\D/g, '').slice(0, 8);
  const formatted =
    digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

  if (digits.length !== 8) {
    return { digits, formatted, street: null, status: 'idle' };
  }

  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    if (!res.ok) {
      return { digits, formatted, street: null, status: 'error' };
    }
    const data = await res.json();
    if (data.erro) {
      return { digits, formatted, street: null, status: 'not_found' };
    }

    const parts = [
      data.logradouro,
      data.bairro,
      data.localidade && data.uf ? `${data.localidade} - ${data.uf}` : data.localidade,
    ].filter(Boolean);

    return {
      digits,
      formatted,
      street: parts.join(', '),
      status: 'ok',
    };
  } catch {
    return { digits, formatted, street: null, status: 'error' };
  }
}

function formatAddressWithNumber(address, number) {
  const base = String(address || '').trim();
  const num = String(number || '').trim();
  if (!base) return '';
  return num ? `${base}, N.º ${num}` : base;
}

function QuoteCtaSection() {
  const [quote, setQuote] = useState({
    service: 'Viagens Executivas',
    originCep: '',
    origin: '',
    originNumber: '',
    destinationCep: '',
    destination: '',
    destinationNumber: '',
    date: '',
    time: '',
    passengers: '1 passageiro',
    luggage: 'Sem malas',
  });
  const [cepStatus, setCepStatus] = useState({
    origin: '',
    destination: '',
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const datePickerRef = useRef(null);

  useEffect(() => {
    if (!calendarOpen) return;

    function handleOutsideClick(event) {
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(event.target)
      ) {
        setCalendarOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setCalendarOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [calendarOpen]);

  const selectedDateObj = quote.date
    ? new Date(`${quote.date}T12:00:00`)
    : undefined;

  const todayStart = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);

  function handleQuickRoute(destination) {
    setQuote((prev) => ({ ...prev, destination }));
  }

  async function handleOriginCepChange(rawValue) {
    const digits = String(rawValue || '').replace(/\D/g, '').slice(0, 8);
    const formatted =
      digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

    setQuote((prev) => ({ ...prev, originCep: formatted }));

    if (digits.length < 8) {
      setCepStatus((prev) => ({ ...prev, origin: '' }));
      return;
    }

    setCepStatus((prev) => ({ ...prev, origin: 'Buscando rua...' }));
    const result = await lookupViaCep(digits);

    if (result.status === 'ok' && result.street) {
      setQuote((prev) => ({ ...prev, origin: result.street }));
      setCepStatus((prev) => ({ ...prev, origin: 'Rua preenchida' }));
    } else if (result.status === 'not_found') {
      setCepStatus((prev) => ({ ...prev, origin: 'CEP não encontrado' }));
    } else {
      setCepStatus((prev) => ({ ...prev, origin: 'Erro ao consultar CEP' }));
    }
  }

  async function handleDestinationCepChange(rawValue) {
    const digits = String(rawValue || '').replace(/\D/g, '').slice(0, 8);
    const formatted =
      digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;

    setQuote((prev) => ({ ...prev, destinationCep: formatted }));

    if (digits.length < 8) {
      setCepStatus((prev) => ({ ...prev, destination: '' }));
      return;
    }

    setCepStatus((prev) => ({ ...prev, destination: 'Buscando rua...' }));
    const result = await lookupViaCep(digits);

    if (result.status === 'ok' && result.street) {
      setQuote((prev) => ({ ...prev, destination: result.street }));
      setCepStatus((prev) => ({ ...prev, destination: 'Rua preenchida' }));
    } else if (result.status === 'not_found') {
      setCepStatus((prev) => ({ ...prev, destination: 'CEP não encontrado' }));
    } else {
      setCepStatus((prev) => ({ ...prev, destination: 'Erro ao consultar CEP' }));
    }
  }

  function handleQuoteSubmit(event) {
    event.preventDefault();
    const formattedDate = formatDateBR(quote.date);
    const fullOrigin = formatAddressWithNumber(quote.origin, quote.originNumber);
    const fullDestination = formatAddressWithNumber(
      quote.destination,
      quote.destinationNumber
    );

    const parts = [
      'Olá! Gostaria de solicitar um orçamento com a Song Transportes.',
      `Serviço: ${quote.service}`,
      `CEP de origem: ${quote.originCep.trim() || 'Não informado'}`,
      `Origem: ${fullOrigin}`,
      `CEP de destino: ${quote.destinationCep.trim() || 'Não informado'}`,
      `Destino: ${fullDestination}`,
      formattedDate ? `Data prevista: ${formattedDate}` : null,
      quote.time ? `Horário previsto: ${quote.time}` : null,
      `Passageiros: ${quote.passengers}`,
      `Malas: ${quote.luggage}`,
    ].filter(Boolean);

    window.open(getWhatsappUrl(parts.join('\n')), '_blank', 'noopener,noreferrer');
  }

  return (
    <section className="contact-cta" id="contato">
      <div className="container quote-grid">
        <div className="contact-inner">
          <span className="eyebrow">
            <span /> ORÇAMENTO RÁPIDO
          </span>
          <h2>
            Seu próximo destino começa <em>aqui.</em>
          </h2>
          <p>
            Preencha os dados ou escolha um destino frequente para abrir o
            WhatsApp com a mensagem pronta.
          </p>

          <div className="quick-routes" aria-label="Destinos frequentes">
            <span className="quick-routes-label">
              <Route size={14} /> Destinos comuns:
            </span>
            <div className="quick-routes-chips">
              {QUICK_ROUTES.map((route) => (
                <button
                  key={route.label}
                  type="button"
                  className={`route-chip ${quote.destination === route.destination ? 'active' : ''}`}
                  onClick={() => handleQuickRoute(route.destination)}
                >
                  {route.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form className="quote-box" onSubmit={handleQuoteSubmit}>
          <div className="quote-fields">
            <label>
              Tipo de serviço
              <select
                value={quote.service}
                onChange={(e) =>
                  setQuote((prev) => ({ ...prev, service: e.target.value }))
                }
              >
                <option value="Viagens executivas">Viagens Executivas</option>
                <option value="Viagens particulares">Viagens Particulares</option>
                <option value="Documentos e malotes">Documentos e Malotes</option>
                <option value="Transporte de cargas e fretes">
                  Transporte de cargas e fretes
                </option>
              </select>
            </label>

            <div className="date-picker-wrapper" ref={datePickerRef}>
              <label>
                Data prevista
                <button
                  type="button"
                  className={`date-picker-trigger ${calendarOpen ? 'is-open' : ''}`}
                  aria-expanded={calendarOpen}
                  onClick={() => setCalendarOpen((prev) => !prev)}
                >
                  <span className="date-picker-left">
                    <CalendarIcon size={17} className="date-picker-icon" />
                    <span className={quote.date ? 'has-value' : 'placeholder'}>
                      {formatDateBR(quote.date) || 'Escolher no calendário'}
                    </span>
                  </span>
                  <span className="date-picker-badge">
                    <ChevronDown
                      size={16}
                      className={`date-picker-chevron ${calendarOpen ? 'rotated' : ''}`}
                    />
                  </span>
                </button>
              </label>

              {calendarOpen && (
                <div className="date-popover">
                  <div className="date-popover-header">
                    <span>Selecione a data da viagem</span>
                  </div>
                  <DayPicker
                    mode="single"
                    locale={ptBR}
                    selected={selectedDateObj}
                    disabled={{ before: todayStart }}
                    onSelect={(day) => {
                      if (!day) return;
                      setQuote((prev) => ({ ...prev, date: toIsoDate(day) }));
                      setCalendarOpen(false);
                    }}
                  />
                  {quote.date && (
                    <button
                      type="button"
                      className="date-clear-btn"
                      onClick={() => {
                        setQuote((prev) => ({ ...prev, date: '' }));
                        setCalendarOpen(false);
                      }}
                    >
                      Limpar data
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Esquerda: CEP de origem */}
            <label>
              CEP de origem {cepStatus.origin ? `(${cepStatus.origin})` : ''}
              <input
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={9}
                value={quote.originCep}
                onChange={(e) => handleOriginCepChange(e.target.value)}
                placeholder="Ex.: 13201-000"
                style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}
              />
            </label>

            {/* Direita: Origem + N.º no final */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 72px', gap: 8 }}>
              <label>
                Origem *
                <textarea
                  required
                  maxLength={120}
                  rows={1}
                  value={quote.origin}
                  onChange={(e) =>
                    setQuote((prev) => ({ ...prev, origin: e.target.value }))
                  }
                  placeholder="Rua, bairro, cidade - UF"
                />
              </label>
              <label>
                N.º
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={quote.originNumber}
                  onChange={(e) =>
                    setQuote((prev) => ({ ...prev, originNumber: e.target.value }))
                  }
                  placeholder="123"
                />
              </label>
            </div>

            {/* Esquerda: CEP de destino */}
            <label>
              CEP de destino {cepStatus.destination ? `(${cepStatus.destination})` : ''}
              <input
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={9}
                value={quote.destinationCep}
                onChange={(e) => handleDestinationCepChange(e.target.value)}
                placeholder="Ex.: 13010-000"
                style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}
              />
            </label>

            {/* Direita: Destino + N.º no final */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 72px', gap: 8 }}>
              <label>
                Destino *
                <textarea
                  required
                  maxLength={120}
                  rows={1}
                  value={quote.destination}
                  onChange={(e) =>
                    setQuote((prev) => ({ ...prev, destination: e.target.value }))
                  }
                  placeholder="Rua, bairro, cidade - UF"
                />
              </label>
              <label>
                N.º
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={quote.destinationNumber}
                  onChange={(e) =>
                    setQuote((prev) => ({
                      ...prev,
                      destinationNumber: e.target.value,
                    }))
                  }
                  placeholder="456"
                />
              </label>
            </div>

            <label>
              Horário previsto
              <input
                type="time"
                value={quote.time}
                onChange={(e) =>
                  setQuote((prev) => ({ ...prev, time: e.target.value }))
                }
              />
            </label>

            <label>
              Passageiros
              <select
                value={quote.passengers}
                onChange={(e) =>
                  setQuote((prev) => ({ ...prev, passengers: e.target.value }))
                }
              >
                <option value="1 passageiro">1 passageiro</option>
                <option value="2 passageiros">2 passageiros</option>
                <option value="3 passageiros">3 passageiros</option>
                <option value="4 passageiros">4 passageiros</option>
              </select>
            </label>

            <label className="full-field">
              Malas / volumes
              <select
                value={quote.luggage}
                onChange={(e) =>
                  setQuote((prev) => ({ ...prev, luggage: e.target.value }))
                }
              >
                <option value="Sem malas">Sem malas</option>
                <option value="1 mala">1 mala</option>
                <option value="2 malas">2 malas</option>
                <option value="3 malas">3 malas</option>
                <option value="4 ou mais malas">4 ou mais malas</option>
              </select>
            </label>
          </div>

          <button className="button button-primary button-light quote-submit" type="submit">
            <MessageCircle size={19} />
            Enviar orçamento no WhatsApp
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand footer />
          <p>
            Movendo seu mundo com segurança, conforto, agilidade e compromisso.
          </p>
        </div>

        <div className="footer-col">
          <h4>CONTATO</h4>
          <a
            href={getWhatsappUrl()}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} /> {CONTACT.formattedPhone}
          </a>
          <a href={`mailto:${CONTACT.email}`}>
            <Mail size={17} /> {CONTACT.email}
          </a>
        </div>

        <div className="footer-col">
          <h4>ATENDIMENTO</h4>
          <span>
            <MapPin size={17} /> {CONTACT.region}
          </span>
          <a href="#servicos">
            Conheça nossos serviços <ArrowRight size={15} />
          </a>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} Song Transportes. Todos os direitos
          reservados.
        </span>
        <a href="#inicio">Voltar ao topo ↑</a>
      </div>
    </footer>
  );
}

export default function App() {
  if (window.location.pathname.startsWith('/admin')) {
    return <AdminPage />;
  }

  return (
    <>
      <SiteHeader isAdminPage={false} />
      <main>
        <Hero />
        <ServicesSection />
        <AboutSection />
        <BenefitsSection />
        <FaqSection />
        <ReviewsSection />
        <QuoteCtaSection />
      </main>
      <Footer />
      <a
        href={getWhatsappUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-whatsapp"
        aria-label="Falar com a Song Transportes no WhatsApp"
      >
        <MessageCircle size={26} />
      </a>
    </>
  );
}