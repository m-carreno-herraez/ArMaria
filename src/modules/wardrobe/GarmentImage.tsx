import { getImage } from '../../db/garments'
import { displayImageKind, type Garment, type ImageKind } from '../../domain/garment'
import { useLiveQuery, useObjectUrl } from '../../ui/hooks'

interface Props {
  garment: Garment
  kind?: ImageKind
  alt: string
}

export function GarmentImage({ garment, kind = displayImageKind(garment), alt }: Props) {
  const state = useLiveQuery(() => getImage(garment.id, kind), [garment.id, kind, garment.updatedAt])
  const url = useObjectUrl(state.status === 'ok' ? state.value : undefined)
  if (!url) return null
  return <img src={url} alt={alt} />
}
