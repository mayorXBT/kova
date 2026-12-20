export const VAULT_EVENT_MESSAGES: Record<number, string> = {
  1: "Confidential deposit confirmed in your Kova Vault Cash.",
  2: "Confidential withdrawal completed.",
  3: "Encrypted salary split rules updated.",
  4: "Your private salary split was executed.",
  5: "Blind rebalance parameters updated.",
  6: "Blind vault rebalance completed with zero amounts exposed.",
  7: "Recurring private Auto-Pay rule updated.",
  8: "Scheduled private Auto-Pay executed.",
  9: "Spend-Only-Profits principal floor updated.",
  10: "Encrypted strategy configuration created or updated.",
  11: "Vault Cash allocated to an encrypted strategy with zero amounts exposed.",
  12: "Funds deallocated from an encrypted strategy back to Vault Cash.",
  13: "Automated blind strategy rebalance completed with zero amounts exposed.",
  14: "Encrypted IF / ELSE strategy rule updated with zero trigger prices exposed.",
};

export function formatVaultNotification(
  eventType: number,
  timestamp: bigint,
  txHash?: string
): string {
  const headline =
    VAULT_EVENT_MESSAGES[eventType] ??
    `Kova vault activity recorded (event type ${eventType}).`;

  const isoTime =
    timestamp > 0n
      ? new Date(Number(timestamp) * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC")
      : new Date().toISOString().replace("T", " ").replace(".000Z", " UTC");

  const lines = [
    "Kova Zero-Leak Alert",
    "",
    headline,
    `Time: ${isoTime}`,
  ];

  if (txHash) {
    lines.push(`Tx: https://testnet.bscscan.com/tx/${txHash}`);
  }

  return lines.join("\n");
}
