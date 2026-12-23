'use client'

import Link from 'next/link'
import { useState } from 'react'

import { allAnswers } from '@/fixtures/travel'
import { travelPaths } from '@/lib/travel/routes'

import { V1Ask } from './ask'
import { V1Recent } from './recent'
import { V1Shell } from './shell'
import { V1Claim, V1Sheet } from './source'

const example = allAnswers[0]!
const shown = example.places[0]!

export function V1Home() {
  const [picked, setPicked] = useState(3)
  const claim = shown.claims[picked] ?? shown.claims[0]!
  return (
    <V1Shell home>
      <div className="v1-home">
        <div>
          <h1>Ask in plain English where to go.</h1>
          <p className="v1-sub">
            Get a few specific places, with reasons you can check and sources
            you can click.
          </p>
          <V1Ask placeholder={example.question} />
          <section className="v1-try" aria-labelledby="v1-try">
            <h2 className="v1-h" id="v1-try">
              Try one of these
            </h2>
            <ul>
              {allAnswers.map((answer) => (
                <li key={answer.id}>
                  <Link href={travelPaths.answer('1', answer.id, 'streaming')}>
                    {answer.question}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="v1-show" aria-label="Example: Ton Sai, Thailand">
          <div className="v1-place">
            <h2>
              Ton Sai <small>Krabi Province, Thailand</small>
            </h2>
            <ul className="v1-claims">
              {shown.claims.slice(0, 4).map((item, index) => (
                <li key={item.text}>
                  <V1Claim
                    cite={item.cite}
                    active={index === picked}
                    chip={false}
                    onPick={() => setPicked(index)}
                  >
                    {item.text}
                  </V1Claim>
                </li>
              ))}
            </ul>
          </div>
          <V1Sheet cite={claim.cite} />
        </section>
      </div>
      <V1Recent />
    </V1Shell>
  )
}
