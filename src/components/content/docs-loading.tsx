/** The page's shape without its words, standing still. */
export function DocsLoading() {
  return (
    <div aria-label="Loading public page" aria-busy="true">
      <div className="ta-wait ta-wait-title" />
      <div className="ta-docs-wait">
        {[0, 1, 2, 3, 4, 5].map((line) => (
          <div key={line} className="ta-wait" />
        ))}
      </div>
    </div>
  )
}
