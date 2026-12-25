import Link from 'next/link'
import type { ReactNode } from 'react'

import { frontendPaths } from '@/config/paths'
import { siteConfig } from '@/config/site'
import type { ApiChange } from '@/lib/api/travel-types'
import { formatDelay, searchDelay } from '@/lib/travel/changes'
import { formatTime } from '@/lib/travel/format'
import { travelPaths } from '@/lib/travel/routes'

const doc = (name: string) =>
  `${siteConfig.links.api}/blob/main/docs/${name}.md`

/** The steps of today's search, each with what it did to one real question. */
const liveSteps: { name: string; does: string; example: ReactNode }[] = [
  {
    name: 'Read',
    does: 'Rules pick out the month, the regions to keep to or leave out, and the budget.',
    example: 'July, and only places in Central America.',
  },
  {
    name: 'Search',
    does: 'One search looks for the words, one for the meaning. A small model then puts the best 20 passages in order.',
    example:
      'Best places: Costa Rica, Dominical, Jacó, Playa Grande, Tamarindo.',
  },
  {
    name: 'Look up',
    does: 'The usual weather and the US travel advisory come from stored tables, never from a model’s memory.',
    example: 'Dominical in July: a high of 82°F, and rain on most days.',
  },
  {
    name: 'Show',
    does: 'Up to five places, each with its passages. When search can tell which sentence is closest to the question, that one comes first.',
    example: <q>Learning to surf is big here in Dominical.</q>,
  },
]

const laterSteps = [
  {
    name: 'Choose',
    does: 'A model picks the places whose passages answer the question, or says that none do.',
  },
  {
    name: 'Write',
    does: 'It fills a table of places against needs, and must quote a passage for every claim.',
  },
  {
    name: 'Check',
    does: 'Code compares each claim with its quote, and throws away what does not match.',
  },
]

const measured: { what: string; result: string; mind: string }[] = [
  {
    what: 'A good place among the first ten, on questions kept aside until the end',
    result: '80% of 41 questions',
    mind: 'So few questions leave a wide range, 68% to 93%. AI models made the questions and judged which places are good.',
  },
  {
    what: 'The same, on questions used while building',
    result: '89% of 84 questions',
    mind: 'Search was tuned on these questions. The true value is likely between 82% and 95%.',
  },
  {
    what: 'From an edit on Wikivoyage until search finds it',
    result: 'Half within 7 seconds, 95% within 16',
    mind: 'Four quiet hours with 61 edits. The slowest took 24 seconds.',
  },
  {
    what: 'Questions a minute, with 95% shown within 3 seconds',
    result: '150, the most that was tried',
    mind: 'Twelve questions, repeated, for 75 seconds. Above about 50 a minute some skip the last ordering step.',
  },
  {
    what: 'Questions while thousands of changed pages were read in',
    result: '33 of 71 took over 3 seconds, and 7 showed no places',
    mind: 'This is the weakest spot today.',
  },
  {
    what: 'A broken new version, released on purpose',
    result: 'Taken back within 3 minutes, by itself',
    mind: 'Until then 3 of 65 page visits failed.',
  },
]

/** The three that say most, from the table below, each with what limits it. */
const proof: { number: string; says: string; report: ReactNode }[] = [
  {
    number: '80%',
    says: 'found a good place in the first ten, on 41 unseen questions. Likely between 68% and 93%. AI models made the questions and judged the places.',
    report: <a href={doc('search-quality')}>Search quality</a>,
  },
  {
    number: '7 seconds',
    says: 'half of all edits are searchable by then, 95% by 16 s. 61 edits measured, in four quiet hours.',
    report: <a href={doc('live-updates')}>Live updates and failure tests</a>,
  },
  {
    number: '3 minutes',
    says: 'a release broken on purpose was taken back within this time, by itself. Until then 3 of 65 visits failed.',
    report: <a href={doc('releases')}>Releases that undo themselves</a>,
  },
]

/** The pipeline at work, just now. */
function NewestEdit({ change }: { change: ApiChange }) {
  const delay = searchDelay(change)
  return (
    <p className="ta-live">
      <Link href={travelPaths.changes}>Newest edit in search</Link>:{' '}
      {change.article}, {formatTime(change.edited_at)}
      {delay !== null && (
        <>
          , <b>{formatDelay(delay)}</b> after the edit
        </>
      )}
      .
    </p>
  )
}

/**
 * For the curious: first the evidence, then what each step does, and where it
 * stops.
 */
