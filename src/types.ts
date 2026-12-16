export type AccountId = 'main';

export type TxType = 'income' | 'expense';

export type TxCategory =
  | 'food'
  | 'household'
  | 'transport'
  | 'bills'
  | 'personal'
  | 'health'
  | 'siblings'
  | 'salary'
  | 'shopping'
  | 'other';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: TxType;
  amount: number;
  /** Legacy field kept for migration; app now uses a single balance. */
  account?: AccountId | 'cash' | 'bank';
  category: TxCategory;
  description: string;
  itemName: string;
  photoDataUrl?: string;
  auditNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiblingPayment {
  id: string;
  date: string; // YYYY-MM-DD
  person: 'AYAAN' | 'SUHANA' | 'LAIBA';
  amount: number;
  given: boolean;
  note: string;
  createdAt: string;
}

export interface DailyNote {
  id: string;
  date: string;
  title: string;
  note: string;
  createdAt: string;
}

export type AuditScope = 'main' | 'personal' | 'other';

export interface AuditEntry {
  id: string;
  date: string;
  title: string;
  note: string;
  amount?: number;
  scope: AuditScope;
  createdAt: string;
}

export interface AccountsState {
  balance: number;
}

export interface PersonalMoneyRecord {
  id: string;
  date: string;
  amount: number;
  direction: 'in' | 'out';
  title: string;
  description: string;
  photoDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceState {
  accounts: AccountsState;
  /** Separate personal money amount — deliberately excluded from total balance and audit. */
  personalMoney: {
    amount: number;
    records: PersonalMoneyRecord[];
  };
  transactions: Transaction[];
  siblingPayments: SiblingPayment[];
  dailyNotes: DailyNote[];
  auditEntries: AuditEntry[];
}

export const CATEGORY_LABELS: Record<TxCategory, string> = {
  food: 'Food & groceries',
  household: 'Household',
  transport: 'Transport',
  bills: 'Bills & utilities',
  personal: 'Personal',
  health: 'Health',
  siblings: 'Ayaan / Suhana / Laiba',
  salary: 'Salary / income',
  shopping: 'Shopping',
  other: 'Other',
};

export const CATEGORY_COLORS: Record<TxCategory, string> = {
  food: '#FF7A00',
  household: '#0484FC',
  transport: '#7404FC',
  bills: '#FC6A6A',
  personal: '#34AADC',
  health: '#34DC0C',
  siblings: '#FF6FAE',
  salary: '#1F9A06',
  shopping: '#E0A100',
  other: '#8A9299',
};

export const SIBLINGS = ['AYAAN', 'SUHANA', 'LAIBA'] as const;
export type SiblingName = (typeof SIBLINGS)[number];
