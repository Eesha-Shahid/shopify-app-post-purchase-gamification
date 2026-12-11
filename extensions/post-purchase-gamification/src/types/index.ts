export interface IOrder {
  id: number;
  orderNumber: number;
  customerID: number;
  remainingCredit: number;
  link: string;
  gameType: number;
  i18n?: { language: string; messages: Record<string, string> };
}