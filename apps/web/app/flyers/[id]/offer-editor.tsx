'use client';

import { useState } from 'react';

import { api, money } from '../../../lib/api';
import type { Offer, Product } from '../../../lib/types';
import { StatusBadge } from '../../../components/ui';

type Props = {
  offer: Offer;
  products: Product[];
  selected: boolean;
  onSelect: () => void;
  onChanged: () => Promise<void>;
  onProductsChanged: () => Promise<Product[]>;
  readOnly: boolean;
};

export function OfferEditor({
  offer,
  products,
  selected,
  onSelect,
  onChanged,
  onProductsChanged,
  readOnly,
}: Props) {
  const [form, setForm] = useState({
    rawName: offer.rawName,
    rawText: offer.rawText ?? '',
    rawBrand: offer.rawBrand ?? '',
    rawVariant: offer.rawVariant ?? '',
    rawPackageQuantity: offer.rawPackageQuantity ?? '',
    rawPackageUnit: offer.rawPackageUnit ?? '',
    rawPackageType: offer.rawPackageType,
    price: offer.price,
    priceBasisQuantity: offer.priceBasisQuantity,
    priceBasisUnit: offer.priceBasisUnit,
    requiresClub: offer.requiresClub,
    conditionText: offer.conditionText ?? '',
    productId: offer.productId ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  function field(name: string, value: string | boolean) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function payload(reviewStatus: Offer['reviewStatus']) {
    return {
      ...form,
      rawText: form.rawText || null,
      rawBrand: form.rawBrand || null,
      rawVariant: form.rawVariant || null,
      rawPackageQuantity: form.rawPackageQuantity
        ? Number(form.rawPackageQuantity)
        : null,
      rawPackageUnit: form.rawPackageUnit || null,
      price: Number(form.price),
      priceBasisQuantity: Number(form.priceBasisQuantity),
      conditionText: form.conditionText || null,
      productId: form.productId || null,
      reviewStatus,
    };
  }

  async function save(status: Offer['reviewStatus']) {
    setBusy(true);
    setMessage('');
    try {
      await api(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload(status)),
      });
      await onChanged();
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : 'Falha ao salvar a oferta.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function createProductAndConfirm() {
    setBusy(true);
    setMessage('');
    try {
      const product = await api<Product>('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          name: form.rawName,
          brand: form.rawBrand || null,
          variant: form.rawVariant || null,
          packageQuantity: form.rawPackageQuantity
            ? Number(form.rawPackageQuantity)
            : null,
          packageUnit: form.rawPackageUnit || null,
          packageType: form.rawPackageType,
        }),
      });
      await onProductsChanged();
      await api(`/api/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...payload('CONFIRMED'),
          productId: product.id,
        }),
      });
      await onChanged();
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : 'Falha ao criar produto.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`offer-card${selected ? ' offer-card--selected' : ''}`}>
      <div className="offer-card__header">
        <button onClick={onSelect} type="button">
          {form.rawName}
        </button>
        <StatusBadge status={offer.reviewStatus} />
      </div>
      <fieldset className="offer-card__fieldset" disabled={readOnly}>
        <div className="offer-card__body">
          <div className="form-grid">
            <label>
              Produto observado
              <input
                onChange={(e) => field('rawName', e.target.value)}
                value={form.rawName}
              />
            </label>
            <label>
              Marca
              <input
                onChange={(e) => field('rawBrand', e.target.value)}
                value={form.rawBrand}
              />
            </label>
            <label>
              Variante
              <input
                onChange={(e) => field('rawVariant', e.target.value)}
                value={form.rawVariant}
              />
            </label>
            <label>
              Embalagem
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 7,
                }}
              >
                <input
                  min="0.001"
                  onChange={(e) => field('rawPackageQuantity', e.target.value)}
                  step="0.001"
                  type="number"
                  value={form.rawPackageQuantity}
                />
                <select
                  onChange={(e) => field('rawPackageUnit', e.target.value)}
                  value={form.rawPackageUnit}
                >
                  <option value="">—</option>
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="l">l</option>
                  <option value="un">un</option>
                </select>
              </div>
            </label>
            <label>
              Tipo
              <select
                onChange={(e) => field('rawPackageType', e.target.value)}
                value={form.rawPackageType}
              >
                <option value="package">Embalado</option>
                <option value="bulk">A granel</option>
                <option value="unknown">Indefinido</option>
              </select>
            </label>
            <label>
              Preço
              <input
                min="0.01"
                onChange={(e) => field('price', e.target.value)}
                required
                step="0.01"
                type="number"
                value={form.price}
              />
            </label>
            <label>
              Base do preço
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 7,
                }}
              >
                <input
                  min="0.001"
                  onChange={(e) => field('priceBasisQuantity', e.target.value)}
                  step="0.001"
                  type="number"
                  value={form.priceBasisQuantity}
                />
                <select
                  onChange={(e) => field('priceBasisUnit', e.target.value)}
                  value={form.priceBasisUnit}
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="l">l</option>
                  <option value="un">un</option>
                </select>
              </div>
            </label>
            <label>
              Produto canônico
              <select
                onChange={(e) => field('productId', e.target.value)}
                value={form.productId}
              >
                <option value="">Selecione ou crie abaixo</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {[
                      product.brand,
                      product.name,
                      product.variant,
                      product.packageQuantity &&
                        `${product.packageQuantity}${product.packageUnit}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label style={{ marginTop: 12 }}>
            Condição
            <input
              onChange={(e) => field('conditionText', e.target.value)}
              placeholder="Clube, leve 12 pague 10…"
              value={form.conditionText}
            />
          </label>
          <label className="checkbox" style={{ marginTop: 11 }}>
            <input
              checked={form.requiresClub}
              onChange={(e) => field('requiresClub', e.target.checked)}
              type="checkbox"
            />{' '}
            Preço exige clube/cartão
          </label>
          {offer.warnings?.map((warning) => (
            <div className="notice notice--warning" key={warning}>
              {warning}
            </div>
          ))}
          {message && <div className="notice notice--info">{message}</div>}
        </div>
        <footer className="offer-card__footer">
          <span className="confidence">
            {offer.entrySource === 'AI'
              ? `IA ${offer.extractionConfidence ? `${Math.round(Number(offer.extractionConfidence) * 100)}%` : 'sem confiança'} · ${money(offer.price)}`
              : 'Entrada manual'}
            {offer.sourceMediaId ? ` · ${offer.sourceMediaId}` : ''}
          </span>
          <div className="form-actions" style={{ margin: 0 }}>
            {!form.productId && (
              <button
                className="button button--small"
                disabled={busy}
                onClick={() => void createProductAndConfirm()}
                type="button"
              >
                Criar produto e confirmar
              </button>
            )}
            <button
              className="button button--small"
              disabled={busy}
              onClick={() => void save('PENDING')}
              type="button"
            >
              Salvar
            </button>
            <button
              className="button button--small button--danger"
              disabled={busy}
              onClick={() => void save('REJECTED')}
              type="button"
            >
              Rejeitar
            </button>
            <button
              className="button button--small button--primary"
              disabled={busy || !form.productId}
              onClick={() => void save('CONFIRMED')}
              type="button"
            >
              Confirmar oferta
            </button>
          </div>
        </footer>
      </fieldset>
    </article>
  );
}
