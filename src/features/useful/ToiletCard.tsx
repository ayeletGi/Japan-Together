import type { ReactNode } from 'react';
import { Toilet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IconTile } from '../../components/IconTile';
import { toiletParts, toiletTips, type ToiletPart } from '../../data/toilet';
import { useLanguage } from '../../i18n';

/** A row of spray drops, as the wash symbols draw the water. */
function Drops({ at }: { at: [number, number][] }) {
  return (
    <g fill="currentColor" stroke="none">
      {at.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />
      ))}
    </g>
  );
}

/** Spray rising in a Y to the point (x, 31): two arms of drops and a stem below. */
const spray = (x: number): [number, number][] => [
  [x - 14, 31],
  [x - 10.5, 29.5],
  [x - 7, 29.5],
  [x - 3.5, 31],
  [x + 3.5, 31],
  [x + 7, 29.5],
  [x + 10.5, 29.5],
  [x + 14, 31],
  [x, 34],
  [x, 38.5],
  [x, 43],
];

/** The bowl in side view, under the lid and seat symbols. */
const bowl = <path d="M11 31h24v12H23c-6 0-10-5-12-12z" />;

/**
 * Each button's symbol, drawn after the symbols Japan's toilet makers agreed in 2017.
 * Strength has no standard symbol: panels print + and −.
 */
const pictograms: Record<ToiletPart['id'], ReactNode> = {
  rear: (
    <>
      <path d="M9 6c0 17 14 17 15 7 1 10 15 10 15-7" />
      <Drops at={spray(24)} />
    </>
  ),
  bidet: (
    <>
      <circle cx="33" cy="8" r="3.4" fill="currentColor" stroke="none" />
      <path d="M35.5 5.5c2.5-.5 4 1 4.5 3-1.5 0-3-.5-4-1z" fill="currentColor" stroke="none" />
      <path d="M33 16v9H19l-5 6" strokeWidth="5" />
      <Drops
        at={spray(27)
          .filter(([x]) => x > 17)
          .map(([x, y]) => [x, y + 2])}
      />
    </>
  ),
  stop: <rect x="13" y="13" width="22" height="22" rx="2" fill="currentColor" stroke="none" />,
  strength: <path d="M7 24h12M28 24h12M34 18v12" />,
  dry: <path d="M9 15c10-1 20 1 29-4M9 24c10-1 20 1 29-2M9 33c10-1 20 0 29 2" />,
  flushBig: (
    <g transform="translate(24 24) scale(1.3) translate(-24 -24)" strokeWidth="2.6">
      <path d="M24 24c-3-4 4-8 8-3 6 7-2 17-11 15M24 24c3 4-4 8-8 3-6-7 2-17 11-15" />
      <Drops
        at={[
          [30, 11],
          [34, 13],
          [11, 21],
          [10, 25],
          [11, 29],
          [17, 39],
        ]}
      />
    </g>
  ),
  flushSmall: (
    <g transform="translate(24 24) scale(1.15) translate(-24 -24)" strokeWidth="2.8">
      <path d="M24 22c-2-4 5-6 7-1 4 8-6 15-14 9M24 22c2 4-4 6-6 2" />
      <Drops
        at={[
          [14, 17],
          [14, 21],
          [16, 36],
        ]}
      />
    </g>
  ),
  lid: (
    <>
      {bowl}
      <path d="M11 26h14M27 13l5 10M14 17c4-6 10-9 18-9M14 17l-1-5M14 17l5 0M32 8l-4-3M32 8l-3 4" />
    </>
  ),
  seat: (
    <>
      {bowl}
      <path d="M36 9v15M22 19l12 6M16 26c0-8 4-14 11-17M16 26l-3-4M16 26l3-4M27 9l-5-1M27 9l-1 5" />
    </>
  ),
};

/** How to use the bidet toilet: each button as it looks on the panel, named, and what is not on it. */
export function ToiletCard() {
  const { t } = useTranslation();
  const lang = useLanguage();
  return (
    <section className="card toilet-card" aria-labelledby="toilet-title">
      <h2 id="toilet-title" className="card-head">
        <IconTile tone="sky" size="sm">
          <Toilet size={16} />
        </IconTile>
        {t('useful.toilet.title')}
      </h2>
      <ul className="toilet-controls" aria-label={t('useful.toilet.controls')}>
        {toiletParts.map((part) => (
          <li key={part.id} className="toilet-control">
            <span className={`toilet-button toilet-button--${part.id}`} aria-hidden="true">
              <svg viewBox="0 0 48 48">{pictograms[part.id]}</svg>
              <span className="jp" lang="ja">
                {part.ja}
              </span>
            </span>
            <span className="toilet-text">
              <strong>{part.label[lang]}</strong>
              <small className="muted">{part.hint[lang]}</small>
            </span>
          </li>
        ))}
      </ul>
      <ul className="toilet-tips">
        {toiletTips.map((tip) => (
          <li key={tip.en}>{tip[lang]}</li>
        ))}
      </ul>
    </section>
  );
}
