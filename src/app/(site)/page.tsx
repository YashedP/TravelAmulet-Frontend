import { V1Home } from '@/components/directions/v1/home'
import { V2Home } from '@/components/directions/v2/home'
import { V3Home } from '@/components/directions/v3/home'
import { parseVersion } from '@/lib/travel/routes'

const homes = { '1': V1Home, '2': V2Home, '3': V3Home }

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const Home = homes[parseVersion((await searchParams).v)]
  return <Home />
}
