"use client";

import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Search,
  ShoppingCart,
  Tag,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { MAX_PARCELAS } from "../../lib/parcelamento";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/count/useAuth";
import { useCart } from "../../hooks/cart/useCart";
import { fetchCategories } from "../../services/categoriesService";
import { recordSearch } from "../../lib/colorAffinity";
import { buildTree, cleanCategoryTree } from "../../utils/categories";
import { BLOG_NO_AR } from "../../lib/blog";
import { blackFridayNoAr } from "../../lib/blackFriday";
import type { CategoryNode } from "../../types/categories/categories";
import { CategoryDropdown, MobileCategoryAccordion } from "./CategoryNav";

// Marcadores (flags) do produto — vitrines por marcador, NÃO categorias. Ficam numa
// faixa própria (desktop) e num grupo próprio com divisória (mobile), visualmente
// separados de "Produtos". São fixos: LANÇAMENTOS · MAIS VENDIDOS · OUTLET sempre
// aparecem — as páginas de listagem têm empty-state próprio quando ainda não há peça
// marcada, então a faixa nunca leva a um "buraco" sem aviso.
// BLOG so entra na faixa quando o blog estiver no ar (src/lib/blog.ts). Link
// para pagina que ainda nao existe de verdade e promessa quebrada logo na
// estreia — melhor nao oferecer do que oferecer vazio.
// 07/11 Chris: BLUSAS ganha aba própria no topo (no celular ficava escondida dentro de Feminino).
const MARKER_TABS: { href: string; label: string }[] = [
  { href: "/lancamentos", label: "LANÇAMENTOS" },
  { href: "/categoria/blusa", label: "BLUSAS" },
  // 16/12 (auditoria): pijamas e plus size não tinham entrada no menu de cima.
  { href: "/busca?q=pijama", label: "PIJAMAS" },
  { href: "/categoria/plus-size", label: "PLUS SIZE" },
  { href: "/mais-vendidos", label: "MAIS VENDIDOS" },
  { href: "/outlet", label: "OUTLET" },
  ...(BLOG_NO_AR ? [{ href: "/blog", label: "BLOG" }] : []),
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { count: cartCount } = useCart();
  const { customer, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);

  useEffect(() => {
    fetchCategories()
      .then((rows) => setCategoryTree(cleanCategoryTree(buildTree(rows))))
      .catch(() => setCategoryTree([]));
  }, []);

  const firstName = customer?.name.split(" ")[0];

  const handleLogout = async () => {
    await logout();
    toast.success("Você saiu da conta");
    router.push("/");
    router.refresh();
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    if (q) recordSearch(q); // sinal de afinidade de cor (sessão)
    setMenuOpen(false);
    router.push(q ? `/produtos?q=${encodeURIComponent(q)}` : "/produtos");
  };

  // No checkout o header NAO persegue a tela. Somados, a faixa do parcelamento,
  // a busca e os marcadores passam de 200px — no meio da escolha do pagamento
  // eles cobriam o PIX, e a cliente escolhia como pagar enxergando metade das
  // opcoes. Em toda a loja perseguir o scroll ajuda (busca e carrinho sempre a
  // mao); na hora de pagar so atrapalha.
  const naFinalizacao = pathname?.startsWith("/checkout") ?? false;

  return (
    // Com itens no carrinho, a MinOrderBar fica sticky no topo (48px) no desktop;
    // o header desce para md:top-12 e os dois se empilham sem se sobrepor.
    <header
      className={`z-50 border-b bg-white ${
        naFinalizacao ? "relative" : `sticky top-0 ${cartCount > 0 ? "md:top-12" : ""}`
      }`}
    >
      {/* 05/12 Chris: cliente antiga chega perguntando "o site voltou? ainda são vocês?" —
          aviso da troca de marca em todas as páginas. */}
      <div className="bg-black px-3 py-1.5 text-center text-xs font-medium text-white sm:text-sm">
        A Feminnita agora é Armmís — mesmo atendimento, de cara nova 💕
      </div>
      <div className="bg-gray-100 py-2 text-center text-sm">
        {/* 16/12 (auditoria): a regra dos R$ 199 fica sempre visível no topo. */}
        <strong>A partir de R$ 199, preço de atacado</strong> · {MAX_PARCELAS}x sem juros no cartão

      </div>
      <div className="container mx-auto px-4 py-4 md:py-6">
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="-m-2 p-2 text-gray-700 hover:text-gray-900 lg:hidden"
              aria-label="Abrir menu"
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            <Link
              href="/"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 lg:static lg:translate-x-0 lg:translate-y-0"
            >
              <h1 className="m-0 leading-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-armmis.png"
                  alt="Armmis"
                  width={980}
                  height={219}
                  className="h-6 w-auto sm:h-7"
                />
              </h1>
            </Link>

            <nav className="hidden gap-6 text-sm font-medium lg:flex lg:items-center">
              {/* PRODUTOS: dropdown com a árvore de categorias no hover */}
              <div className="group/prod relative">
                <Link
                  href="/produtos"
                  className="flex items-center gap-1 hover:underline"
                >
                  PRODUTOS
                  <ChevronDown size={14} className="text-gray-400" />
                </Link>
                {categoryTree.length > 0 && (
                  <div className="invisible absolute left-0 top-full z-50 pt-4 opacity-0 transition-all duration-150 group-hover/prod:visible group-hover/prod:opacity-100">
                    <div className="w-[min(56rem,88vw)] rounded-xl border border-gray-100 bg-white p-6 shadow-lg">
                      <CategoryDropdown tree={categoryTree} />
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Busca aberta (desktop) */}
          <form
            onSubmit={handleSearch}
            className="mx-6 hidden max-w-md flex-1 items-center rounded-full border border-gray-300 bg-white pl-4 pr-1 focus-within:border-[#000000] md:flex"
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              type="search"
              placeholder="O que você está procurando?"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#000000] text-white transition-colors hover:bg-[#262626]"
            >
              <Search size={16} />
            </button>
          </form>

          <div className="flex items-center justify-end gap-2 sm:gap-4">
            {customer ? (
              <div className="group relative hidden sm:block">
                <Link
                  href="/minha-conta"
                  className="-m-2 flex items-center gap-1.5 p-2.5 hover:text-gray-600"
                >
                  <User size={20} />
                  <span className="max-w-[100px] truncate text-sm font-medium">
                    {firstName}
                  </span>
                </Link>

                <div className="invisible absolute right-0 top-full pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100">
                  <div className="w-44 rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                    <Link
                      href="/minha-conta"
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <User size={15} />
                      Minha conta
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-red-50 hover:text-red-600"
                    >
                      <LogOut size={15} />
                      Sair
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                className="-m-2 hidden p-2.5 hover:text-gray-600 sm:block"
                title="Entrar"
              >
                <User size={20} />
              </Link>
            )}

            <Link
              href="/favoritos"
              className="relative -m-2 hidden p-2.5 hover:text-gray-600 sm:block"
            >
              <Heart size={20} />
            </Link>
            <Link
              href="/carrinho"
              className="relative -m-2 p-2.5 hover:text-gray-600"
            >
              <ShoppingCart size={20} />
              {cartCount > 0 && (
                <span className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-black text-xs text-white">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Busca aberta (mobile) — campo visível, não ícone */}
        <form
          onSubmit={handleSearch}
          className="mt-3 flex items-center rounded-full border border-gray-300 bg-white pl-4 pr-1 focus-within:border-[#000000] md:hidden"
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            type="search"
            placeholder="O que você está procurando?"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
          />
          <button
            type="submit"
            aria-label="Buscar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#000000] text-white transition-colors hover:bg-[#262626]"
          >
            <Search size={16} />
          </button>
        </form>

        {menuOpen && (
          <nav className="mt-4 flex flex-col gap-1 border-t pt-4 lg:hidden">
            <Link
              href="/produtos"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-semibold uppercase tracking-wide text-[#000000]"
            >
              Produtos
            </Link>
            <MobileCategoryAccordion
              tree={categoryTree}
              onNavigate={() => setMenuOpen(false)}
            />

            {/* Marcadores: grupo próprio com divisória, separados das categorias */}
            <div className="mt-1 border-t pt-2">
              {blackFridayNoAr() && (
                <Link
                  href="/black-friday"
                  onClick={() => setMenuOpen(false)}
                  className="my-1 inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-sm font-bold uppercase tracking-wide text-white"
                >
                  <Tag size={14} />
                  Black Friday
                </Link>
              )}
              {MARKER_TABS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="block py-2 text-sm font-semibold uppercase tracking-wide text-[#000000] hover:underline"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="mt-1 flex gap-1 border-t pt-3 sm:hidden">
              <Link
                href={customer ? "/minha-conta" : "/login"}
                onClick={() => setMenuOpen(false)}
                className="flex flex-1 items-center gap-2 rounded-lg py-2 text-sm font-medium text-gray-700 hover:text-[#000000]"
              >
                <User size={18} />
                {customer ? `Olá, ${firstName}` : "Entrar / Criar conta"}
              </Link>
              <Link
                href="/favoritos"
                onClick={() => setMenuOpen(false)}
                className="flex flex-1 items-center gap-2 rounded-lg py-2 text-sm font-medium text-gray-700 hover:text-[#000000]"
              >
                <Heart size={18} />
                Favoritos
              </Link>
            </div>
            {customer && (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  handleLogout();
                }}
                className="flex items-center gap-2 py-2 text-sm font-medium text-gray-700 hover:text-red-600 sm:hidden"
              >
                <LogOut size={18} />
                Sair
              </button>
            )}
          </nav>
        )}
      </div>

      {/* Faixa dos MARCADORES — segunda barra própria, largura total, centralizada e
          destacada dos menus de categoria. Fixas, sempre visíveis — também no celular
          (07/11), onde a faixa rola de lado se não couber. */}
      <div className="border-t border-gray-200 bg-[#000000]/[0.06]">
        <nav className="container mx-auto flex items-center justify-start gap-6 overflow-x-auto whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-widest sm:justify-center lg:gap-10">
          {/* 27/11 Chris: botão preto da Black Friday, primeiro da faixa, até o fim da promoção */}
          {blackFridayNoAr() && (
            <Link
              href="/black-friday"
              className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-1.5 font-bold text-white shadow-sm transition-colors hover:bg-[#262626]"
            >
              <Tag size={14} />
              BLACK FRIDAY
            </Link>
          )}
          {MARKER_TABS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[#000000] transition-colors hover:text-[#262626] hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
