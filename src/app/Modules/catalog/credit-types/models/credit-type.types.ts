export interface CreditTypeItem {
    creditTypeId: number;
    typeName: string;
    description: string;
    interestRate: number;
    preferentialInterestRate: number;
    maxAmount: number;
    createdAt: string;
    updatedAt: string | null;
    status: boolean;
}

export interface CreateCreditTypePayload {
    typeName: string;
    description: string;
    interestRate: number;
    preferentialInterestRate: number;
    maxAmount: number;
}