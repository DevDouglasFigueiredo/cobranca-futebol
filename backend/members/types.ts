export interface Rate { month: string; amountCents: number; dueDay: number }
export interface Settings {
  startMonth: string; amountCents: number; dueDay: number; pixKey: string; receiver: string; rates: Rate[];
}
export interface NameVersion { month: string; name: string }
