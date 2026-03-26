export interface IOrder {
  id: number;
  orderNumber: number;
  customerID: number;
  remainingCredit: number;
  link: string;
  gameType: number;
}