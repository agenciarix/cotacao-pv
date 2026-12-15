import type { Metadata } from "next";
import { MetaPixel } from "@/components/MetaPixel";
import { LeadForm } from "@/components/landing/LeadForm";
import { DEMO_URL, SALES_PIXEL_ID } from "@/lib/site";
import s from "./landing.module.css";

export const metadata: Metadata = {
  title: "Cotação PV | Cotação online para associações de proteção veicular",
  description:
    "Seu associado faz a cotação sozinho, pela placa, com os preços do seu Power CRM e a marca da sua associação. O lead chega quente no seu CRM e no WhatsApp do consultor.",
  openGraph: {
    title: "Cotação PV | Sua associação cotando 24 horas por dia",
    description:
      "Checkout de cotação white label para associações de proteção veicular, integrado ao Power CRM.",
    url: "https://cotacaopv.com.br",
    siteName: "Cotação PV",
    locale: "pt_BR",
    type: "website",
  },
  icons: {
    icon: "/brand/favicon.svg",
    apple: "/brand/apple-icon.png",
  },
};

const PROBLEMS = [
  {
    t: "O lead esfria esperando o consultor",
    d: "A pessoa clica no anúncio às 22h, manda “quanto fica?” e só recebe resposta no dia seguinte. Nessa hora ela já pediu cotação em mais duas associações.",
  },
  {
    t: "Consultor gasta o dia cotando, não vendendo",
    d: "Pedir placa, consultar FIPE, montar valor no CRM e mandar print. Repetido dezenas de vezes por dia, inclusive para quem nunca ia fechar.",
  },
  {
    t: "Você paga o tráfego e não sabe o que ele trouxe",
    d: "O lead cai no WhatsApp sem origem. Fica impossível saber qual campanha gerou cotação e qual só gerou curioso.",
  },
];

const STEPS = [
  { n: "1", t: "Digita a placa", d: "Marca, modelo, ano e valor FIPE aparecem sozinhos. Sem formulário enorme." },
  { n: "2", t: "Vê o preço na hora", d: "Os planos e valores vêm direto do seu Power CRM, com a sua tabela e as suas regras." },
  { n: "3", t: "Escolhe o plano", d: "Compara coberturas, mensalidade e adesão lado a lado, no celular." },
  { n: "4", t: "Fecha com o consultor", d: "A cotação já está no Power e o cliente cai no WhatsApp da associação pronto para fechar." },
];

const FEATURES = [
  { i: "🔎", t: "Consulta pela placa", d: "Identifica o veículo e o código FIPE automaticamente, casado com o catálogo do Power." },
  { i: "⚡", t: "Preço real do Power CRM", d: "Nada de tabela copiada que fica desatualizada. Mudou no Power, mudou na cotação." },
  { i: "🎨", t: "Com a cara da sua associação", d: "Sua logo, suas cores, seus textos e seu endereço: suaassociacao.cotacaopv.com.br ou o seu próprio domínio." },
  { i: "📥", t: "Lead direto no CRM", d: "Cada cotação nasce no Power com a origem do lead, sem ninguém digitar nada." },
  { i: "📊", t: "Pixel do Meta no funil", d: "Eventos de lead, cotação e plano escolhido para otimizar suas campanhas por quem realmente cotou." },
  { i: "📱", t: "Feito para o celular", d: "É onde o seu associado está. Rápido, simples e sem baixar aplicativo." },
];

const SOON = [
  { t: "Pagamento online", d: "Adesão por PIX, cartão ou boleto dentro do checkout." },
  { t: "Vistoria online", d: "Fotos pelo celular com orientação passo a passo, data e localização." },
];

const COMPARE: [string, string][] = [
  ["Cotação só em horário comercial", "Cotação 24 horas, inclusive fim de semana"],
  ["Consultor pede placa, consulta FIPE e monta valor", "Cliente faz sozinho, pelo celular, em poucos minutos"],
  ["Lead digitado à mão no CRM (quando é)", "Cotação criada no Power automaticamente"],
  ["Anúncio levando para um WhatsApp genérico", "Anúncio levando para uma página que converte"],
  ["Sem saber qual campanha vendeu", "Origem do lead e Pixel do Meta em cada etapa"],
];

const PLANS = [
  {
    name: "Start",
    who: "Até 1.000 placas ativas",
    price: "397",
    items: ["500 consultas de placa por mês", "Todos os recursos da cotação online", "Vistoria online por + R$ 147/mês"],
  },
  {
    name: "Pro",
    who: "De 1.001 a 5.000 placas ativas",
    price: "697",
    items: ["2.000 consultas de placa por mês", "Todos os recursos da cotação online", "Vistoria online inclusa"],
    best: true,
  },
  {
    name: "Plus",
    who: "Acima de 5.000 placas ativas",
    price: "1.197",
    items: ["5.000 consultas de placa por mês", "Todos os recursos da cotação online", "Vistoria online inclusa"],
  },
];

