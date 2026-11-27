export interface Branch {
  id: number;
  areaId: number;
  areaName: string;
  branchName: string;
  description: string;
  code: string;
  status: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export type AllBranchesResponse = Branch[];

export interface AddBranchPayload {
  areaName: string;
  branchName: string;
  description: string;
}
  