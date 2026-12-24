export type RegistrationRequest =
  | {
      fullName: string;
      email: string;
      password: string;
      role: "student";
      invitationCode?: never;
    }
  | {
      fullName: string;
      email: string;
      password: string;
      role: "teacher";
      invitationCode: string;
    };

export interface LoginRequest {
  email: string;
  password: string;
}
