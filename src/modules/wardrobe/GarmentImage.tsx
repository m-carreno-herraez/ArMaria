import { getImage } from '../../db/garments'
import { displayImageKind, type Garment, type ImageKind } from '../../domain/garment'
import { useLiveQuery, useObjectUrl } from '../../ui/hooks'

interface Props {
  garment: Garment
  kind?: ImageKind
  alt: string
}

/**
 * Foto de la prenda. Si se muestra la base y hay máscara, la máscara (misma colocación que la base) recorta el
 * fondo gris en el propio navegador: la prenda queda suelta, con sombra, sobre cualquier superficie.
 */
export function GarmentImage({ garment, kind = displayImageKind(garment), alt }: Props) {
  const useMask = kind === 'base' && !!garment.images.mask
  const state = useLiveQuery(() => getImage(garment.id, kind), [garment.id, kind, garment.updatedAt])
  const maskState = useLiveQuery(() => (useMask ? getImage(garment.id, 'mask') : Promise.resolve(undefined)), [garment.id, useMask, garment.updatedAt])
  const url = useObjectUrl(state.status === 'ok' ? state.value : undefined)
  const maskUrl = useObjectUrl(maskState.status === 'ok' ? maskState.value : undefined)
  if (!url || (useMask && maskState.status === 'loading')) return null
  if (!maskUrl) return <img src={url} alt={alt} />
  return (
    <span className="cutout">
      {/* La máscara se encaja como la foto (object-fit: contain): cuadrada y centrada, sin estirarse con la celda */}
      <img src={url} alt={alt} style={{ maskImage: `url(${maskUrl})`, maskMode: 'luminance', maskSize: 'contain', maskPosition: 'center', maskRepeat: 'no-repeat' }} />
    </span>
  )
}
