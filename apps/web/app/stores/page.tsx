'use client';

import { useEffect, useState } from 'react';

import { Empty, ErrorNotice, Loading } from '../../components/ui';
import { api } from '../../lib/api';
import type { Store } from '../../lib/types';

export default function StoresPage() {
  const [stores, setStores] = useState<Store[] | null>(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      setStores(await api<Store[]>('/api/stores'));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Falha ao carregar mercados.',
      );
    }
  }
  useEffect(() => {
    api<Store[]>('/api/stores')
      .then(setStores)
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error
            ? cause.message
            : 'Falha ao carregar mercados.',
        ),
      );
  }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api('/api/stores', {
        method: 'POST',
        body: JSON.stringify({
          name: data.get('name'),
          branch: data.get('branch') || undefined,
          city: data.get('city') || undefined,
        }),
      });
      form.reset();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao cadastrar.');
    }
  }

  async function remove(store: Store) {
    if (!window.confirm(`Remover ${store.name}?`)) return;
    try {
      await api(`/api/stores/${store.id}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao remover.');
    }
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <span className="eyebrow">Cadastro</span>
          <h1>Mercados</h1>
          <p>
            Filiais diferentes permanecem separadas para preservar a origem dos
            preços.
          </p>
        </div>
      </header>
      {error && <ErrorNotice message={error} />}
      <section className="panel">
        <div className="panel__header">
          <h2>Novo mercado</h2>
        </div>
        <form className="panel__body" onSubmit={(event) => void create(event)}>
          <div className="form-grid form-grid--3">
            <label>
              Nome
              <input name="name" required />
            </label>
            <label>
              Filial
              <input name="branch" placeholder="Opcional" />
            </label>
            <label>
              Cidade
              <input name="city" placeholder="Opcional" />
            </label>
          </div>
          <div className="form-actions">
            <button className="button button--primary" type="submit">
              Cadastrar mercado
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <div className="panel__header">
          <h2>Mercados cadastrados</h2>
        </div>
        <div className="panel__body">
          {!stores ? (
            <Loading />
          ) : stores.length === 0 ? (
            <Empty>Nenhum mercado cadastrado.</Empty>
          ) : (
            <div className="card-grid">
              {stores.map((store) => (
                <StoreCard
                  key={store.id}
                  onChanged={load}
                  onRemove={() => void remove(store)}
                  store={store}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function StoreCard({
  onChanged,
  onRemove,
  store,
}: {
  onChanged: () => Promise<void>;
  onRemove: () => void;
  store: Store;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api(`/api/stores/${store.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.get('name'),
          branch: form.get('branch') || null,
          city: form.get('city') || null,
        }),
      });
      await onChanged();
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao corrigir.');
    }
  }
  if (editing) {
    return (
      <form className="card" onSubmit={(event) => void save(event)}>
        {error && <div className="notice notice--error">{error}</div>}
        <label>
          Nome
          <input defaultValue={store.name} name="name" required />
        </label>
        <label>
          Filial
          <input defaultValue={store.branch ?? ''} name="branch" />
        </label>
        <label>
          Cidade
          <input defaultValue={store.city ?? ''} name="city" />
        </label>
        <div className="form-actions">
          <button
            className="button button--small button--primary"
            type="submit"
          >
            Salvar
          </button>
          <button
            className="button button--small"
            onClick={() => setEditing(false)}
            type="button"
          >
            Cancelar
          </button>
        </div>
      </form>
    );
  }
  return (
    <article className="card">
      <div className="card__top">
        <h3>{store.name}</h3>
        <div className="form-actions" style={{ margin: 0 }}>
          <button
            className="button button--small"
            onClick={() => setEditing(true)}
            type="button"
          >
            Editar
          </button>
          <button
            className="button button--small button--danger"
            onClick={onRemove}
            type="button"
          >
            Remover
          </button>
        </div>
      </div>
      <p>
        {store.branch || 'Sem filial'} · {store.city || 'Cidade não informada'}
      </p>
    </article>
  );
}
