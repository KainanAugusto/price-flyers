'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Empty, ErrorNotice, Loading, StatusBadge } from '../../components/ui';
import { api, shortDate } from '../../lib/api';
import type { FlyerSummary, Store } from '../../lib/types';

export default function FlyersPage() {
  const router = useRouter();
  const [flyers, setFlyers] = useState<FlyerSummary[] | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    Promise.all([
      api<FlyerSummary[]>('/api/flyers'),
      api<Store[]>('/api/stores'),
    ])
      .then(([flyerData, storeData]) => {
        setFlyers(flyerData);
        setStores(storeData);
      })
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Falha ao carregar folhetos.',
        ),
      );
  }, []);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUploading(true);
    setError('');
    try {
      const result = await api<{ id: string }>('/api/flyers', {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      router.push(`/flyers/${result.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha no upload.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">Entrada e revisão</span>
          <h1>Folhetos</h1>
          <p>
            Envie uma imagem ou PDF. Você pode cadastrar tudo manualmente ou
            usar uma única chamada da IA.
          </p>
        </div>
      </header>
      {error && <ErrorNotice message={error} />}

      <section className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Novo documento</span>
            <h2>Enviar folheto</h2>
          </div>
        </div>
        <form className="panel__body" onSubmit={upload}>
          <div className="form-grid form-grid--3">
            <label>
              Arquivo
              <input
                accept="image/jpeg,image/png,image/webp,application/pdf"
                name="file"
                required
                type="file"
              />
            </label>
            <label>
              Mercado{' '}
              <select defaultValue="" name="storeId">
                <option value="">Detectar ou informar depois</option>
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
              <input name="validFrom" type="date" />
            </label>
            <label>
              Validade final
              <input name="validUntil" type="date" />
            </label>
          </div>
          <div className="form-actions">
            <button
              className="button button--primary"
              disabled={uploading}
              type="submit"
            >
              {uploading ? 'Enviando…' : 'Enviar e revisar'}
            </button>
            <span className="field-hint">
              JPEG, PNG, WebP ou PDF; máximo configurado em 20 MB.
            </span>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel__header">
          <div>
            <span className="eyebrow">Biblioteca</span>
            <h2>Documentos enviados</h2>
          </div>
        </div>
        <div className="panel__body">
          {!flyers ? (
            <Loading />
          ) : flyers.length === 0 ? (
            <Empty>Nenhum folheto enviado.</Empty>
          ) : (
            <div className="card-grid">
              {flyers.map((flyer) => (
                <Link
                  className="card"
                  href={`/flyers/${flyer.id}`}
                  key={flyer.id}
                >
                  <div className="card__top">
                    <h3>{flyer.storeName || flyer.originalFilename}</h3>
                    <StatusBadge status={flyer.status} />
                  </div>
                  <p>
                    {flyer.storeName
                      ? flyer.originalFilename
                      : 'Mercado ainda não informado'}
                    <br />
                    Validade: {shortDate(flyer.validFrom)} a{' '}
                    {shortDate(flyer.validUntil)}
                  </p>
                  {flyer.errorMessage && (
                    <p style={{ color: 'var(--danger)' }}>
                      {flyer.errorMessage}
                    </p>
                  )}
                  <div className="card__meta">
                    <span>{flyer.offerCount} ofertas</span>
                    <span>#{flyer.id}</span>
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