const FAQ = [
  {
    q: "Preciso trocar de CRM?",
    a: "Não. A Cotação PV foi feita para quem usa o Power CRM. Os planos, preços e cotações ficam no Power, como já funcionam hoje.",
  },
  {
    q: "Os preços ficam iguais aos do meu Power?",
    a: "Sim. O valor é calculado pelo próprio Power na hora da cotação. Não existe uma segunda tabela para manter.",
  },
  {
    q: "Preciso ter site?",
    a: "Não. Sua associação ganha um endereço próprio (ex.: suaassociacao.cotacaopv.com.br). Se preferir, dá para usar um domínio seu.",
  },
  {
    q: "O que eu preciso enviar para começar?",
    a: "Logo, cores, WhatsApp de atendimento e o acesso à Power API da sua associação. A configuração é com a gente.",
  },
  {
    q: "Posso usar nos meus anúncios do Meta?",
    a: "Pode e deve. O link da cotação vai direto no anúncio e o Pixel do Meta recebe os eventos do funil para otimizar a campanha.",
  },
  {
    q: "Quanto custa?",
    a: "A mensalidade vai de R$ 397 a R$ 1.197, conforme o número de placas ativas da associação, mais a implantação. Os valores e a oferta de lançamento estão na seção de planos.",
  },
];

