import { BookOpen, GraduationCap } from "lucide-react";
import { useI18n } from "../../lib/i18n";
import type { UserRole } from "../../types/quizarena";

interface RoleSelectorProps {
  value: UserRole;
  onChange: (role: UserRole) => void;
  disabled?: boolean;
}

export function RoleSelector({ value, onChange, disabled = false }: RoleSelectorProps) {
  const { t } = useI18n();

  const roles = [
    {
      value: "student",
      label: t.roleStudent,
      description: t.auth.roleStudentDesc,
      icon: GraduationCap,
    },
    {
      value: "teacher",
      label: t.roleTeacher,
      description: t.auth.roleTeacherDesc,
      icon: BookOpen,
    },
  ] as const;

  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-ink">{t.auth.roleLegend}</legend>

      <div className="grid grid-cols-2 gap-3">
        {roles.map((role) => {
          const Icon = role.icon;

          return (
            <label key={role.value} className="relative cursor-pointer">
              <input
                type="radio"
                name="accountRole"
                value={role.value}
                checked={value === role.value}
                onChange={() => onChange(role.value)}
                className="peer sr-only"
              />

              <span className="flex h-full flex-col gap-2 rounded-lg border border-border bg-white p-3 transition-colors hover:border-forest/50 peer-checked:border-forest peer-checked:bg-sage/40 peer-focus-visible:ring-2 peer-focus-visible:ring-forest/30 peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
                <Icon size={23} className="text-forest" aria-hidden="true" />

                <span className="text-sm font-semibold text-ink">{role.label}</span>

                <span className="text-xs leading-relaxed text-muted">
                  {role.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
