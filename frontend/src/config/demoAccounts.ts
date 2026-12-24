import type { UserRole } from "../types/quizarena";

interface DemoAccount {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}

export const demoAccounts = {
  teacher: {
    fullName: "Demo Teacher",
    email: "teacher@quizarena.demo",
    password: "Teacher123",
    role: "teacher",
  },

  teacher2: {
    fullName: "Demo Teacher 2",
    email: "teacher2@quizarena.demo",
    password: "Teacher123",
    role: "teacher",
  },

  student: {
    fullName: "Demo Student",
    email: "student@quizarena.demo",
    password: "Student123",
    role: "student",
  },

  student2: {
    fullName: "Demo Student 2",
    email: "student2@quizarena.demo",
    password: "Student123",
    role: "student",
  },
} satisfies Record<string, DemoAccount>;
