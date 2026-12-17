// Every two weeks: who brings in what, who sends what where, and what each
// pocket should get. Ported from the old app's Payday plan. Pure, so it can be
// unit tested.

export type PayIncome = { id: string; name: string; biweekly: number };
export type PayBill = {
  id: string;
  name: string;
  monthly: number;
  fund_id: string | null;
};
export type PayFund = {
  id: string;
  key: string;
  name: string;
  icon: string;
  monthly: number;
  payday_confirmed: number | null;
};
export type PayInflow = {
  fund_id: string;
  source_name: string;
  amount: number;
  frequency: string;
};
/** Money that landed in a pocket, from recent Wealthsimple imports. */
export type PayMove = {
  fund_key: string;
  amount: number;
  description: string | null;
};

const PER_PAY = 12 / 26;
const cents = (n: number) => Math.round(n * 100) / 100;
const sum = (ns: number[]) => cents(ns.reduce((a, n) => a + n, 0));
// A few cents of slack: a benefit lands as $366.00 against a $366.03 budget.
const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
const isSpending = (f: PayFund) => /spending/i.test(f.key);

export function paydayPlan(
  incomes: PayIncome[],
  bills: PayBill[],
  funds: PayFund[],
  inflows: PayInflow[],
  moves: PayMove[],
) {
  const byId = new Map(funds.map((f) => [f.id, f]));
  const firstName = (p: PayIncome) => p.name.split(" ")[0].toLowerCase();
  const earnerFor = (text: string) =>
    incomes.find((p) => text.toLowerCase().includes(firstName(p)));
  const seen = (key: string, amount: number) =>
    moves.some((m) => m.fund_key === key && near(m.amount, amount));

  // A fund deposit named after an earner comes straight from their pay.
  const direct = incomes.map(
    () => [] as { fund: PayFund; perPay: number; native: number }[],
  );
  const covered = new Map<string, number>();
  for (const inflow of inflows) {
    const fund = byId.get(inflow.fund_id);
    const earner = earnerFor(inflow.source_name);
    if (inflow.frequency === "once" || !fund || !earner) continue;
    const biweekly = inflow.frequency === "biweekly";
    direct[incomes.indexOf(earner)].push({
      fund,
      perPay: cents(biweekly ? inflow.amount : inflow.amount * PER_PAY),
      native: inflow.amount,
    });
    covered.set(
      fund.id,
      (covered.get(fund.id) ?? 0) +
        (biweekly ? (inflow.amount * 26) / 12 : inflow.amount),
    );
  }

  const people = incomes.map((income, i) => {
    // Personal spending pockets stay with their owner, and a bill paid from
    // one comes straight out of that paycheque.
    const mine = funds.filter(
      (f) => isSpending(f) && earnerFor(f.name) === income,
    );
    const keeps = sum(mine.map((f) => cents(f.monthly * PER_PAY)));
    const ownBills = bills
      .filter((b) => mine.some((f) => f.id === b.fund_id))
      .map((b) => ({ ...b, perPay: cents(b.monthly * PER_PAY) }));
    const toChecking = cents(
      income.biweekly -
        keeps -
        sum(direct[i].map((d) => d.perPay)) -
        sum(ownBills.map((b) => b.perPay)),
    );

    // What actually landed in chequing from this person.
    const name = firstName(income);
    const named = moves.find(
      (m) =>
        m.fund_key === "checking" &&
        m.description?.toLowerCase().includes(name),
    );
    const internal = keeps
      ? moves.find(
          (m) =>
            m.fund_key === "checking" &&
            /internal transfer/i.test(m.description ?? "") &&
            m.amount > 500,
        )
      : undefined;
    const lastSent = (named ?? internal)?.amount ?? null;
    // A top-up can travel through chequing first: any combination counts.
    let runningWith: string[] | null = null;
    if (lastSent !== null) {
      for (let mask = 0; mask < 1 << direct[i].length; mask++) {
        const extra = direct[i].filter((_, j) => mask & (1 << j));
        if (near(toChecking + sum(extra.map((d) => d.perPay)), lastSent)) {
          runningWith = extra.map((d) => d.fund.name);
          break;
        }
      }
    }
    return {
      income,
      keeps,
      ownBills,
      toChecking,
      lastSent,
      runningWith,
      direct: direct[i].map((d) => ({
        ...d,
        seen: seen(d.fund.key, d.native),
      })),
    };
  });

  // Out of chequing: bills that live in a pocket, and the part of each fund
  // nobody sends directly.
  const transfers = funds
    .filter((f) => !isSpending(f))
    .map((fund) => {
      const pocketBills =
        fund.key === "checking"
          ? 0
          : sum(
              bills.filter((b) => b.fund_id === fund.id).map((b) => b.monthly),
            );
      const needed = fund.monthly + pocketBills - (covered.get(fund.id) ?? 0);
      return { fund, needed };
    })
    .filter((t) => t.needed > 0.5)
    .map(({ fund, needed }) => {
      const perPay = cents(needed * PER_PAY);
      const running = seen(fund.key, perPay);
      const confirmed = near(fund.payday_confirmed ?? -1, perPay);
      return { fund, perPay, running, confirmed };
    })
    .sort((a, b) => b.perPay - a.perPay);

  const billsFromChecking = cents(
    sum(
      bills
        .filter((b) => {
          const fund = b.fund_id ? byId.get(b.fund_id) : undefined;
          return !fund || fund.key === "checking";
        })
        .map((b) => b.monthly),
    ) * PER_PAY,
  );
  const intoChecking = sum(people.map((p) => Math.max(0, p.toChecking)));
  const left = cents(
    intoChecking - sum(transfers.map((t) => t.perPay)) - billsFromChecking,
  );
  return {
    people,
    transfers,
    billsFromChecking,
    intoChecking,
    left,
    payTotal: sum(incomes.map((i) => i.biweekly)),
  };
}
