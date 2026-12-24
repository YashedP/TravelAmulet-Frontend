import { siteConfig } from '@/config/site'

/** Every source, typeface and earlier work this site stands on, with its licence. */
export function CreditsPage() {
  return (
    <div className="ta-read">
      <h1 className="ta-question">Credits</h1>
      <p className="ta-lead">
        Almost everything you read here was written or measured by others.
      </p>
      <section className="ta-says">
        <h2 className="ta-h">What the answers are made of</h2>
        <dl>
          <div>
            <dt>Travel text</dt>
            <dd>
              <p>
                The contributors of{' '}
                <a href="https://en.wikivoyage.org">English Wikivoyage</a>,
                under{' '}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                  CC BY-SA 4.0
                </a>
                . Each passage links to its article, whose history names the
                authors.
              </p>
              <p>
                We took out the wiki markup and cut the articles into passages.
                Anything you copy from them stays under the same licence.
              </p>
            </dd>
          </div>
          <div>
            <dt>Weather</dt>
            <dd>
              Averages for 2021 to 2025, worked out from the historical data of{' '}
              <a href="https://open-meteo.com">Open-Meteo.com</a>, under{' '}
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>
              .
            </dd>
          </div>
          <div>
            <dt>Travel advisories</dt>
            <dd>
              The <a href="https://travel.state.gov">US Department of State</a>.
              It has no part in this site. Read the original before you travel.
            </dd>
          </div>
        </dl>
      </section>
      <section className="ta-says">
        <h2 className="ta-h">What the site is made of</h2>
        <dl>
          <div>
            <dt>Typefaces</dt>
            <dd>
              <a href="https://fonts.google.com/specimen/Bricolage+Grotesque">
                Bricolage Grotesque
              </a>{' '}
              and{' '}
              <a href="https://fonts.google.com/specimen/Public+Sans">
                Public Sans
              </a>
              , both under the{' '}
              <a href="https://openfontlicense.org">SIL Open Font License</a>.
            </dd>
          </div>
          <div>
            <dt>Icons</dt>
            <dd>
              <a href="https://lucide.dev">Lucide</a>, under the{' '}
              <a href="https://lucide.dev/license">ISC License</a>.
            </dd>
          </div>
          <div>
            <dt>Code</dt>
            <dd>
              <a href={siteConfig.links.api}>The API and the search</a>, and{' '}
              <a href={siteConfig.links.repository}>this website</a>.
            </dd>
          </div>
          <div>
            <dt>The first TravelAmulet</dt>
            <dd>
              A 2024 hackathon project by a team including Joseph Helfenbein:{' '}
              <a href="https://github.com/josephHelfenbein/travel-amulet">
                josephHelfenbein/travel-amulet
              </a>
              . This site is a new build of the idea.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
