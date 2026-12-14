"use client";

import { useState } from "react";
import { whatsappLink } from "@/lib/site";
import s from "@/app/landing.module.css";

const SIZES = ["Até 500 associados", "500 a 2.000", "2.000 a 5.000", "Mais de 5.000"];

/**
 * Captação da página de vendas: monta a mensagem e abre o WhatsApp comercial.
 * Dispara o evento Lead no Pixel do Meta (sem dados pessoais).
 */
export function LeadForm() {
  const [sent, setSent] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const text = [
      "Olá! Quero conhecer a Cotação PV.",
      `Nome: ${get("nome")}`,
      `Associação: ${get("associacao")}`,
      `Cidade/UF: ${get("cidade")}`,
      `Tamanho: ${get("porte")}`,
      `Usa Power CRM: ${get("power")}`,
    ].join("\n");

    const fbq = (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq;
    try {
      fbq?.("track", "Lead", { content_name: "cotacao-pv-vendas", porte: get("porte") });
    } catch {
      /* pixel nunca pode travar o contato */
    }
    setSent(true);
    window.open(whatsappLink(text), "_blank", "noopener");
  }

  return (
    <form className={s.form} onSubmit={onSubmit}>
      <label>
        Seu nome
        <input name="nome" required autoComplete="name" placeholder="Como podemos te chamar?" />
      </label>
      <label>
        Associação
        <input name="associacao" required placeholder="Nome da associação" />
      </label>
      <label>
        Cidade / UF
        <input name="cidade" required placeholder="Ex.: Vitória / ES" />
      </label>
      <div className={s.formRow}>
        <label>
          Tamanho
          <select name="porte" required defaultValue="">
            <option value="" disabled>Selecione</option>
            {SIZES.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <label>
          Usa Power CRM?
          <select name="power" required defaultValue="">
            <option value="" disabled>Selecione</option>
            <option>Sim</option>
            <option>Não</option>
          </select>
        </label>
      </div>
      <button type="submit" className={s.btn}>Falar no WhatsApp</button>
      <small className={s.formNote}>
        {sent ? "Abrimos o WhatsApp em outra aba. Se não abriu, toque no botão de novo." : "Sem compromisso. Seus dados vão só para a nossa conversa."}
      </small>
    </form>
  );
}
