import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, CircleAlert, ImageOff, LoaderCircle, PackageSearch, RefreshCw, Search, X } from 'lucide-react';

type ProductStatus = 'ACTIVE' | 'DRAFT' | 'ARCHIVED' | 'UNLISTED';

type Product = {
  id: string;
  title: string;
  status: ProductStatus;
  vendor: string;
  productType: string;
  updatedAt: string;
  inventory: string;
  price: string;
  imageUrl: string | null;
  imageAlt: string;
};

type CatalogResponse = {
  connection: { connected: boolean; shop?: string };
  products: Product[];
};
type ApiError = Error & { code?: string };

type StatusFilter = 'ALL' | ProductStatus;

const statusFilters: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All products' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ARCHIVED', label: 'Archived' },
  { value: 'UNLISTED', label: 'Unlisted' },
];

function App() {
  const [connection, setConnection] = useState<CatalogResponse['connection']>({ connected: false });
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [configurationMissing, setConfigurationMissing] = useState(false);
  const [storageMissing, setStorageMissing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('error') === 'configuration') {
      setConfigurationMissing(true);
      setError('Add Shopify app settings to this preview deployment before connecting a store.');
    } else if (params.get('error') === 'storage_configuration') {
      setConfigurationMissing(true);
      setStorageMissing(true);
      setError('Add the Supabase URL and server-only key to this Preview deployment before connecting a store.');
    } else if (params.get('error') === 'storage_schema') {
      setConfigurationMissing(true);
      setStorageMissing(true);
      setError('The Supabase installation table is missing. Apply supabase/schema.sql, then try again.');
    } else if (params.has('error')) {
      setError('Shopify authorization could not be completed. Check the app settings, then try connecting again.');
    }
    void loadCatalog(false, params.has('error'));
    if (params.has('error') || params.has('connected')) window.history.replaceState({}, '', window.location.pathname);
  }, []);

  async function loadCatalog(isRefresh = false, preserveExistingError = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const response = await fetch('/api/products', { cache: 'no-store' });
      const payload = await response.json().catch(() => ({})) as Partial<CatalogResponse> & { error?: string; code?: string };
      if (response.status === 401) {
        setConnection({ connected: false });
        setProducts([]);
      }
      if (!response.ok) {
        const needsStorage = payload.code === 'STORAGE_CONFIGURATION_REQUIRED' || payload.code === 'STORAGE_SCHEMA_REQUIRED';
        setConfigurationMissing(payload.code === 'CONFIGURATION_REQUIRED' || needsStorage);
        setStorageMissing(needsStorage);
        const error = new Error(payload.error || 'The catalog could not be loaded.') as ApiError;
        error.code = payload.code;
        throw error;
      }
      if (!payload.connection || !Array.isArray(payload.products)) throw new Error(payload.error || 'The app server returned an unexpected response.');
      setConnection(payload.connection);
      setProducts(payload.products);
      setLastSynced(new Date());
      if (!preserveExistingError) {
        setConfigurationMissing(false);
        setStorageMissing(false);
        setError('');
      }
    } catch (cause) {
      const apiError = cause as ApiError;
      const message = cause instanceof Error ? cause.message : 'The catalog could not be loaded.';
      if (apiError.code === 'CONFIGURATION_REQUIRED') {
        setError('Add Shopify app settings to this preview deployment before connecting a store.');
      } else if (apiError.code === 'STORAGE_CONFIGURATION_REQUIRED') {
        setConfigurationMissing(true);
        setStorageMissing(true);
        setError('Add the Supabase URL and server-only key to this Preview deployment before connecting a store.');
      } else if (apiError.code === 'STORAGE_SCHEMA_REQUIRED') {
        setConfigurationMissing(true);
        setStorageMissing(true);
        setError('The Supabase installation table is missing. Apply supabase/schema.sql, then try again.');
      } else if (apiError.code === 'REAUTH_REQUIRED') {
        setError('Shopify access expired. Connect the store again to continue.');
      } else {
        setError(message.includes('Failed to fetch') ? 'The app server is unavailable. Start the app server and try again.' : message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  const counts = useMemo(() => ({
    ALL: products.length,
    ACTIVE: products.filter((product) => product.status === 'ACTIVE').length,
    DRAFT: products.filter((product) => product.status === 'DRAFT').length,
    ARCHIVED: products.filter((product) => product.status === 'ARCHIVED').length,
    UNLISTED: products.filter((product) => product.status === 'UNLISTED').length,
  }), [products]);

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesStatus = statusFilter === 'ALL' || product.status === statusFilter;
    const searchText = `${product.title} ${product.vendor} ${product.productType} ${product.id}`.toLowerCase();
    return matchesStatus && searchText.includes(query.trim().toLowerCase());
  }), [products, query, statusFilter]);

  function connectShopify() {
    setError('');
    window.location.assign('/api/shopify/connect');
  }

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="#catalog" aria-label="Apex Motor Works catalog">
          <span className="brand-mark" aria-hidden="true"><ApexMark /></span>
          <span className="brand-name">Apex <span>Motor Works</span></span>
        </a>
        <div className="header-context"><span className="context-rule" /> Catalog Bridge <span className="header-edition">/ 01</span></div>
      </header>

      <section className="catalog-page" id="catalog" aria-labelledby="page-title">
        <div className="page-intro">
          <div className="intro-copy">
            <p className="section-kicker"><span className="kicker-line" /> Apex / Parts department</p>
            <h1 id="page-title">Parts register<span className="title-period">.</span></h1>
            <p className="page-description">A live view of the components, pricing and stock in your Shopify catalog.</p>
            <ConnectionControl
              connected={connection.connected}
              shop={connection.shop}
              refreshing={refreshing}
              configurationMissing={configurationMissing}
              storageMissing={storageMissing}
              onConnect={connectShopify}
              onRefresh={() => void loadCatalog(true)}
            />
          </div>
          <div className="intro-figure" aria-hidden="true">
            <span className="figure-cross cross-top">+</span>
            <span className="figure-cross cross-bottom">+</span>
            <img src="/parts/wheel.svg" alt="" />
            <span className="figure-label"><b>FIG. 01</b> / Alloy wheel study</span>
          </div>
        </div>

        {error && !configurationMissing && (
          <div className="notice notice-error" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
            <button className="icon-button notice-dismiss" onClick={() => setError('')} aria-label="Dismiss message"><X size={16} /></button>
          </div>
        )}

        {connection.connected && (
          <div className="store-line" aria-label={`Connected store ${connection.shop}`}>
            <span className="store-check"><Check size={12} aria-hidden="true" /></span>
            <span className="store-label">Connected store</span>
            <span className="store-domain">{connection.shop}</span>
            <span className="store-line-separator" aria-hidden="true">/</span>
            <span className="sync-copy">{lastSynced ? `Synced ${lastSynced.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Ready to sync'}</span>
          </div>
        )}

        <section className="catalog-panel" aria-labelledby="catalog-heading">
          <div className="catalog-heading-row">
            <div>
              <h2 id="catalog-heading">Store catalog</h2>
              <p className="catalog-count" aria-live="polite">
                {loading ? 'Loading products…' : `${filteredProducts.length} ${filteredProducts.length === 1 ? 'product' : 'products'}`}
                {!loading && query && ` matching “${query}”`}
              </p>
            </div>
            <span className="register-label">CAT / 001</span>
          </div>

          <div className="catalog-toolbar">
            <div className="status-tabs" role="group" aria-label="Filter products by status">
              {statusFilters.map((filter) => (
                <button
                  className={`status-tab ${statusFilter === filter.value ? 'is-selected' : ''}`}
                  key={filter.value}
                  aria-pressed={statusFilter === filter.value}
                  onClick={() => setStatusFilter(filter.value)}
                  disabled={!connection.connected}
                >
                  <span>{filter.label}</span>
                  {connection.connected && <span className="tab-count">{counts[filter.value]}</span>}
                </button>
              ))}
            </div>
            <label className="search-field">
              <Search size={16} aria-hidden="true" />
              <span className="visually-hidden">Search products</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" disabled={!connection.connected} />
              {query && <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}
            </label>
          </div>

          <ProductTable
            products={filteredProducts}
            loading={loading}
            connected={connection.connected}
            hasQuery={Boolean(query)}
            onSelect={setSelectedProduct}
          />

          <footer className="catalog-footer">
            <span>Product data provided by Shopify Admin</span>
            {connection.connected && <span className="scope-note">Read-only access</span>}
          </footer>
        </section>

      </section>
      {selectedProduct && <ProductDetails product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
    </main>
  );
}

function ConnectionControl({
  connected, shop, refreshing, configurationMissing, storageMissing, onConnect, onRefresh,
}: {
  connected: boolean;
  shop?: string;
  refreshing: boolean;
  configurationMissing: boolean;
  storageMissing: boolean;
  onConnect: () => void;
  onRefresh: () => void;
}) {
  const setupHeading = storageMissing ? 'Supabase setup needed' : 'Shopify setup needed';
  const setupCopy = storageMissing ? 'Add hosted storage settings to Preview before connecting.' : 'Add the Shopify app settings to Preview before connecting.';
  if (!connected) {
    return (
      <div className="connection-control">
        <span className="connection-indicator" aria-hidden="true" />
        <div className="connection-copy"><strong>{configurationMissing ? setupHeading : 'Shopify not connected'}</strong><span id="connection-note">{configurationMissing ? setupCopy : 'Authorize read-only access to your product catalog.'}</span></div>
        <button className="primary-button" onClick={onConnect} disabled={configurationMissing} aria-describedby={configurationMissing ? 'connection-note' : undefined}>Connect Shopify <span aria-hidden="true">↗</span></button>
      </div>
    );
  }
  return (
    <div className="connection-control connected-control">
      <span className="connection-indicator is-connected" aria-hidden="true" />
      <div className="connection-copy"><strong>Shopify connected</strong><span>{shop}</span></div>
      <button className="secondary-button" onClick={onRefresh} disabled={refreshing}>
        <RefreshCw size={15} className={refreshing ? 'refreshing' : ''} aria-hidden="true" />
        {refreshing ? 'Refreshing' : 'Refresh'}
      </button>
    </div>
  );
}

function ProductTable({ products, loading, connected, hasQuery, onSelect }: {
  products: Product[];
  loading: boolean;
  connected: boolean;
  hasQuery: boolean;
  onSelect: (product: Product) => void;
}) {
  return (
    <div className="catalog-data" aria-busy={loading}>
      <div className="table-scroll" role="region" aria-label="Product catalog table" tabIndex={0}>
        <table className="product-table">
          <caption className="visually-hidden">Products in the connected Shopify store</caption>
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Status</th>
              <th scope="col">Price</th>
              <th scope="col">Inventory</th>
              <th scope="col">Product type</th>
              <th scope="col">Last updated</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td className="table-state" colSpan={6}><LoaderCircle className="loading-icon" size={18} aria-hidden="true" /> Loading your catalog</td></tr>}
            {!loading && !connected && (
              <tr><td className="table-state empty-state" colSpan={6}>
                <span className="empty-symbol"><PackageSearch size={23} aria-hidden="true" /></span>
                <strong>Your catalog will appear here</strong>
                <span>Connect the store to load product details and inventory.</span>
              </td></tr>
            )}
            {!loading && connected && products.map((product) => <ProductRow product={product} key={product.id} onSelect={onSelect} />)}
            {!loading && connected && products.length === 0 && (
              <tr><td className="table-state empty-state compact-empty" colSpan={6}>
                <span className="empty-symbol"><PackageSearch size={22} aria-hidden="true" /></span>
                <strong>{hasQuery ? 'No matching products' : 'No products in this view'}</strong>
                <span>{hasQuery ? 'Try another name, vendor, or product type.' : 'Choose another status filter to see more of the catalog.'}</span>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <ul className="mobile-product-list" aria-label="Products in the connected Shopify store">
        {loading && <li className="mobile-state"><LoaderCircle className="loading-icon" size={18} aria-hidden="true" /> Loading your catalog</li>}
        {!loading && !connected && <li className="mobile-state empty-state">
          <span className="empty-symbol"><PackageSearch size={23} aria-hidden="true" /></span>
          <strong>Your catalog will appear here</strong>
          <span>Connect the store to load product details and inventory.</span>
        </li>}
        {!loading && connected && products.map((product) => <ProductCard product={product} key={product.id} onSelect={onSelect} />)}
        {!loading && connected && products.length === 0 && <li className="mobile-state empty-state">
          <span className="empty-symbol"><PackageSearch size={22} aria-hidden="true" /></span>
          <strong>{hasQuery ? 'No matching products' : 'No products in this view'}</strong>
          <span>{hasQuery ? 'Try another name, vendor, or product type.' : 'Choose another status filter to see more of the catalog.'}</span>
        </li>}
      </ul>
    </div>
  );
}

interface ProductRowProps {
  readonly product: Product;
  readonly onSelect: (product: Product) => void;
}

function ProductRow({ product, onSelect }: ProductRowProps) {
  const statusName = product.status.toLowerCase();
  const displayStatus = statusName.charAt(0).toUpperCase() + statusName.slice(1);
  return (
    <tr>
      <th className="product-name-cell" scope="row">
        <div className="product-cell">
          <span className="product-image">
            {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <ImageOff size={17} aria-hidden="true" />}
          </span>
          <span className="product-copy"><button className="product-link" onClick={() => onSelect(product)}>{product.title} <ArrowUpRight size={13} aria-hidden="true" /></button><span className="product-vendor">{product.vendor || 'Apex Motor Works'} <span aria-hidden="true">·</span> #{product.id}</span></span>
        </div>
      </th>
      <td><span className={`status-badge status-${statusName}`}>{displayStatus}</span></td>
      <td className="price-cell">{product.price || '—'}</td>
      <td className={product.inventory === '0' ? 'inventory-empty' : 'inventory-cell'}>{product.inventory === 'Not tracked' ? 'Not tracked' : `${product.inventory} in stock`}</td>
      <td className="type-cell">{product.productType || '—'}</td>
      <td className="updated-cell">{formatUpdatedAt(product.updatedAt)}</td>
    </tr>
  );
}

interface ProductCardProps {
  readonly product: Product;
  readonly onSelect: (product: Product) => void;
}

function ProductCard({ product, onSelect }: ProductCardProps) {
  const statusName = product.status.toLowerCase();
  const displayStatus = statusName.charAt(0).toUpperCase() + statusName.slice(1);
  const inventoryClass = product.inventory === '0' ? 'inventory-empty' : 'inventory-cell';

  return (
    <li className="mobile-product-item">
      <article className="mobile-product-card">
        <div className="mobile-product-head">
          <span className="product-image">
            {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <ImageOff size={17} aria-hidden="true" />}
          </span>
          <div className="product-copy">
            <h3 className="mobile-product-title"><button className="product-link" onClick={() => onSelect(product)}>{product.title} <ArrowUpRight size={13} aria-hidden="true" /></button></h3>
            <span className="product-vendor">{product.vendor || 'Apex Motor Works'} <span aria-hidden="true">·</span> #{product.id}</span>
          </div>
          <span className={`status-badge status-${statusName}`}>{displayStatus}</span>
        </div>
        <dl className="mobile-product-details">
          <div><dt>Price</dt><dd className="price-cell">{product.price || '—'}</dd></div>
          <div><dt>Inventory</dt><dd className={inventoryClass}>{product.inventory === 'Not tracked' ? 'Not tracked' : `${product.inventory} in stock`}</dd></div>
          <div><dt>Product type</dt><dd>{product.productType || '—'}</dd></div>
          <div><dt>Last updated</dt><dd>{formatUpdatedAt(product.updatedAt)}</dd></div>
        </dl>
      </article>
    </li>
  );
}

function formatUpdatedAt(value: string) {
  const updated = value ? new Date(value) : null;
  return updated && !Number.isNaN(updated.valueOf())
    ? updated.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
}

function ApexMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 2 28 9v14L16 30 4 23V9Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="m9 22 7-13 7 13h-4l-3-6-3 6Z" fill="currentColor" />
    </svg>
  );
}

const componentStudies: Record<string, { image: string; note: string }> = {
  'Apex 10-Spoke Alloy Wheel': { image: 'wheel', note: 'Confirm wheel diameter, offset and bolt pattern before fitment.' },
  'Apex Slotted Brake Rotor': { image: 'rotor', note: 'Verify disc dimensions and hub pattern against the vehicle.' },
  'Apex Adjustable Coilover': { image: 'coilover', note: 'Check mounting points and axle load before installation.' },
  'Apex Panel Air Filter': { image: 'filter', note: 'Match the airbox dimensions to the vehicle specification.' },
  'Apex Performance Brake Caliper': { image: 'caliper', note: 'Confirm rotor clearance, mounting and hydraulic compatibility.' },
  'Apex Intake Coupler Kit': { image: 'intake', note: 'Verify pipe diameters and routing before fitting.' },
  'Apex Carbon-Style Mirror Caps': { image: 'mirror', note: 'Confirm mirror housing shape and indicator cutouts before fitting.' },
  'Apex Honeycomb Front Grille': { image: 'grille', note: 'Check bumper mounting tabs and sensor positions before fitting.' },
  'Apex Front Aero Splitter': { image: 'splitter', note: 'Confirm bumper profile, mounting points and ground clearance.' },
  'Apex Rear Fin Diffuser': { image: 'diffuser', note: 'Check bumper shape and exhaust clearance before fitting.' },
  'Apex Twin Exhaust Tip Set': { image: 'exhaust', note: 'Verify outlet diameter and mounting clearance.' },
  'Apex Shift Paddle Extensions': { image: 'paddle', note: 'Confirm the original paddle shape and attachment method.' },
};

function ProductDetails({ product, onClose }: { product: Product; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const study = componentStudies[product.title];
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="detail-dialog"
      aria-labelledby="detail-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
    >
      <div className="detail-inner">
        <div className="detail-top">
          <span className="detail-index">Apex / Component record</span>
          <button className="icon-button" onClick={() => dialog.current?.close()} aria-label="Close product details"><X size={19} /></button>
        </div>
        <div className="detail-art">
          {study ? <img src={`/parts/${study.image}.svg`} alt={`Component illustration of ${product.title}`} /> :
            product.imageUrl ? <img src={product.imageUrl} alt={product.imageAlt} /> : <ImageOff size={34} aria-label="No product image" />}
        </div>
        <div className="detail-body">
          <p className="detail-index">Shopify ID / {product.id}</p>
          <h2 id="detail-title">{product.title}</h2>
          <dl className="detail-specs">
            <div><dt>Status</dt><dd>{product.status.charAt(0) + product.status.slice(1).toLowerCase()}</dd></div>
            <div><dt>Price</dt><dd>{product.price || '—'}</dd></div>
            <div><dt>Inventory</dt><dd>{product.inventory === 'Not tracked' ? product.inventory : `${product.inventory} in stock`}</dd></div>
            <div><dt>Product type</dt><dd>{product.productType || '—'}</dd></div>
            <div><dt>Vendor</dt><dd>{product.vendor || '—'}</dd></div>
            <div><dt>Last updated</dt><dd>{formatUpdatedAt(product.updatedAt)}</dd></div>
          </dl>
          {study && <p className="fitment-note"><strong>Fitment check</strong>{study.note} Illustration is schematic.</p>}
        </div>
      </div>
    </dialog>
  );
}

export default App;
