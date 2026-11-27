export interface AreaResponse {
    areaId: number
    name: string
    areaCode: number
    status: boolean
    totalBranches: number
    totalCustomers: number
  }

export interface CreateAreaPayload {
  name: string;
}
  