function Phone() {
  return (
    <div className={s.phone} aria-hidden="true">
      <div className={s.notch} />
      <div className={s.screen}>
        <div className={s.pBrand}><span className={s.pLogo} />Sua Associação</div>
        <div className={s.pSteps}><i className={s.on} /><i className={s.on} /><i /><i /></div>
        <div className={s.pPlate}>
          <small>BRASIL</small>
          <b>ABC1D23</b>
        </div>
        <div className={s.pCar}>Onix 1.0 LT · 2022 · FIPE R$ 72.400</div>
        <div className={`${s.pPlan} ${s.pBest}`}>
          <div><b>Completo</b><small>Colisão, roubo, terceiros</small></div>
          <span>R$ 189<small>/mês</small></span>
        </div>
        <div className={s.pPlan}>
          <div><b>Essencial</b><small>Roubo, furto, 24h</small></div>
          <span>R$ 119<small>/mês</small></span>
        </div>
        <div className={s.pPlan}>
          <div><b>Premium</b><small>+ carro reserva e vidros</small></div>
          <span>R$ 249<small>/mês</small></span>
        </div>
        <div className={s.pNote}>Valores ilustrativos</div>
        <div className={s.pBtn}>Quero este plano</div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className={s.page}>
      <MetaPixel pixelId={SALES_PIXEL_ID} />

      <header className={s.nav}>
        <div className={s.container}>
          <a href="#" className={s.logo}><img src="/brand/logo-fundo-escuro.svg" alt="Cotação PV" /></a>
          <nav>
            <a href="#como-funciona">Como funciona</a>
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
            <a href="#duvidas">Dúvidas</a>
            <a href="#contato" className={s.navCta}>Falar com a gente</a>
          </nav>
        </div>
      </header>

      <section className={s.hero}>
        <div className={`${s.container} ${s.heroGrid}`}>
          <div>
            <span className={s.kicker}>Para associações de proteção veicular que usam Power CRM</span>
            <h1>
              Sua associação cotando <em>24 horas por dia</em>, sem esperar o consultor responder.
            </h1>
            <p className={s.lead}>
              O cliente digita a placa, vê o preço real do seu Power CRM e escolhe o plano em poucos
              minutos. A cotação já nasce no CRM e o lead chega quente no WhatsApp do seu consultor.
            </p>
            <div className={s.ctas}>
              <a href="#contato" className={s.btn}>Quero na minha associação</a>
              <a href={DEMO_URL} target="_blank" rel="noopener" className={s.btnGhost}>Ver demonstração</a>
            </div>
            <ul className={s.checks}>
              <li>Com a sua marca</li>
              <li>Preços do seu Power</li>
              <li>Pronto para tráfego pago</li>
            </ul>
          </div>
          <Phone />
        </div>
      </section>

      <section className={s.section}>
        <div className={s.container}>
          <h2 className={s.h2}>Você paga pelo clique. <span>Quem responde primeiro leva o associado.</span></h2>
          <div className={s.grid3}>
            {PROBLEMS.map((p) => (
              <article key={p.t} className={s.problem}>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="como-funciona" className={`${s.section} ${s.alt}`}>
        <div className={s.container}>
          <span className={s.eyebrow}>Como funciona</span>
          <h2 className={s.h2}>Da placa ao plano escolhido, sem ninguém da sua equipe tocar no lead.</h2>
          <ol className={s.steps}>
            {STEPS.map((st) => (
              <li key={st.n}>
                <span className={s.stepN}>{st.n}</span>
                <h3>{st.t}</h3>
                <p>{st.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="recursos" className={s.section}>
        <div className={s.container}>
          <span className={s.eyebrow}>Recursos</span>
          <h2 className={s.h2}>Tudo o que a sua cotação online precisa. Nada que o seu consultor precise digitar.</h2>
          <div className={s.grid3}>
            {FEATURES.map((f) => (
              <article key={f.t} className={s.feature}>
                <span className={s.icon}>{f.i}</span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </article>
            ))}
          </div>
          <div className={s.soon}>
            <span className={s.soonTag}>Em breve</span>
            {SOON.map((f) => (
              <div key={f.t}>
                <b>{f.t}</b>
                <span>{f.d}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${s.section} ${s.dark}`}>
        <div className={s.container}>
          <h2 className={s.h2}>O mesmo anúncio. Um funil completamente diferente.</h2>
          <div className={s.compare}>
            <div className={s.colHead}>Hoje</div>
            <div className={`${s.colHead} ${s.colGood}`}>Com a Cotação PV</div>
            {COMPARE.map(([a, b]) => (
              <div key={a} className={s.compareRow}>
                <div className={s.bad}>{a}</div>
                <div className={s.good}>{b}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={s.section}>
        <div className={s.container}>
          <span className={s.eyebrow}>Implantação</span>
          <h2 className={s.h2}>Você manda a marca. A gente coloca no ar.</h2>
          <div className={s.grid3}>
            <article className={s.feature}>
              <span className={s.bigN}>01</span>
              <h3>Conversa rápida</h3>
              <p>Entendemos seus planos, regiões atendidas e como o seu time fecha a venda.</p>
            </article>
            <article className={s.feature}>
              <span className={s.bigN}>02</span>
              <h3>Configuração</h3>
              <p>Conectamos ao seu Power CRM e aplicamos logo, cores, textos e WhatsApp da associação.</p>
            </article>
            <article className={s.feature}>
              <span className={s.bigN}>03</span>
              <h3>Link no ar</h3>
              <p>Você recebe o endereço da sua cotação pronto para colocar no anúncio, no site e na bio.</p>
            </article>
          </div>
        </div>
      </section>

      <section id="planos" className={`${s.section} ${s.dark}`}>
        <div className={s.container}>
          <span className={s.eyebrow}>Planos</span>
          <h2 className={s.h2}>Um preço que cabe no tamanho da sua associação.</h2>
          <div className={s.offer}>
            <span className={s.soonTag}>Lançamento</span>
            <p>
              <b>Os 5 primeiros clientes pagam implantação de R$ 997</b> (em vez de R$ 1.497). Fechando o
              plano anual, <b>a implantação sai de graça e você ganha 2 meses</b>.
            </p>
          </div>
          <div className={s.plans}>
            {PLANS.map((p) => (
              <article key={p.name} className={`${s.plan} ${p.best ? s.planBest : ""}`}>
                {p.best && <span className={s.planTag}>Recomendado</span>}
                <h3>{p.name}</h3>
                <small>{p.who}</small>
                <div className={s.price}>
                  <span>R$</span>
                  <b>{p.price}</b>
                  <span>/mês</span>
                </div>
                <ul>
                  {p.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
                <a href="#contato" className={p.best ? s.btn : s.btnGhost}>Quero o {p.name}</a>
              </article>
            ))}
          </div>
          <p className={s.planNote}>
            Implantação de R$ 1.497. Consulta de placa além da franquia: R$ 0,15 cada.
          </p>
        </div>
      </section>

      <section id="duvidas" className={`${s.section} ${s.alt}`}>
        <div className={`${s.container} ${s.narrow}`}>
          <span className={s.eyebrow}>Dúvidas</span>
          <h2 className={s.h2}>Perguntas frequentes</h2>
          {FAQ.map((f) => (
            <details key={f.q} className={s.faq}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="contato" className={`${s.section} ${s.final}`}>
        <div className={`${s.container} ${s.finalGrid}`}>
          <div>
            <h2 className={s.h2}>Coloque a sua associação para vender enquanto a equipe dorme.</h2>
            <p className={s.lead}>
              Preencha os dados ao lado e fale direto com a gente no WhatsApp. Mostramos o sistema
              funcionando com a cara da sua associação.
            </p>
          </div>
          <LeadForm />
        </div>
      </section>

      <footer className={s.footer}>
        <div className={s.container}>
          <span className={s.logo}><img src="/brand/logo-fundo-escuro.svg" alt="Cotação PV" /></span>
          <small>Cotação online white label para associações de proteção veicular.</small>
          <small>Power CRM é marca de seus respectivos donos.</small>
        </div>
      </footer>
    </div>
  );
}
