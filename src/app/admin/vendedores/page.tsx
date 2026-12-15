import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SellerForm from "./seller-form";

export default async function VendedoresPage() {
  await requireAdmin();

  const sellers = await prisma.seller.findMany({ orderBy: { name: "asc" } });
  const saleCounts = await prisma.sale.groupBy({
    by: ["sellerId"],
    where: { sellerId: { in: sellers.map((s) => s.id) } },
    _count: { _all: true },
    _sum: { sellerCommission: true },
  });
  const statsBySeller = new Map(
    saleCounts.map((s) => [s.sellerId, { count: s._count._all, total: s._sum.sellerCommission ?? 0 }])
  );

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Vendedores</h1>
        <p className="text-sm text-wears-espresso/60">
          Personas que atienden al cliente en piso (distinto del cajero que registra la venta).
          Ganan $1 por producto vendido cuando el cajero marca la venta con comisión y elige quién
          la hizo.
        </p>
      </div>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Nuevo vendedor</h2>
        <SellerForm />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Vendedores registrados ({sellers.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sellers.map((s) => {
            const stats = statsBySeller.get(s.id);
            return (
              <Link
                key={s.id}
                href={`/admin/vendedores/${s.id}`}
                className="rounded-lg border border-wears-tan/30 p-4 transition hover:border-wears-gold hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <p className="font-medium text-wears-black">{s.name}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      s.active ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {s.active ? "Activo" : "Inactivo"}
                  </span>
                </div>
                <div className="mt-3 flex justify-between text-xs text-wears-espresso/70">
                  <span>{stats?.count ?? 0} productos vendidos</span>
                  <span>${(stats?.total ?? 0).toFixed(2)} en comisión</span>
                </div>
              </Link>
            );
          })}
          {sellers.length === 0 && (
            <p className="text-sm text-wears-espresso/50">Aún no hay vendedores registrados.</p>
          )}
        </div>
      </section>
    </div>
  );
}
