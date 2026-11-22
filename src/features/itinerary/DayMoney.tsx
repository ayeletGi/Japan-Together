import {
  Banknote,
  ChevronDown,
  CreditCard,
  Lightbulb,
  MapPin,
  ReceiptText,
  Ticket,
  type LucideIcon,
} from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BigAmount } from '../../components/BigAmount';
import { Card } from '../../components/Card';
import { Pill } from '../../components/Pill';
import { SectionTitle } from '../../components/SectionTitle';
import type { Tone } from '../../components/tone';
import { expenses, type CostCategory } from '../../data/budget';
import { dailyBudget, type DailyDay } from '../../data/dailyBudget';
import { tripToday } from '../../data/trip';
import { useContentProps } from '../../i18n';
import {
  byCategory,
  dayGroups,
  dayMoney,
  dayPrepaid,
  formatYenAsShekels,
  spentLines,
  sumAgorot,
  type DayGroup,
  type DayLine,
  type ShekelLine,
} from '../../lib/dailyBudget';
import { formatDotted } from '../../lib/dates';
import { formatShekelsRounded, type Agorot } from '../../lib/money';
import { CategoryDot } from '../budget/CategoryDot';
import { useYenRate } from '../yen/rate';

/** The plan's kinds take the dot of the budget category they fall under. */
const kindCategory: Record<DayGroup['key'], CostCategory> = {
  food: 'food',
  extra: 'attraction',
  shop: 'shopping',
  move: 'train',
};

const spentLook = { icon: ReceiptText, tone: 'mint' } as const;

/** The day's parts, each a pill with its own icon and tone. */
const partLook = {
  prepaid: { icon: Ticket, tone: 'lav' },
  card: { icon: CreditCard, tone: 'pink' },
  cash: { icon: Banknote, tone: 'sun' },
  spent: spentLook,
  spentSoFar: spentLook,
} satisfies Record<string, { icon: LucideIcon; tone: Tone }>;

type PartKey = keyof typeof partLook;

/**
 * A part's icon, on its pill and as the mark of its row in the list. The parts are not budget
 * categories, so their rows take this icon rather than a category's coloured dot.
 */
function PartIcon({ part, className }: { part: PartKey; className?: string }) {
  const { icon: Icon } = partLook[part];
  return <Icon className={className} size={13} aria-hidden="true" />;
}

function LineLabel({ line }: { line: DayLine }) {
  const { t } = useTranslation();
  const content = useContentProps();
  if (line.kind === 'foodSpare') return <>{t('daily.foodSpare')}</>;
  if (line.kind === 'rides') return <>{t('daily.rides')}</>;
  const label = <bdi {...content}>{line.label}</bdi>;
  return line.kind === 'luggage' ? (
    <>
      {t('daily.luggage')} {label}
    </>
  ) : (
    label
  );
}

/** One row of the list: a mark, a name and the amount, with its lines under it. */
function MoneyGroup({
  mark,
  title,
  amount,
  children,
}: {
  mark: ReactNode;
  title: string;
  amount: string;
  children: ReactNode;
}) {
  return (
    <li className="day-money-group">
      <div className="day-money-group-head">
        <span>
          {mark}
          {title}
        </span>
        <b className="num">{amount}</b>
      </div>
      <ul>{children}</ul>
    </li>
  );
}

/** Lines already in shekels: bookings paid in advance, costs recorded on the day. */
function ShekelLines({ lines }: { lines: ShekelLine[] }) {
  const content = useContentProps();
  return lines.map((line) => (
    <li key={line.id}>
      <bdi {...content}>{line.title}</bdi>
      <span className="num">{formatShekelsRounded(line.agorot)}</span>
    </li>
  ));
}

/** The plan for the day by kind, with cash marked. */
function PlanGroups({ day, ilsPerJpy }: { day: DailyDay; ilsPerJpy: number }) {
  const { t } = useTranslation();
  const shekels = (yen: number) => formatYenAsShekels(yen, ilsPerJpy);
  return dayGroups(day, dailyBudget, ilsPerJpy).map((group) => (
    <MoneyGroup
      key={group.key}
      mark={<CategoryDot category={kindCategory[group.key]} />}
      title={t(`daily.${group.key}`)}
      amount={shekels(group.yen)}
    >
      {group.lines.map((line, index) => (
        <li key={index} className={line.kind === 'foodSpare' ? 'is-spare' : undefined}>
          <span>
            {line.stop && (
              <MapPin
                className="day-money-inplan"
                size={12}
                aria-label={t('daily.inPlan')}
                role="img"
              />
            )}
            <LineLabel line={line} />
            {line.cash && (
              <Pill tone="sun" className="day-money-cash">
                {t('daily.cashTag')}
              </Pill>
            )}
          </span>
          <span className="num">{shekels(line.yen)}</span>
        </li>
      ))}
    </MoneyGroup>
  ));
}

