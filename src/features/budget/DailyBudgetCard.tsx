import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BigAmount } from '../../components/BigAmount';
import { Card } from '../../components/Card';
import { SectionTitle } from '../../components/SectionTitle';
import { expenses } from '../../data/budget';
import { dailyBudget } from '../../data/dailyBudget';
import { tripToday } from '../../data/trip';
import { useLanguage } from '../../i18n';
import { dayCosts, formatYenAsShekels, rangeCost } from '../../lib/dailyBudget';
import { formatDayDot, formatDayRange, formatWeekdayLetter } from '../../lib/dates';
import { formatShekelsRounded } from '../../lib/money';
import { isTripMode } from '../../lib/tripMode';
import { useYenRate } from '../yen/rate';

const first = dailyBudget[0].date;
const last = dailyBudget[dailyBudget.length - 1].date;

/** Today during the trip, otherwise the whole trip. */
function initialRange(): { from: string; to: string } {
  const now = new Date();
  const today = tripToday(now);
  if (isTripMode(now) && dailyBudget.some((day) => day.date === today)) {
    return { from: today, to: today };
  }
  return { from: first, to: last };
}

/**
 * What the days cost per person: a strip of day tickets, each with its own amount (what we really
 * spent once a day is over, otherwise the plan). Tap a day for that day, or a second day to add up
 * the days between them.
 */
export function DailyBudgetCard() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const [range, setRange] = useState(initialRange);
  const rowRef = useRef<HTMLDivElement>(null);
  const { rate } = useYenRate();
  const shekels = (yen: number) => formatYenAsShekels(yen, rate.ilsPerJpy);
  const costs = dayCosts(tripToday(new Date()), expenses, dailyBudget, rate.ilsPerJpy);
  const totals = rangeCost(range.from, range.to, costs);
  const single = range.from === range.to;

  // Keep the chosen days in view inside the strip (not by scrolling the page), centred on them.
  useEffect(() => {
    const row = rowRef.current;
    const ends = row?.querySelectorAll<HTMLElement>('[aria-pressed="true"]');
    if (!row || !ends?.length) return;
    const rowBox = row.getBoundingClientRect();
    const boxes = [...ends].map((ticket) => ticket.getBoundingClientRect());
    const left = Math.min(...boxes.map((box) => box.left));
    const right = Math.max(...boxes.map((box) => box.right));
    if (left < rowBox.left || right > rowBox.right) {
      row.scrollBy({ left: (left + right) / 2 - (rowBox.left + rowBox.width / 2) });
    }
  }, [range.from, range.to]);

  const pick = (date: string) =>
    setRange((current) =>
      current.from === current.to && current.from !== date
        ? {
            from: current.from < date ? current.from : date,
            to: current.from < date ? date : current.from,
          }
        : { from: date, to: date },
    );

  return (
    <section className="daily" aria-labelledby="daily-title">
      <SectionTitle id="daily-title">{t('daily.title')}</SectionTitle>
      <Card className="daily-card">
        <div className="daily-head" aria-live="polite">
          <BigAmount>{formatShekelsRounded(totals.agorot)}</BigAmount>
          <span className="muted">
            <b className="num">
              {single ? formatDayDot(range.from) : formatDayRange(range.from, range.to)}
            </b>
            {' · '}
            {t('daily.days', { count: totals.days })}
            {totals.spentDays > 0 && <> · {t('daily.spentDays', { count: totals.spentDays })}</>}
            {totals.cashYen > 0 && (
              <> · {t('daily.cashAmount', { amount: shekels(totals.cashYen) })}</>
            )}
          </span>
        </div>
        <div className="daily-days" ref={rowRef}>
          {costs.map((day) => {
            const edge = day.date === range.from || day.date === range.to;
            const inside = day.date > range.from && day.date < range.to;
            const cls = [
              'daily-day',
              day.spent && 'is-spent',
              inside && 'is-inside',
              day.date === range.from && 'is-from',
              day.date === range.to && 'is-to',
            ];
            return (
              <button
                key={day.date}
                type="button"
                className={cls.filter(Boolean).join(' ')}
                aria-pressed={edge}
                onClick={() => pick(day.date)}
              >
                <small>{formatWeekdayLetter(day.date, lang)}</small>
                <b className="num">{Number(day.date.slice(8))}</b>
                <small className="num">
                  {day.spent && <span aria-label={t('daily.spentMark')}>✓ </span>}
                  {formatShekelsRounded(day.agorot)}
                </small>
              </button>
            );
          })}
        </div>
        {costs.some((day) => day.spent) && (
          <p className="daily-note muted">{t('daily.spentNote')}</p>
        )}
      </Card>
    </section>
  );
}
