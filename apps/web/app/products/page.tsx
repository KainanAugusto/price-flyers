'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Empty, ErrorNotice, Loading } from '../../components/ui';
import { api } from '../../lib/api';
import type { Product } from '../../lib/types';

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  async function load(search = '') {
    try {
      setProducts(
        await api<Product[]>(
          `/api/products${search ? `?q=${encodeURIComponent(search)}` : ''}`,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Falha ao carregar produtos.',
      );
    }
  }
  useEffect(() => {
    api<Product[]>('/api/products')
      .then(setProducts)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Falha ao carregar produtos.',
        ),
      );
  }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    try {
      await api('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          name: data.get('name'),
          brand: data.get('brand') || null,
          variant: data.get('variant') || null,
          packageQuantity: data.get('packageQuantity')
            ? Number(data.get('packageQuantity'))
            : null,
          packageUnit: data.get('packageUnit') || null,
          packageType: data.get('packageType'),
        }),
      });
      form.reset();
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Falha ao cadastrar produto.',
      );
    }
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">Catálogo exato</span>
          <h1>Produtos</h1>
          <p>
            Marca, variante, quantidade e embalagem formam a identidade
            comparável.
          </p>
        </div>
      </header>
      {error && <ErrorNotice message={error} />}
      <section className="panel">
        <div className="panel__header">
          <h2>Novo produto canônico</h2>
        </div>
        <form className="panel__body" onSubmit={(event) => void create(event)}>
          <div className="form-grid form-grid--3">
            <label>
              Nome
              <input name="name" required />
            </label>
            <label>
              Marca
              <input name="brand" />
            </label>
            <label>
              Variante
              <input name="variant" />
            </label>
            <label>
              Quantidade
              <input
                min="0.001"
                name="packageQuantity"
                step="0.001"
                type="number"
              />
            </label>
            <label>
              Unidade
              <select name="packageUnit">
                <option value="">—</option>
                <option value="g">g</option>
                <option value="kg">kg</option>
                <option value="ml">ml</option>
                <option value="l">l</option>
                <option value="un">un</option>
              </select>
            </label>
            <label>
              Tipo
              <select name="packageType">
                <option value="package">Embalado</option>
                <option value="bulk">A granel</option>
                <option value="unknown">Indefinido</option>
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button className="button button--primary" type="submit">
              Cadastrar produto
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <div className="panel__header panel__header--responsive">
          <h2>Catálogo</h2>
          <form
            className="search"
            onSubmit={(event) => {
              event.preventDefault();
              void load(query);
            }}
          >
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar nome, marca ou variante"
              value={query}
            />
            <button className="button" type="submit">
              Buscar
            </button>
          </form>
        </div>
        <div className="panel__body">
          {!products ? (
            <Loading />
          ) : products.length === 0 ? (
            <Empty>Nenhum produto encontrado.</Empty>
          ) : (
            <div className="card-grid">
              {products.map((product) => (
                <Link
                  className="card"
                  href={`/products/${product.id}`}
                  key={product.id}
                >
                  <h3>{product.name}</h3>
                  <p>
                    {[
                      product.brand,
                      product.variant,
                      product.packageQuantity &&
                        `${product.packageQuantity} ${product.packageUnit}`,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Sem detalhes adicionais'}
                  </p>
                  <div className="card__meta">
                    <span>
                      {product.packageType === 'bulk' ? 'A granel' : 'Embalado'}
                    </span>
                    <span>Ver histórico →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
