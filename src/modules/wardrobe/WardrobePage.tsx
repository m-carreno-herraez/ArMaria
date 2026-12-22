import { AddGarment } from './AddGarment'
import { GarmentDetail } from './GarmentDetail'
import { GarmentList } from './GarmentList'

export function WardrobePage({ params }: { params: string[] }) {
  const [sub] = params
  if (sub === 'nueva') return <AddGarment />
  if (sub) return <GarmentDetail id={sub} />
  return <GarmentList />
}
