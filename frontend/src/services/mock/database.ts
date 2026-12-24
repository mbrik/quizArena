import type { User } from "../../types/quizarena";

export interface MockAccount extends User {
  passwordHash: string;
  passwordSalt: string;
}

export interface MockInvitation {
  code: string;
  expiresAt: number;
  usedBy: string | null;
}

export interface MockSession {
  token: string;
  userId: string;
  expiresAt: number;
}

export interface MockDatabase {
  version: 1;
  accounts: MockAccount[];
  invitations: MockInvitation[];
  sessions: MockSession[];
}

const DATABASE_KEY = "quizarena_mock_database_v1";

function createInitialDatabase(): MockDatabase {
  const sevenDays = 7 * 24 * 60 * 60 * 1000;

  return {
    version: 1,

    accounts: [],

    invitations: [
      {
        code: "DEMO-TEACHER-001",
        expiresAt: Date.now() + sevenDays,
        usedBy: null,
      },
      {
        code: "DEMO-TEACHER-002",
        expiresAt: Date.now() + sevenDays,
        usedBy: null,
      },
      {
        code: "DEMO-TEACHER-003",
        expiresAt: Date.now() + sevenDays,
        usedBy: null,
      },
    ],

    sessions: [],
  };
}

function save(database: MockDatabase): void {
  localStorage.setItem(DATABASE_KEY, JSON.stringify(database));
}

function load(): MockDatabase {
  const raw = localStorage.getItem(DATABASE_KEY);

  if (!raw) {
    const database = createInitialDatabase();

    save(database);

    return database;
  }

  const database = JSON.parse(raw) as MockDatabase;

  if (
    database.version !== 1 ||
    !Array.isArray(database.accounts) ||
    !Array.isArray(database.invitations) ||
    !Array.isArray(database.sessions)
  ) {
    throw new Error("Invalid Mock database structure.");
  }

  return database;
}

function reset(): void {
  save(createInitialDatabase());
}

export const mockDatabase = {
  load,
  save,
  reset,
};
