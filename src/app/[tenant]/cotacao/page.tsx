import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Checkout } from "@/components/Checkout";
import { MetaPixel } from "@/components/MetaPixel";
import { getTenant } from "@/tenants";
import { plateLookupEnabled } from "@/lib/vehicles";
import { whatsappLink } from "@/lib/format";
import { inspectionMode } from "@/lib/inspection/service";

type Props = { params: Promise<{ tenant: string }> };

const DEFAULT_HEADLINE = "Proteja seu veículo e veja o preço agora";
const DEFAULT_SUB = "Cotação online em menos de 1 minuto, sem compromisso.";

/** O que a própria página garante, para qualquer associação. */
const PROMISES = ["Preço na hora", "Sem compromisso", "Atendimento pelo WhatsApp"];

const HOW = [
  { title: "Informe seu veículo", text: "Pela placa ou escolhendo marca, modelo e ano." },
  { title: "Compare os planos", text: "Veja o valor mensal e o que cada plano oferece." },
  { title: "Finalize a cotação", text: "Envie seus dados e fale com um consultor para a vistoria." },
];

const HOW_INSPECTION = {
  propria: { title: "Faça a vistoria pelo celular", text: "Envie seus dados e fotografe o veículo na hora, sem sair de casa." },
  "app-visto": { title: "Faça a vistoria pelo app", text: "Envie seus dados e fotografe o veículo pelo app Visto, sem sair de casa." },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = getTenant((await params).tenant);
  if (!tenant) return {};
  const { branding } = tenant;
  return {
    title: `Cotação | ${branding.name}`,
    description: branding.subheadline ?? DEFAULT_SUB,
    icons: branding.faviconUrl ? [{ url: branding.faviconUrl }] : undefined,
  };
}

function Check() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden>
      <path d="M7.6 13.4 4.2 10l-1.2 1.2 4.6 4.6 9.4-9.4-1.2-1.2z" fill="currentColor" />
    </svg>
  );
}

function WhatsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"
      />
    </svg>
  );
}

export default async function CotacaoPage({ params }: Props) {
  const tenant = getTenant((await params).tenant);
  if (!tenant) notFound();
  const { branding } = tenant;
  // Pelo domínio do cliente, a API é chamada no mesmo domínio (ex.: /cotacao/api).
  const h = await headers();
  const viaClientDomain = h.get("x-cotacao-tenant") === tenant.slug;
  const apiBase = viaClientDomain ? `${h.get("x-cotacao-base") ?? ""}/api` : `/api/${tenant.slug}`;
  const mode = inspectionMode(tenant);
  const pageBase = viaClientDomain ? (h.get("x-cotacao-base") ?? "") : `/${tenant.slug}`;
  const benefits = branding.benefits ?? [];
  const wa = whatsappLink(branding.whatsapp, `Olá! Quero fazer uma cotação de proteção veicular com a ${branding.name}.`);
  const darkLogo = branding.logoLightUrl;

  return (
    <div
      className="lp"
      style={{
        ["--primary" as string]: branding.primaryColor,
        ["--accent" as string]: branding.accentColor ?? branding.primaryColor,
      }}
    >
      <header className="lp-top">
        <div className="lp-in lp-top-row">
          {darkLogo ? <img className="lp-logo" src={darkLogo} alt={branding.name} /> : <span className="lp-name">{branding.name}</span>}
          <div className="lp-top-actions">
            {branding.assistancePhone ? (
              <a className="lp-assist" href={`tel:${branding.assistancePhone.replace(/\D/g, "")}`}>
                <small>Assistência 24h</small>
                <strong>{branding.assistancePhone}</strong>
              </a>
            ) : null}
            <a className="lp-wa-top" href={wa} target="_blank" rel="noreferrer">
              <WhatsIcon />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-in lp-hero-grid">
          <div className="lp-pitch">
            <span className="lp-eyebrow">Cotação online</span>
            <h1 className="lp-title">{branding.headline ?? DEFAULT_HEADLINE}</h1>
            <p className="lp-sub">{branding.subheadline ?? DEFAULT_SUB}</p>
            <ul className="lp-checks">
              {(benefits.length ? benefits.map((b) => b.title) : PROMISES).map((t) => (
                <li key={t}><Check />{t}</li>
              ))}
            </ul>
            {benefits.length > 0 && (
              <div className="lp-promises">
                {PROMISES.map((p) => <span key={p}>{p}</span>)}
              </div>
            )}
          </div>
          <div className="lp-form" id="cotar">
            <Checkout
              tenant={tenant.slug}
              apiBase={apiBase}
              plateLookup={plateLookupEnabled(tenant)}
              coupons={tenant.crm.mode !== "power"}
              branding={branding}
              plans={tenant.pricing.plans}
              vehicleTypes={tenant.acceptance.vehicleTypes}
              usageTypes={tenant.acceptance.usageTypes}
              inspection={mode ? { mode, pageBase } : undefined}
            />
          </div>
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-in">
          <h2 className="lp-h2">Como funciona</h2>
          <ol className="lp-how">
            {(mode ? [...HOW.slice(0, 2), HOW_INSPECTION[mode]] : HOW).map((s, i) => (
              <li key={s.title}>
                <span className="lp-num">{i + 1}</span>
                <strong>{s.title}</strong>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {benefits.length > 0 && (
        <section className="lp-sec lp-sec-alt">
          <div className="lp-in">
            <h2 className="lp-h2">Por que escolher a {branding.name}</h2>
            <div className="lp-benefits">
              {benefits.map((b) => (
                <div key={b.title} className="lp-benefit">
                  <span className="lp-benefit-ico"><Check /></span>
                  <strong>{b.title}</strong>
                  {b.text ? <p>{b.text}</p> : null}
                </div>
              ))}
            </div>
            <p className="lp-fine">Coberturas, limites e condições seguem o plano escolhido e o regulamento da associação.</p>
          </div>
        </section>
      )}

      <section className="lp-cta">
        <div className="lp-in lp-cta-row">
          <div>
            <h2>Pronto para proteger seu veículo?</h2>
            <p>Leva menos de 1 minuto para ver o seu preço.</p>
          </div>
          <a className="lp-btn" href="#cotar">Fazer minha cotação</a>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-in lp-foot-row">
          {darkLogo ? <img className="lp-logo" src={darkLogo} alt={branding.name} /> : <span className="lp-name">{branding.name}</span>}
          <p>
            {branding.legalName ?? branding.name}
            {branding.cnpj ? ` · CNPJ ${branding.cnpj}` : ""}
            {branding.assistancePhone ? ` · Assistência 24h ${branding.assistancePhone}` : ""}
          </p>
        </div>
      </footer>

      <MetaPixel pixelId={tenant.metaPixelId} />

      <a className="lp-wa-float" href={wa} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp">
        <WhatsIcon />
      </a>
    </div>
  );
}
