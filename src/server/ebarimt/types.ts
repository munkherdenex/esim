/**
 * Placeholder for Mongolian e-receipts (e-barimt / VAT system). Not wired in
 * yet. QPay Merchant v2 exposes POST /v2/ebarimt_v3/create with a payment_id,
 * so the likely first implementation issues a receipt right after PAID.
 */
export type EbarimtReceiverType = 'CITIZEN' | 'COMPANY';

export interface EbarimtReceiptRequest {
  orderId: string;
  /** QPay payment id the receipt is issued for. */
  paymentId: string;
  amountMnt: number;
  receiverType: EbarimtReceiverType;
  /** Citizen phone/registry number or company registry number. */
  receiver?: string;
}

export interface EbarimtReceipt {
  receiptId: string;
  lotteryNumber?: string;
  qrData?: string;
}

export interface EbarimtProvider {
  createReceipt(request: EbarimtReceiptRequest): Promise<EbarimtReceipt>;
  cancelReceipt(paymentId: string, reason?: string): Promise<void>;
}
