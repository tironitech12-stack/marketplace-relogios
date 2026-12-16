import type { EditorialWatch } from './editorialWatches'

export default function EditorialWatchImage({ watch, priority = false }: { watch: EditorialWatch; priority?: boolean }) {
  return <img
    className="editorial-watch-photo"
    src={watch.imageUrl}
    alt={`${watch.brand} ${watch.name}, referência ${watch.reference}`}
    loading={priority ? 'eager' : 'lazy'}
    decoding="async"
  />
}
