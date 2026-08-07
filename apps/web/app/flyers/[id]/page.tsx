/* eslint-disable @next/next/no-img-element */
'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { ErrorNotice, Loading, StatusBadge } from '../../../components/ui';
import { api, shortDate } from '../../../lib/api';
import type { FlyerDetail, Offer, Product, Store } from '../../../lib/types';
import { OfferEditor } from './offer-editor';

export default function FlyerReviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [flyer, setFlyer] = useState<FlyerDetail | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Offer | null>(null);
  const [showOriginal, setShowOriginal] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function loadFlyer() {
    const value = await api<FlyerDetail>(`/api/flyers/${id}`);
    setFlyer(value);
    setSelected(
      (current) =>
        value.offers.find((offer) => offer.id === current?.id) ??
        value.offers[0] ??
        null,
    );
    return value;
  }

  async function loadProducts() {
    const value = await api<Product[]>('/api/products');
    setProducts(value);
    return value;
  }

  useEffect(() => {
    Promise.all([
      api<FlyerDetail>(`/api/flyers/${id}`),
      api<Store[]>('/api/stores'),
      api<Product[]>('/api/products'),
    ])
      .then(([flyerData, storeData, productData]) => {
        setFlyer(flyerData);
        setSelected(flyerData.offers[0] ?? null);
        setStores(storeData);
        setProducts(productData);
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : 'Falha ao carregar folheto.',
        ),
      );
  }, [id]);

  const selectedMedia = useMemo(
    () =>
      flyer?.media.find((item) => item.mediaId === selected?.sourceMediaId) ??
      null,
    [flyer, selected],
  );

  async function run(action: string, operation: () => Promise<unknown>) {
    setBusy(action);
    setError('');
    try {
      await operation();
      await loadFlyer();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A operação falhou.');
    } finally {
      setBusy('');
    }
  }

  async function saveMetadata(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    await run('metadata', () =>
      api(`/api/flyers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          storeId: values.get('storeId') || null,
          validFrom: values.get('validFrom') || null,
          validUntil: values.get('validUntil') || null,
        }),
      }),
    );
  }

  async function extract() {
    if (
      !window.confirm(
        'A IA receberá todos os recortes em uma única requisição. Todas as ofertas atuais serão substituídas. Continuar?',
      )
    )
      return;
    await run('extract', () =>
      api(`/api/flyers/${id}/extract`, { method: 'POST' }),
    );
  }

  async function confirmFlyer() {
    await run('confirm', () =>
      api(`/api/flyers/${id}/confirm`, { method: 'POST' }),
    );
  }

  async function reopenFlyer() {
    await run('reopen', () =>
      api(`/api/flyers/${id}/reopen`, { method: 'POST' }),
    );
  }

  async function removeFlyer() {
    if (
      !window.confirm(
        'Remover o folheto e suas ofertas? Esta ação não pode ser desfeita.',
      )
    )
      return;
    try {
      await api(`/api/flyers/${id}`, { method: 'DELETE' });
      router.push('/flyers');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao remover.');
    }
  }

  if (!flyer)
    return (
      <main className="page-shell">
        {error ? <ErrorNotice message={error} /> : <Loading />}
      </main>
    );

  const reviewDisabled = flyer.status === 'CONFIRMED';
  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">Folheto #{flyer.id}</span>
          <h1>
            {flyer.store?.name ||
              flyer.extractedStoreName ||
              flyer.originalFilename}
          </h1>
          <p>
            {flyer.originalFilename} · {shortDate(flyer.validFrom)} a{' '}
            {shortDate(flyer.validUntil)}
          </p>
        </div>
        <div className="form-actions">
          <StatusBadge status={flyer.status} />
          <Link className="button" href="/flyers">
            Voltar
          </Link>
        </div>
      </header>
      {error && <ErrorNotice message={error} />}
      {flyer.errorMessage && (
        <div className="notice notice--error">
          Última extração: {flyer.errorMessage}
        </div>
      )}
      {flyer.extractionWarnings?.map((warning) => (
        <div className="notice notice--warning" key={warning}>
          {warning}
        </div>
      ))}

      <section className="panel" style={{ marginBottom: 20 }}>
        <form
          className="panel__body"
          key={`${flyer.storeId}-${flyer.validFrom}-${flyer.validUntil}`}
          onSubmit={(event) => void saveMetadata(event)}
        >
          <div className="form-grid form-grid--3">
            <label>
              Mercado
              <select
                defaultValue={flyer.storeId ?? ''}
                disabled={reviewDisabled}
                name="storeId"
              >
                <option value="">Selecione</option>
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                    {store.branch ? ` — ${store.branch}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Validade inicial
              <input
                defaultValue={flyer.validFrom ?? ''}
                disabled={reviewDisabled}
                name="validFrom"
                type="date"
              />
            </label>
            <label>
              Validade final
              <input
                defaultValue={flyer.validUntil ?? ''}
                disabled={reviewDisabled}
                name="validUntil"
                type="date"
              />
            </label>
          </div>
          {!reviewDisabled && (
            <div className="form-actions">
              <button
                className="button"
                disabled={busy === 'metadata'}
                type="submit"
              >
                Salvar identificação
              </button>
              <button
                className="button button--primary"
                disabled={Boolean(busy)}
                onClick={() => void extract()}
                type="button"
              >
                {busy === 'extract'
                  ? 'Analisando…'
                  : flyer.providerRequestCount
                    ? 'Extrair novamente com IA'
                    : 'Extrair com IA (1 requisição)'}
              </button>
              <span className="field-hint">
                {flyer.providerRequestCount} requisição(ões) registrada(s)
              </span>
            </div>
          )}
        </form>
      </section>

      <div className="review-layout">
        <section className="media-stage" aria-label="Mídia de origem">
          <div className="media-stage__toolbar">
            <span>
              {showOriginal || !selectedMedia
                ? 'Documento original'
                : `${selectedMedia.mediaId} · página ${selectedMedia.pageNumber}`}
            </span>
            <div className="form-actions" style={{ margin: 0 }}>
              <button
                className="button button--small"
                onClick={() => setShowOriginal(true)}
                type="button"
              >
                Original
              </button>
              {selectedMedia && (
                <button
                  className="button button--small"
                  onClick={() => setShowOriginal(false)}
                  type="button"
                >
                  Recorte
                </button>
              )}
            </div>
          </div>
          <div className="media-stage__viewport">
            {showOriginal || !selectedMedia ? (
              flyer.mimeType === 'application/pdf' ? (
                <iframe src={flyer.originalUrl} title="Folheto original" />
              ) : (
                <img alt="Folheto original" src={flyer.originalUrl} />
              )
            ) : (
              <div className="media-stage__image-wrap">
                <img
                  alt={`Origem de ${selected?.rawName ?? 'oferta'}`}
                  src={selectedMedia.url}
                />
                {selected?.bbox && (
                  <span
                    className="bbox"
                    style={{
                      left: `${Math.max(0, selected.bbox.x) / 10}%`,
                      top: `${Math.max(0, selected.bbox.y) / 10}%`,
                      width: `${Math.min(selected.bbox.width, 1000 - selected.bbox.x) / 10}%`,
                      height: `${Math.min(selected.bbox.height, 1000 - selected.bbox.y) / 10}%`,
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </section>

        <section className="section-stack">
          <div className="panel panel--flat" style={{ margin: 0 }}>
            <div className="panel__header">
              <div>
                <span className="eyebrow">Revisão humana</span>
                <h2>{flyer.offers.length} ofertas encontradas</h2>
              </div>
            </div>
          </div>
          {flyer.offers.length === 0 ? (
            <div className="empty panel">
              Use a IA ou adicione uma oferta manualmente.
            </div>
          ) : (
            <div className="review-list">
              {flyer.offers.map((offer) => (
                <OfferEditor
                  key={`${offer.id}-${offer.updatedAt ?? offer.reviewStatus}`}
                  offer={offer}
                  onChanged={async () => {
                    await loadFlyer();
                  }}
                  onProductsChanged={loadProducts}
                  onSelect={() => {
                    setSelected(offer);
                    setShowOriginal(!offer.sourceMediaId);
                  }}
                  products={products}
                  readOnly={reviewDisabled}
                  selected={offer.id === selected?.id}
                />
              ))}
            </div>
          )}

          {!reviewDisabled && (
            <ManualOffer flyerId={id} onAdded={loadFlyer} products={products} />
          )}

          <div className="panel panel--flat" style={{ margin: 0 }}>
            <div className="panel__body">
              <div className="form-actions" style={{ margin: 0 }}>
                <button
                  className="button button--primary"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void (reviewDisabled ? reopenFlyer() : confirmFlyer())
                  }
                  type="button"
                >
                  {reviewDisabled
                    ? busy === 'reopen'
                      ? 'Reabrindo…'
                      : 'Reabrir para corrigir'
                    : 'Confirmar folheto e publicar preços'}
                </button>
                <button
                  className="button button--danger"
                  disabled={Boolean(busy) || reviewDisabled}
                  onClick={() => void removeFlyer()}
                  type="button"
                >
                  Remover folheto
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function ManualOffer({
  flyerId,
  onAdded,
  products,
}: {
  flyerId: string;
  onAdded: () => Promise<unknown>;
  products: Product[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await api(`/api/flyers/${flyerId}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          rawName: data.get('rawName'),
          rawText: null,
          rawBrand: data.get('rawBrand') || null,
          rawVariant: null,
          rawPackageQuantity: data.get('rawPackageQuantity')
            ? Number(data.get('rawPackageQuantity'))
            : null,
          rawPackageUnit: data.get('rawPackageUnit') || null,
          rawPackageType: data.get('rawPackageType'),
          price: Number(data.get('price')),
          priceBasisQuantity: Number(data.get('priceBasisQuantity')),
          priceBasisUnit: data.get('priceBasisUnit'),
          requiresClub: false,
          conditionText: null,
          productId: data.get('productId') || null,
        }),
      });
      await onAdded();
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao adicionar.');
    }
  }
  if (!open)
    return (
      <button className="button" onClick={() => setOpen(true)} type="button">
        + Adicionar oferta manual
      </button>
    );
  return (
    <form
      className="panel panel--flat"
      onSubmit={(event) => void submit(event)}
    >
      <div className="panel__header">
        <h2>Oferta manual</h2>
      </div>
      <div className="panel__body">
        {error && <ErrorNotice message={error} />}
        <div className="form-grid">
          <label>
            Produto observado
            <input name="rawName" required />
          </label>
          <label>
            Marca
            <input name="rawBrand" />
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
              <input name="rawPackageQuantity" step="0.001" type="number" />
              <select name="rawPackageUnit">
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
            <select name="rawPackageType">
              <option value="package">Embalado</option>
              <option value="bulk">A granel</option>
              <option value="unknown">Indefinido</option>
            </select>
          </label>
          <label>
            Preço
            <input min="0.01" name="price" required step="0.01" type="number" />
          </label>
          <label>
            Base
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 7,
              }}
            >
              <input
                defaultValue="1"
                min="0.001"
                name="priceBasisQuantity"
                required
                step="0.001"
                type="number"
              />
              <select name="priceBasisUnit">
                <option value="un">un</option>
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="l">l</option>
                <option value="ml">ml</option>
              </select>
            </div>
          </label>
          <label>
            Produto canônico
            <select name="productId">
              <option value="">Vincular depois</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {[
                    product.brand,
                    product.name,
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
        <div className="form-actions">
          <button className="button button--primary" type="submit">
            Adicionar
          </button>
          <button
            className="button"
            onClick={() => setOpen(false)}
            type="button"
          >
            Cancelar
          </button>
        </div>
      </div>
    </form>
  );
}
