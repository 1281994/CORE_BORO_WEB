export type ApiResponse<TData = unknown> = {
  success: boolean;
  message: string;
  data: TData;
};

export type LoginSuccessData = {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
  userName: string;
  userId: string;
};
