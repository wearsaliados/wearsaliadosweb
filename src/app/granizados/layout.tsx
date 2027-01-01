import { requireAdminOrCashier } from "@/lib/auth";
import WearsAnchorLogo from "@/components/wears-logo";
import TabLink from "./tab-link";

const TABS = [
  { href: "/granizados", label: "Vender" },
  { href: "/granizados/ventas", label: "Ventas del día" },
  { href: "/granizados/gastos", label: "Gastos" },
  { href: "/granizados/cierre", label: "Cierre de caja" },
  { href: "/granizados/tripulacion", label: "Tripulación" },
  { href: "/granizados/ajustes", label: "Ajustes" },
];

export default async function GranizadosLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminOrCashier();
  const backHref = session.role === "ADMIN" ? "/admin" : "/cajero";
  const tabs =
    session.role === "ADMIN"
      ? [...TABS, { href: "/granizados/bebidas", label: "Bebidas" }]
      : TABS;

  return (
    <div className="flex flex-1 flex-col bg-wears-cream">
      <header className="bg-wears-black text-wears-cream">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-wears-tan/40">
                <WearsAnchorLogo className="h-9 w-9" />
              </span>
              <div>
                <small className="block text-xs font-semibold tracking-[0.3em] text-wears-tan">
                  CLUB WEARS
                </small>
                <b className="block text-xl font-extrabold leading-tight sm:text-2xl">
                  Caja Granizados
                </b>
              </div>
            </div>
            <a
              href={backHref}
              className="text-sm text-wears-sand/70 underline-offset-2 hover:text-wears-cream hover:underline"
            >
              ← Volver al panel
            </a>
          </div>
          <p className="mt-1 text-sm text-wears-sand/70">Punto de venta de la barra</p>
          <nav role="tablist" className="mt-4 flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <TabLink key={t.href} href={t.href}>
                {t.label}
              </TabLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
