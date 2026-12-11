'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Empty, ErrorNotice, Loading } from '../components/ui';
import { api, basisLabel, money, shortDate } from '../lib/api';
import type { DashboardData } from '../lib/types';

export default function HomePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  async function load(search = '') {
    try {
      setError('');
      setData(
        await api<DashboardData>(
          `/api/dashboard${search ? `?q=${encodeURIComponent(search)}` : ''}`,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Falha ao carregar o painel.',
      );
    }
  }

  useEffect(() => {
    api<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Falha ao carregar o painel.',
        ),
      );
  }, []);

  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <span className="eyebrow">Seu radar pessoal de preços</span>
          <h1>Descubra onde o produto exato está mais barato.</h1>
          <p>
            Folhetos revisados por você, histórico confiável e a imagem original
            sempre disponível.
          </p>
        </div>
        <Link className="button button--primary" href="/flyers">
          + Enviar folheto
        </Link>
      </section>

      {error && <ErrorNotice message={error} />}
      {!data ? (
        <Loading />
      ) : (
        <>
          <section className="stats-grid" aria-label="Resumo">
            <article>
              <strong>{data.stats.currentOffers}</strong>
              <span>ofertas vigentes</span>
            </article>
            <article>
              <strong>{data.stats.products}</strong>
              <span>produtos confirmados</span>
            </article>
            <article>
              <strong>{data.stats.stores}</strong>
              <span>mercados</span>
            </article>
            <article>
              <strong>{data.stats.flyers.REVIEW ?? 0}</strong>
              <span>folhetos para revisar</span>
            </article>
          </section>

          <section className="panel">
            <div className="panel__header panel__header--responsive">
              <div>
                <span className="eyebrow">Ofertas de hoje</span>
                <h2>Preços confirmados</h2>
              </div>
              <form
                className="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  void load(query);
                }}
              >
                <input
                  aria-label="Buscar produto"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ex.: leite, Coca-Cola…"
                  value={query}
                />
                <button className="button" type="submit">
                  Buscar
                </button>
              </form>
            </div>
            {data.currentOffers.length === 0 ? (
              <Empty>
                Não há ofertas vigentes confirmadas. Envie um folheto para
                começar.
              </Empty>
            ) : (
              <div className="offer-table">
                {data.currentOffers.map((offer) => (
                  <Link
                    className="offer-row"
                    href={`/products/${offer.productId}`}
                    key={offer.offerId}
                  >
                    <div>
                      <strong>{offer.productName}</strong>
                      <span>
                        {[
                          offer.productBrand,
                          offer.productVariant,
                          offer.packageQuantity &&
                            `${offer.packageQuantity} ${offer.packageUnit}`,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Produto canônico'}
                      </span>
                    </div>
                    <div>
                      <strong>{offer.storeName}</strong>
                      <span>
                        {offer.storeBranch ||
                          offer.storeCity ||
                          'Todas as lojas'}
                      </span>
                    </div>
                    <div>
                      <strong className="price">{money(offer.price)}</strong>
                      {basisLabel(
                        offer.priceBasisQuantity,
                        offer.priceBasisUnit,
                      ) && (
                        <span>
                          por{' '}
                          {basisLabel(
                            offer.priceBasisQuantity,
                            offer.priceBasisUnit,
                          )}
                        </span>
                      )}
                      <span>até {shortDate(offer.validUntil)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
