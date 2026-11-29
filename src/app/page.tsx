import Link from "next/link";
import { listTenants } from "@/tenants";

/**
 * Página do domínio principal (cotacaopv.com.br).
 * Em produção mostra uma apresentação neutra; a lista de clientes só aparece em desenvolvimento.
 */
export default function Home() {
  if (process.env.NODE_ENV === "production") {
    return (
      <main className="wrap">
        <header className="header">
          <span className="brand">Cotação PV</span>
        </header>
        <h1>Cotação online para associações de proteção veicular</h1>
        <p className="sub">
          Seu cliente informa o veículo, recebe o valor na hora e a cotação cai direto no seu CRM,
          com a marca e as cores da sua associação.
        </p>
        <div className="card">
          <ul>
            <li>Consulta pela placa ou pela tabela FIPE</li>
            <li>Planos e preços vindos do seu Power CRM</li>
            <li>Endereço próprio para cada associação</li>
          </ul>
        </div>
      </main>
    );
  }
  return (
    <main className="wrap">
      <h1>Checkout de cotação white label</h1>
      <p className="sub">Clientes configurados neste ambiente:</p>
      <div className="card">
        <table>
          <thead>
            <tr><th>Cliente</th><th>Cotação</th><th>Painel</th></tr>
          </thead>
          <tbody>
            {listTenants().map((t) => (
              <tr key={t.slug}>
                <td>{t.branding.name}</td>
                <td><Link href={`/${t.slug}/cotacao`}>/{t.slug}/cotacao</Link></td>
                <td><Link href={`/${t.slug}/painel`}>/{t.slug}/painel</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
