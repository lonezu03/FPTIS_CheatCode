export type Balance = { userId: string; balance: number };
export type Transfer = { debtorId: string; creditorId: string; amount: number };

/** Few transfers that bring every balance to zero: the largest debt pays the largest credit first. */
export function settleUp(balances: Balance[]): Transfer[] {
  const left = balances.map((item) => ({ ...item })).filter((item) => item.balance !== 0);
  const transfers: Transfer[] = [];
  for (;;) {
    left.sort((a, b) => a.balance - b.balance || a.userId.localeCompare(b.userId));
    const debtor = left[0];
    const creditor = left[left.length - 1];
    if (!debtor || debtor.balance >= 0 || creditor.balance <= 0) return transfers;
    const amount = Math.min(-debtor.balance, creditor.balance);
    transfers.push({ debtorId: debtor.userId, creditorId: creditor.userId, amount });
    debtor.balance += amount;
    creditor.balance -= amount;
  }
}
