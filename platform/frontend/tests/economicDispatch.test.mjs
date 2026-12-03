import test from "node:test";
import assert from "node:assert/strict";
import {
  EXAMPLE_TOU_TARIFF_24H,
  parseTariffCsv,
  planEconomicDispatch,
} from "../src/lib/economicDispatch.ts";

test("planEconomicDispatch prevents contingency trip when Layer C reserve covers draw", () => {
  const res = planEconomicDispatch(EXAMPLE_TOU_TARIFF_24H, 0.5, 0.25, 0.1, 0.05, null, 0.2);
  assert.equal(res.horizonHours, 24);
  assert.equal(res.unshieldedTrip, true);
  assert.equal(res.shieldedTrip, false);
  assert.equal(res.shieldedShortfall, 0);
  assert.ok(res.unshieldedShortfall > 0);
  assert.ok(res.shieldedMinSoc >= 0.25);
  assert.ok(res.reserveInsuranceCost >= 0);
});

test("parseTariffCsv reads hour,price CSV and runs dispatch", () => {
  const csv = [
    "hour,price",
    "0,20",
    "1,18",
    "2,25",
    "3,80",
    "4,110",
    "5,95",
    "6,40",
    "7,25",
  ].join("\n");
  const prices = parseTariffCsv(csv);
  assert.equal(prices.length, 8);
  const res = planEconomicDispatch(prices, 0.5, 0.25, 0.1, 0.05, null, 0.2);
  assert.equal(res.shieldedTrip, false);
});
