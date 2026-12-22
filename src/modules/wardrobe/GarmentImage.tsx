import { getImage } from '../../db/garments'
import { displayImageKind, type Garment, type ImageKind } from '../../domain/garment'
import { useLiveQuery, useObjectUrl } from '../../ui/hooks'

interface Props {
  garment: Garment
  kind?: ImageKind
  alt: string
  width?: number
}

export function GarmentImage({ garment, kind = displayImageKind(garment), alt, width }: Props) {
  const state = useLiveQuery(() => getImage(garment.id, kind), [garment.id, kind, garment.updatedAt])
  const url = useObjectUrl(state.status === 'ok' ? state.value : undefined)
  if (state.status === 'loading') return <span>Cargando imagen…</span>
  if (!url) return <span>Sin imagen</span>
  return <img src={url} alt={alt} width={width} />
}
