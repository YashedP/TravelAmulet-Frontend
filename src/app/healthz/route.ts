/** Says this server is up. It asks nothing of the API, on purpose. */
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'cache-control': 'no-store' } },
  )
}
