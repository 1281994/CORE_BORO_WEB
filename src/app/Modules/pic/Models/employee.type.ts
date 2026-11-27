export interface Employee {
    id: number;
    fullName: string;
    status: boolean;
    username: string;
    roles: string[];
    assignedPermissions: string[];
    createAt: string;
}