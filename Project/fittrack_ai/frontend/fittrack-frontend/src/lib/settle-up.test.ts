import { describe, expect, it } from "vitest";
import { settleUp } from "./settle-up";

describe("settleUp", () => {
  it("clears every balance with few transfers", () => {
    const balances = [{ userId: "a", balance: -70 }, { userId: "b", balance: 100 }, { userId: "c", balance: -50 }, { userId: "d", balance: 20 }, { userId: "e", balance: 0 }];
    const transfers = settleUp(balances);
    expect(transfers.length).toBeLessThanOrEqual(3);
    const after = new Map(balances.map((item) => [item.userId, item.balance]));
    for (const { debtorId, creditorId, amount } of transfers) {
      expect(amount).toBeGreaterThan(0);
      after.set(debtorId, after.get(debtorId)! + amount);
      after.set(creditorId, after.get(creditorId)! - amount);
    }
    expect([...after.values()].every((value) => value === 0)).toBe(true);
    expect(balances[0].balance).toBe(-70);
  });

  it("has nothing to do for settled or incomplete balances", () => {
    expect(settleUp([])).toEqual([]);
    expect(settleUp([{ userId: "a", balance: 0 }])).toEqual([]);
    expect(settleUp([{ userId: "a", balance: 10 }])).toEqual([]);
  });
});
