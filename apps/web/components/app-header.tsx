import Link from 'next/link';

const links = [
  ['/', 'Início'],
  ['/flyers', 'Folhetos'],
  ['/products', 'Produtos'],
  ['/stores', 'Mercados'],
] as const;

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link className="brand" href="/" aria-label="Price Flyers — início">
          <span className="brand__mark">PF</span>
          <span>
            <strong>Price Flyers</strong>
            <small>preços com evidência</small>
          </span>
        </Link>
        <nav aria-label="Navegação principal">
          {links.map(([href, label]) => (
            <Link href={href} key={href}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