export function HowItWorks({
  newest,
}: {
  /** The page is whole without it. */
  newest?: ApiChange
}) {
  return (
    <div className="ta-read">
      <h1 className="ta-question">How it works</h1>
      <p className="ta-lead">
        Search over 32,819 places in a travel guide that anybody can edit. Every
        result shows the guide’s own words.
      </p>
      {newest && <NewestEdit change={newest} />}
      <p className="ta-code">
        Code: <a href={siteConfig.links.api}>API and search</a>,{' '}
        <a href={siteConfig.links.repository}>website</a>. Go, Python,
        PostgreSQL, Kafka and Next.js, on Kubernetes at home.
      </p>
      <ul className="ta-proof" aria-label="Measured">
        {proof.map(({ number, says, report }) => (
          <li key={number}>
            <p>
              <b>{number}</b> {says}
            </p>
            <p>{report}</p>
          </li>
        ))}
      </ul>

      <section className="ta-part">
        <h2 className="ta-h">What happens to a question</h2>
        <p>
          The example is a real one, asked on December 24, 2026:{' '}
          <b>Learning to surf in Central America in July</b>
        </p>
        <ol className="ta-steps">
          {liveSteps.map(({ name, does, example }) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{does}</p>
              <p className="ta-example">{example}</p>
            </li>
          ))}
        </ol>
        <h3 className="ta-fork">
          Once a model is connected, three more steps follow
        </h3>
        <ol className="ta-steps ta-steps-later" start={5}>
          {laterSteps.map(({ name, does }) => (
            <li key={name}>
              <h3>{name}</h3>
              <p>{does}</p>
            </li>
          ))}
        </ol>
        <p className="ta-after">
          If the model is slow, down or over its daily budget, you get today’s
          page: the places with their passages.
        </p>
      </section>

      <section className="ta-now" aria-label="What is live">
        <div>
          <h2 className="ta-h">Live today</h2>
          <p>
            Search over all of English Wikivoyage, with sources, usual weather
            and US travel advisories. New edits arrive as they are made.
          </p>
        </div>
        <div>
          <h2 className="ta-h">Not yet</h2>
          <p>
            Written answers. They are built and tested, and wait for a language
            model to be connected. Sign-in and saved trips are closed too.
          </p>
        </div>
      </section>

      <section className="ta-says">
        <h2 className="ta-h">Why every claim has a source</h2>
        <dl>
          <div>
            <dt>Today</dt>
            <dd>
              You read the guide’s own words, with a link to the article.
              Nothing is reworded.
            </dd>
          </div>
          <div>
            <dt>With a model</dt>
            <dd>
              A claim stays only if its quote stands in the passage word for
              word, and if every number and name in the claim is in the quote. A
              “not” may not get lost on the way.
            </dd>
          </div>
          <div>
            <dt>What that misses</dt>
            <dd>
              The check compares words, not meaning. A sentence with the right
              words can still twist them, and a mistake in the guide stays a
              mistake. That is why the source is one click away.
            </dd>
          </div>
        </dl>
      </section>

      <section className="ta-says">
        <h2 className="ta-h">What it refuses to do</h2>
        <dl>
          <div>
            <dt>Guess</dt>
            <dd>
              A free table tonight, or a place nobody has heard of: it says that
              it has no good information. Without a model it notices only some
              of these, 9 of 16 in our test. It turned away none of the 84
              questions that have an answer.
            </dd>
          </div>
          <div>
            <dt>Fill gaps</dt>
            <dd>
              Weather that has not been read is shown as missing, and a country
              without an advisory is not called safe.
            </dd>
          </div>
          <div>
            <dt>Obey the guide’s text</dt>
            <dd>
              <p>
                Anybody could hide instructions for a model in an article. So
                the steps that read passages cannot call tools or add links, and
                a scanner drops wording meant for a model.
              </p>
              <p>
                We tried 40 such attacks against the worst case, a scripted
                model that obeys everything it reads. With the defences off 36
                succeeded, and with them on 5. The same authors wrote the
                attacks and the defences, so expect worse from a stranger. A
                plain lie still gets through, because it looks like any other
                sentence.
              </p>
            </dd>
          </div>
        </dl>
      </section>

      <section className="ta-says">
        <h2 className="ta-h">Where it comes from, and how fresh it is</h2>
        <dl>
          <div>
            <dt>Wikivoyage</dt>
            <dd>
              The text of 32,819 places, counted on December 24, 2026. The site
              follows the live feed of edits, and a changed article is usually
              searchable within seconds.{' '}
              <Link href={travelPaths.changes}>See what changed</Link>
            </dd>
          </div>
          <div>
            <dt>Open-Meteo</dt>
            <dd>
              The usual high, low and wet days of each month, averaged over 2021
              to 2025. The free service allows about 250 new places a day, so
              many places have no weather yet.
            </dd>
          </div>
          <div>
            <dt>US Department of State</dt>
            <dd>Travel advisories, read again every six hours.</dd>
          </div>
        </dl>
        <p className="ta-after">
          Licences are listed in{' '}
          <Link href={frontendPaths.credits}>Credits</Link>.
        </p>
      </section>

      <section className="ta-part">
        <h2 className="ta-h">How well it works, measured</h2>
        <p>
          On the live system, on December 23 and 24, 2026, without a language
          model.
        </p>
        <table className="ta-measured">
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">Result</th>
              <th scope="col">Keep in mind</th>
            </tr>
          </thead>
          <tbody>
            {measured.map(({ what, result, mind }) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>
                  <b>{result}</b>
                </td>
                <td>{mind}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="ta-after">
          Everything runs on a virtual machine and a laptop at home, with one
          database and one message broker. Parts were killed on purpose and no
          edit was lost. If the laptop fails, the site is back in about a minute
          and a half, by our estimate, with slower answers, and new edits wait
          until the laptop returns. If the other machine fails, nothing takes
          over.
        </p>
      </section>

      <section className="ta-says">
        <h2 className="ta-h">Read more</h2>
        <dl>
          <div>
            <dt>Code</dt>
            <dd>
              <a href={siteConfig.links.api}>
                The API, the search and the cluster
              </a>
              , and <a href={siteConfig.links.repository}>this website</a>
            </dd>
          </div>
          <div>
            <dt>Reports</dt>
            <dd>
              <ul>
                <li>
                  <a href={doc('answering')}>
                    From question to answer, and all the attacks
                  </a>
                </li>
                <li>
                  <a href={doc('search-quality')}>Search quality</a>
                </li>
                <li>
                  <a href={doc('live-updates')}>
                    Live updates and failure tests
                  </a>
                </li>
                <li>
                  <a href={doc('load-test')}>Load test</a>
                </li>
                <li>
                  <a href={doc('failure-drills')}>Failure drills</a>
                </li>
                <li>
                  <a href={doc('releases')}>Releases that undo themselves</a>
                </li>
              </ul>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
