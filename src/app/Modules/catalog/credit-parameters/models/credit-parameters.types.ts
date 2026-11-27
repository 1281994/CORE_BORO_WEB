export type CreditType = {
  creditTypeId: number;
  typeName: string;
  description: string;
  interestRate: number;
  preferentialInterestRate?: number;
  maxAmount: number;
  status?: boolean;
};

export type OperatingExpense = {
  operatingExpenseId: number;
  name: string;
  description?: string;
  amount: number;
};

export type CreditParameters = {
  creditTypes: CreditType[];
  operatingExpenses: OperatingExpense[];
};