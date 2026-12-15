import type { Strap, Watch } from './data'

export default function CatalogMedia({ product, index = 0 }: { product: Watch | Strap; index?: number }) {
  const url = product.photos?.[index] || product.photos?.[0]
  return url
    ? <img className="catalog-photo" src={url} alt={product.name} loading="lazy" />
    : <div className="catalog-photo-placeholder" role="img" aria-label={`Foto de ${product.name} indisponível`}>Foto indisponível</div>
}
