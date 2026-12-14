import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Vistoria } from "@/components/inspection/Vistoria";
import { inspectionConfig } from "@/lib/inspection/service";
import { getTenant } from "@/tenants";

type Props = { params: Promise<{ tenant: string; key: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = getTenant((await params).tenant);
  if (!tenant) return {};
  return {
    title: `Vistoria online | ${tenant.branding.name}`,
    robots: { index: false, follow: false },
    icons: tenant.branding.faviconUrl ? [{ url: tenant.branding.faviconUrl }] : undefined,
  };
}

/** Vistoria online pelo celular. O link vem do fim da cotação (ou do consultor). */
export default async function VistoriaPage({ params }: Props) {
  const { tenant: slug, key } = await params;
  const tenant = getTenant(slug);
  if (!tenant || !inspectionConfig(tenant)) notFound();
  const { branding } = tenant;
  const h = await headers();
  const viaClientDomain = h.get("x-cotacao-tenant") === tenant.slug;
  const apiBase = viaClientDomain ? `${h.get("x-cotacao-base") ?? ""}/api` : `/api/${tenant.slug}`;
  const logo = branding.logoUrl;
  return (
    <main
      className="wrap vt"
      style={{ ["--primary" as string]: branding.primaryColor, ["--accent" as string]: branding.accentColor ?? branding.primaryColor }}
    >
      <div className="header">
        {logo ? <img src={logo} alt={branding.name} /> : <span className="brand">{branding.name}</span>}
      </div>
      <Vistoria
        apiBase={apiBase}
        vkey={decodeURIComponent(key)}
        brand={branding.name}
        whatsapp={branding.whatsapp}
        allowDesktop={process.env.NODE_ENV !== "production" || process.env.VISTORIA_PERMITIR_PC === "1"}
      />
      <p className="footer">{branding.legalName ?? branding.name}{branding.cnpj ? ` · CNPJ ${branding.cnpj}` : ""}</p>
    </main>
  );
}
