import { useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { ApiModeSwitch } from "./ui/ApiModeSwitch";
const navigation = [
  { label: "Features", href: "/#features" },
  { label: "For teachers", href: "/#teachers" },
  { label: "For students", href: "/#students" },
];

export function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative z-50 bg-white">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10"
      >
        <Logo />

        <div className="hidden items-center gap-9 lg:flex">
          {navigation.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-6 lg:flex">
          <ApiModeSwitch />

          <Link to="/login" className="text-sm font-semibold text-ink">
            Log in
          </Link>

          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
          >
            Get started
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-2 lg:hidden"
        >
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </nav>

      {menuOpen && (
        <div
          id="mobile-navigation"
          className="absolute inset-x-0 top-full flex flex-col gap-5 border-t border-border bg-white px-6 py-6 shadow-sm lg:hidden"
        >
          {navigation.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="font-medium text-ink"
            >
              {item.label}
            </a>
          ))}
          <ApiModeSwitch />
          <Link to="/login" onClick={() => setMenuOpen(false)}>
            Log in
          </Link>

          <Link
            to="/register"
            onClick={() => setMenuOpen(false)}
            className="rounded-lg bg-brand px-5 py-3 text-center text-white"
          >
            Get started
          </Link>
        </div>
      )}
    </header>
  );
}
