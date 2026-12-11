'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ErrorNotice, Loading } from '../../../components/ui';
import { api, basisLabel, money, shortDate } from '../../../lib/api';
import type { Product } from '../../../lib/types';

type Detail = {
  product: Product;
  summary: {
    observations: number;
    average: number | null;
    minimum: number | null;
    maximum: number | null;
    unit: 'kg' | 'l' | 'un' | null;
  };
  current: Observation[];
  history: Observation[];
};
type Observation = {
  offerId: string;
  price: string;
  priceBasisQuantity: string;
  priceBasisUnit: 'g' | 'kg' | 'ml' | 'l' | 'un';
  comparisonPrice: string | null;
  comparisonUnit: 'kg' | 'l' | 'un' | null;
  validFrom: string;
  validUntil: string;
  flyerId: string;
  storeName: string;
  storeBranch: string | null;
  storeCity: string | null;
  requiresClub: boolean;
  conditionText: string | null;
  classification?: string;
};

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    api<Detail>(`/api/products/${id}`)
      .then(setData)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : 'Falha ao carregar produto.',
        ),
      );
  }, [id]);
  if (!data)
    return (
      <main className="page-shell">
        {error ? <ErrorNotice message={error} /> : <Loading />}
      </main>
    );
  const { product, summary } = data;
  async function updateProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      setError('');
      const updated = await api<Product>(`/api/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.get('name'),
          brand: form.get('brand') || null,
          variant: form.get('variant') || null,
          packageQuantity: form.get('packageQuantity')
            ? Number(form.get('packageQuantity'))
            : null,
          packageUnit: form.get('packageUnit') || null,
          packageType: form.get('packageType'),
        }),
      });
      setData((current) =>
        current ? { ...current, product: updated } : current,
      );
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao corrigir.');
    }
  }
  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">Histórico confiável</span>
          <h1>{product.name}</h1>
          <p>
            {[
              product.brand,
              product.variant,
              product.packageQuantity &&
                `${product.packageQuantity} ${product.packageUnit}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <Link className="button" href="/products">
          Voltar ao catálogo
        </Link>
      </header>
      {error && <ErrorNotice message={error} />}
      <section className="panel">
        <div className="panel__header panel__header--responsive">
          <div>
            <span className="eyebrow">Identidade comparável</span>
            <h2>Cadastro canônico</h2>
          </div>
          <button
            className="button"
            onClick={() => setEditing((value) => !value)}
            type="button"
          >
            {editing ? 'Cancelar' : 'Corrigir cadastro'}
          </button>
        </div>
        {editing && (
          <form
            className="panel__body"
            onSubmit={(event) => void updateProduct(event)}
          >
            <div className="notice notice--warning">
              A alteração afeta todo o histórico já vinculado a este produto.
            </div>
            <div className="form-grid form-grid--3">
              <label>
                Nome
                <input defaultValue={product.name} name="name" required />
              </label>
              <label>
                Marca
                <input defaultValue={product.brand ?? ''} name="brand" />
              </label>
              <label>
                Variante
                <input defaultValue={product.variant ?? ''} name="variant" />
              </label>
              <label>
                Quantidade
                <input
                  defaultValue={product.packageQuantity ?? ''}
                  min="0.001"
                  name="packageQuantity"
                  step="0.001"
                  type="number"
                />
              </label>
              <label>
                Unidade
                <select
                  defaultValue={product.packageUnit ?? ''}
                  name="packageUnit"
                >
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
                <select defaultValue={product.packageType} name="packageType">
                  <option value="package">Embalado</option>
                  <option value="bulk">A granel</option>
                  <option value="unknown">Indefinido</option>
                </select>
              </label>
            </div>
            <div className="form-actions">
              <button className="button button--primary" type="submit">
                Salvar correção
              </button>
            </div>
          </form>
        )}
      </section>
      <section className="definition-list">
        <div>
          <dt>Observações</dt>
          <dd>{summary.observations}</dd>
        </div>
        <div>
          <dt>Média</dt>
          <dd>{metricMoney(summary.average, summary.unit)}</dd>
        </div>
        <div>
          <dt>Menor</dt>
          <dd>{metricMoney(summary.minimum, summary.unit)}</dd>
        </div>
        <div>
          <dt>Maior</dt>
          <dd>{metricMoney(summary.maximum, summary.unit)}</dd>
        </div>
      </section>
      <section className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Agora</span>
            <h2>Ofertas vigentes</h2>
          </div>
        </div>
        {data.current.length === 0 ? (
          <div className="empty">Nenhuma oferta vigente.</div>
        ) : (
          <div className="offer-table">
            {data.current.map((item) => (
              <Link
                className="offer-row"
                href={`/flyers/${item.flyerId}`}
                key={item.offerId}
              >
                <div>
                  <strong>{item.storeName}</strong>
                  <span>
                    {item.storeBranch || item.storeCity || 'Todas as lojas'}
                  </span>
                </div>
                <div>
                  <strong>{labelClassification(item.classification)}</strong>
                  <span>{item.conditionText || 'Preço comum'}</span>
                </div>
                <div>
                  <strong className="price">{money(item.price)}</strong>
                  {basisLabel(item.priceBasisQuantity, item.priceBasisUnit) && (
                    <span>
                      por{' '}
                      {basisLabel(item.priceBasisQuantity, item.priceBasisUnit)}
                    </span>
                  )}
                  <span>até {shortDate(item.validUntil)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Últimos 90 dias</span>
            <h2>Observações confirmadas</h2>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="history-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Mercado</th>
                <th>Preço</th>
                <th>Condição</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((item) => (
                <tr key={item.offerId}>
                  <td>{shortDate(item.validFrom)}</td>
                  <td>
                    {item.storeName}
                    {item.storeBranch ? ` — ${item.storeBranch}` : ''}
                  </td>
                  <td>
                    {money(item.price)}
                    {basisLabel(item.priceBasisQuantity, item.priceBasisUnit)
                      ? ` / ${basisLabel(item.priceBasisQuantity, item.priceBasisUnit)}`
                      : ''}
                  </td>
                  <td>
                    {item.requiresClub
                      ? 'Clube'
                      : item.conditionText || 'Comum'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function metricMoney(value: number | null, unit: 'kg' | 'l' | 'un' | null) {
  const formatted = money(value);
  return unit && value !== null ? `${formatted}/${unit}` : formatted;
}

function labelClassification(value?: string) {
  return value === 'cheap'
    ? 'Barato'
    : value === 'expensive'
      ? 'Caro'
      : value === 'normal'
        ? 'Normal'
        : 'Histórico insuficiente';
}
