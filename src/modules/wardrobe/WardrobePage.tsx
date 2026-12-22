import { GarmentDetail } from './GarmentDetail'
import { GarmentList } from './GarmentList'

export function WardrobePage({ params }: { params: string[] }) {
  const [id] = params
  return id ? <GarmentDetail id={id} /> : <GarmentList />
}
