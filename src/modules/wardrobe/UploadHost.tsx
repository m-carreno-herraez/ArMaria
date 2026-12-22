import { useUploads } from '../../ui/hooks'
import { UploadReview } from './UploadReview'

/**
 * Abre la revisión de etiquetas en cuanto una foto termina de procesarse, estés donde estés.
 * Si terminan varias a la vez, se revisan de una en una por orden de llegada.
 */
export function UploadHost() {
  const next = useUploads().find((j) => j.status === 'ready')
  return next ? <UploadReview key={next.id} job={next} /> : null
}
