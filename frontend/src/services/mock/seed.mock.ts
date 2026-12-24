import { demoAccounts } from "../../config/demoAccounts";

import { mockDatabase, type MockAccount } from "./database";

import { createSalt, hashMockPassword } from "./password.mock";

async function seedDemoAccounts(): Promise<void> {
  for (const demo of Object.values(demoAccounts)) {
    const database = mockDatabase.load();

    const exists = database.accounts.some((account) => account.email === demo.email);

    if (exists) {
      continue;
    }

    const passwordSalt = createSalt();

    const passwordHash = await hashMockPassword(demo.password, passwordSalt);

    const currentDatabase = mockDatabase.load();

    const alreadyExists = currentDatabase.accounts.some(
      (account) => account.email === demo.email,
    );

    if (alreadyExists) {
      continue;
    }

    const account: MockAccount = {
      id: crypto.randomUUID(),
      fullName: demo.fullName,
      email: demo.email,
      role: demo.role,
      passwordSalt,
      passwordHash,
    };

    currentDatabase.accounts.push(account);

    mockDatabase.save(currentDatabase);
  }
}

let initialization: Promise<void> | null = null;

export function ensureDemoAccounts(): Promise<void> {
  if (!initialization) {
    initialization = seedDemoAccounts().catch((error) => {
      initialization = null;
      throw error;
    });
  }

  return initialization;
}