/**
 * The day's cost per person at the end of the day page. A day that is over and has costs
 * recorded, or a day with no plan (the flight out), lists its bookings paid in advance and those
 * costs by budget category; once such a day is over it reads as what it really cost. Otherwise the plan, split into paid in advance,
 * card and cash, plus what was already spent today. Tapping it opens the full list.
 */
export function DayMoney({ date, now = new Date() }: { date: string; now?: Date }) {
  const { t } = useTranslation();
  const content = useContentProps();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const { rate } = useYenRate();
  const day = dailyBudget.find((entry) => entry.date === date);
  const spent = spentLines(date, expenses);
  const over = date < tripToday(now);
  const plan = day && !(spent.length > 0 && over) ? day : null;
  const money = plan && dayMoney(plan, expenses, dailyBudget, rate.ilsPerJpy);
  const prepaid = money ? money.prepaid : dayPrepaid(date, expenses);
  if (!day && !prepaid.length && !spent.length) return null;
  // Only a day that is over reads as what it really cost; the flight out before then does not.
  const actual = !plan && over;
  const prepaidAgorot = sumAgorot(prepaid);
  const spentAgorot = sumAgorot(spent);
  const parts: [PartKey, Agorot][] = money
    ? [
        ['prepaid', prepaidAgorot],
        ['card', money.cardAgorot],
        ['cash', money.cashAgorot],
        ['spentSoFar', spentAgorot],
      ]
    : [
        ['prepaid', prepaidAgorot],
        ['spent', spentAgorot],
      ];
  const total = money ? money.totalAgorot : prepaidAgorot + spentAgorot;
  return (
    <section className="day-money" aria-labelledby={titleId}>
      <SectionTitle id={titleId}>
        {t(actual ? 'daily.actualTitle' : 'daily.planTitle')}
      </SectionTitle>
      <Card className="day-money-card">
        <button
          type="button"
          className="day-money-head"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <BigAmount>{formatShekelsRounded(total)}</BigAmount>
          <span className="day-money-parts">
            {parts
              .filter(([, agorot]) => agorot > 0)
              .map(([key, agorot]) => (
                <Pill
                  key={key}
                  tone={partLook[key].tone}
                  className={`is-${key}`}
                  icon={<PartIcon part={key} />}
                >
                  {t(`daily.parts.${key}`, { amount: formatShekelsRounded(agorot) })}
                </Pill>
              ))}
          </span>
          <ChevronDown className="day-money-chev" size={18} aria-hidden="true" />
        </button>
        {open && (
          <div className="day-money-body">
            <ul className="day-money-groups">
              {plan ? (
                <>
                  {prepaid.length > 0 && (
                    <MoneyGroup
                      mark={<PartIcon part="prepaid" className="day-money-mark" />}
                      title={t('daily.prepaid')}
                      amount={formatShekelsRounded(prepaidAgorot)}
                    >
                      <ShekelLines lines={prepaid} />
                    </MoneyGroup>
                  )}
                  {spent.length > 0 && (
                    <MoneyGroup
                      mark={<PartIcon part="spentSoFar" className="day-money-mark" />}
                      title={t('daily.spentToday')}
                      amount={formatShekelsRounded(spentAgorot)}
                    >
                      <ShekelLines lines={spent} />
                    </MoneyGroup>
                  )}
                  <PlanGroups day={plan} ilsPerJpy={rate.ilsPerJpy} />
                </>
              ) : (
                byCategory([...prepaid, ...spent]).map((group) => (
                  <MoneyGroup
                    key={group.category}
                    mark={<CategoryDot category={group.category} />}
                    title={t(`budget.categories.${group.category}`)}
                    amount={formatShekelsRounded(sumAgorot(group.lines))}
                  >
                    <ShekelLines lines={group.lines} />
                  </MoneyGroup>
                ))
              )}
            </ul>
            {plan?.tip && (
              <p className="day-money-tip">
                <Lightbulb size={15} aria-hidden="true" />
                <bdi {...content}>{plan.tip}</bdi>
              </p>
            )}
            <p className="day-money-note muted">
              {actual
                ? t('daily.actualNote')
                : t('daily.note', {
                    rate: rate.ilsPerJpy.toFixed(4),
                    date: formatDotted(rate.date),
                  })}
            </p>
          </div>
        )}
      </Card>
    </section>
  );
}
