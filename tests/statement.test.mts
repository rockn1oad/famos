import assert from "node:assert/strict";
import { test } from "node:test";

import { paydayPlan } from "../src/lib/money/payday.ts";
import {
  cardMoves,
  cardSummary,
  parseCsv,
  parseStatement,
  pocketSummary,
  previewRows,
  wealthsimpleMoves,
} from "../src/lib/money/statement.ts";

const rows = (text: string) => {
  const s = parseStatement(text);
  assert.ok(!("error" in s));
  return s;
};

const card = `Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit
2026-12-01,2026-12-02,1,"SOBEYS #1, MONCTON",Merchandise,40.00,
2026-12-01,2026-12-02,1,COFFEE,Dining,3.50,
2026-12-01,2026-12-02,1,COFFEE,Dining,3.50,
2026-12-03,2026-12-03,1,PAYMENT THANK YOU,Payment,,100.00
`;

const chequing = `transaction_date,transaction_time,account_number,account_name,account_type,transaction_type,transaction_sub_type,payee,amount
2026-12-02,09:00,A1,Chequing,Chequing,Spend,,SOBEYS,-40.00
2026-12-02,09:01,A1,Chequing,Chequing,Internal transfer,,To savings,-25.00
2026-12-02,09:02,A1,Chequing,Chequing,Withdrawal,Bill pay,Capital One,-100.00
2026-12-03,09:00,A2,Savings,Chequing,Internal transfer,,From chequing,25.00
2026-09-01,09:00,A9,Other,Chequing,Deposit,,Old,5.00
`;

test("csv: quotes, commas, escaped quotes, BOM", () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"1,2","say ""hi"""\n\n'), [
    ["a", "b"],
    ["1,2", 'say "hi"'],
  ]);
});

test("card file: repeats get their own keys; payments start unticked", () => {
  const s = rows(card);
  assert.deepEqual(
    cardMoves(s.rows).map((m) => m.key.split("|").at(-1)),
    ["1", "1", "2", "1"],
  );
  const { rows: preview } = previewRows(
    s,
    [{ date: "2026-12-01", amount: 40 }],
    [],
  );
  assert.equal(preview[0].possible_duplicate, true);
  assert.equal(preview[0].include, false);
  assert.equal(preview[0].category, "grocery");
  assert.equal(preview[3].likely_payment, true);
});

test("a Costco charge takes its receipt's name, once", () => {
  const s = rows("Date,Description,Amount\n2026-12-05,X,50\n2026-12-06,X,50\n");
  const { rows: preview } = previewRows(
    s,
    [],
    [{ receipt_date: "2026-12-04", kind: "fuel", total: 50 }],
  );
  assert.equal(preview[0].description, "Costco gas (2026-12-04)");
  assert.equal(preview[0].category, "gas");
  assert.equal(preview[1].description, "X");
});

test("a card file names the bank payment and lists the rest", () => {
  const bank = rows("Date,Description,Amount\n2026-12-04,Online pay,40\n");
  const result = previewRows(bank, [], [], rows(card).rows);
  assert.equal(result.rows[0].description, "SOBEYS #1, MONCTON");
  assert.equal(result.matched, 1);
  assert.equal(result.cardOnly, 2);
  assert.equal(result.rows[1].include, false);
});

test("Wealthsimple chequing: transfers aren't spending but move pockets", () => {
  const { rows: preview } = previewRows(rows(chequing), [], []);
  assert.deepEqual(
    preview.map((r) => [r.description, r.include]),
    [
      ["SOBEYS", true],
      ["Capital One — card payment", false],
    ],
  );
  const moves = wealthsimpleMoves(chequing);
  assert.equal(moves[0].key, "A1|2026-12-02|09:00|-40|SOBEYS|1");

  const fund = { ws_account_id: null, saved: 100 };
  const funds = [
    { ...fund, id: "1", name: "Chequing", ws_account_number: "A1" },
    { ...fund, id: "2", name: "Savings", ws_account_number: "A2" },
  ];
  const summary = pocketSummary(
    moves,
    funds,
    new Set([moves[0].key]),
    "2026-10-14",
  );
  assert.deepEqual(
    summary.funds.map((f) => [f.name, f.delta, f.after]),
    [
      ["Chequing", -125, -25],
      ["Savings", 25, 125],
    ],
  );
  assert.deepEqual(summary.unmapped, []);
});

test("card owed: counted lines plus new ones after the checked day", () => {
  const moves = cardMoves(rows(card).rows);
  const s = cardSummary(moves, { as_of: "2026-11-30", base: 500 }, [
    { key: moves[0].key, date: "2026-12-01", amount: 40 },
  ]);
  assert.equal(s.owed, 540);
  assert.equal(s.purchases, 7);
  assert.equal(s.payments, 100);
  assert.equal(s.after, 447);
});

test("payday plan: direct top-ups, spending pockets, and chequing", () => {
  const fund = { icon: "", monthly: 0, payday_confirmed: null };
  const plan = paydayPlan(
    [{ id: "p", name: "Pat Test", biweekly: 2600 }],
    [
      { id: "b1", name: "Power", monthly: 260, fund_id: null },
      { id: "b2", name: "Food", monthly: 520, fund_id: "g" },
    ],
    [
      {
        ...fund,
        id: "s",
        key: "pat_spending",
        name: "Pat spending",
        monthly: 130,
      },
      { ...fund, id: "g", key: "grocery", name: "Grocery" },
      { ...fund, id: "v", key: "vacation", name: "Vacation", monthly: 216.67 },
    ],
    [
      {
        fund_id: "v",
        source_name: "Pat top-up",
        amount: 100,
        frequency: "biweekly",
      },
    ],
    [{ fund_key: "grocery", amount: 240, description: null }],
  );
  assert.equal(plan.people[0].keeps, 60);
  assert.equal(plan.people[0].toChecking, 2440);
  assert.deepEqual(
    plan.transfers.map((t) => [t.fund.key, t.perPay, t.running]),
    [["grocery", 240, true]],
  );
  assert.equal(plan.billsFromChecking, 120);
  assert.equal(plan.left, 2080);
});
