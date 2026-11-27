export interface CreateCommerceCategoryPayload {
  categoryName: string;
  description: string | null;
}

export interface CommerceCategoryItem {
  commerceCategoryId: number;
  code: number;
  categoryName: string;
  description: string | null;
  createdAt: string;
  updatedAt: string | null;
  status: boolean;
}
