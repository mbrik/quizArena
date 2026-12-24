import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  Check,
  FilePenLine,
  Timer,
} from "lucide-react";
import { Link } from "react-router-dom";
import { LandingNavbar } from "../components/LandingNavbar";
import { Logo } from "../components/Logo";
import { ScrollProgressBar } from "../components/ui/ScrollProgressBar";
import { useI18n } from "../lib/i18n";
import heroImage from "../assets/images/landing-hero.png";

export function LandingPage() {
  const { t } = useI18n();

  const features = [
    {
      number: "01",
      icon: FilePenLine,
      title: t.landing.feature1Title,
      description: t.landing.feature1Desc,
      chips: t.landing.feature1Chips,
    },
    {
      number: "02",
      icon: Timer,
      title: t.landing.feature2Title,
      description: t.landing.feature2Desc,
      chips: t.landing.feature2Chips,
    },
    {
      number: "03",
      icon: ChartNoAxesColumnIncreasing,
      title: t.landing.feature3Title,
      description: t.landing.feature3Desc,
      chips: t.landing.feature3Chips,
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <ScrollProgressBar />
      <LandingNavbar />

      <main>
        {/* Hero section */}
        <section className="relative isolate overflow-hidden border-b border-border/70">
          <img
            src={heroImage}
            alt="University students exploring knowledge through books and technology"
            fetchPriority="high"
            className="absolute inset-0 -z-20 hidden h-full w-full object-cover object-right rtl:scale-x-[-1] lg:block"
          />

          {/* Warm cream directional scrim for crisp copy legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 hidden ltr:bg-linear-to-r rtl:bg-linear-to-l from-canvas via-canvas/82 to-transparent lg:block"
          />

          {/* Subtle radial cream scrim behind the left editorial text column */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 hidden lg:block"
            style={{
              background:
                "radial-gradient(46% 72% at 24% 48%, rgba(248, 247, 243, 0.94) 0%, rgba(248, 247, 243, 0.62) 56%, transparent 100%)",
            }}
          />

          <div className="mx-auto flex max-w-7xl flex-col px-6 pb-10 pt-10 lg:min-h-[560px] lg:justify-center lg:px-10 lg:py-12">
            <div className="max-w-xl">
              <p className="mb-4 text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase">
                {t.landing.heroEyebrow}
              </p>

              <h1 className="font-display text-5xl leading-[1.08] font-semibold tracking-tight sm:text-6xl lg:text-[66px]">
                {t.landing.heroLine1}
                <br />
                {t.landing.heroLine2}
                <br />
                <span className="italic text-forest">{t.landing.heroHighlight}</span>
              </h1>

              <p className="mt-5 max-w-md text-base leading-relaxed text-ink-soft sm:text-lg">
                {t.landing.heroDesc}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-5">
                <Link
                  to="/register"
                  className="btn-press cta-glide inline-flex items-center gap-2.5 rounded-lg bg-brand px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 sm:text-base"
                >
                  {t.navGetStarted}
                  <ArrowUpRight
                    size={18}
                    className="cta-arrow cta-arrow-ne"
                    aria-hidden="true"
                  />
                </Link>

                <a
                  href="#features"
                  className="group inline-flex items-center gap-2 rounded-md px-1 py-2 text-sm font-semibold text-ink hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2 sm:text-base"
                >
                  {t.landing.heroExplore}
                  <ArrowRight
                    size={18}
                    className="cta-arrow cta-arrow-e rtl:rotate-180"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            <img
              src={heroImage}
              alt="Illustration of students learning"
              className="mt-10 w-full rounded-xl object-contain lg:hidden"
            />
          </div>
        </section>

        {/* Features section */}
        <section id="features" className="scroll-mt-10 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="max-w-2xl">
              <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase">
                {t.landing.featuresEyebrow}
              </p>

              <h2 className="font-display text-4xl leading-tight font-semibold sm:text-5xl">
                {t.landing.featuresTitle1}
                <br />
                {t.landing.featuresTitle2}
              </h2>

              <p className="mt-4 text-lg leading-relaxed text-ink-soft">
                {t.landing.featuresDesc}
              </p>
            </div>

            <div className="mt-14 grid gap-10 md:grid-cols-3 lg:gap-12">
              {features.map((feature) => (
                <article
                  key={feature.number}
                  className="flex flex-col border-t border-border-strong pt-7"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <span className="tabular-num font-mono text-xs font-semibold tracking-wide text-forest">
                      {feature.number}
                    </span>
                    <feature.icon
                      size={26}
                      strokeWidth={1.5}
                      className="text-ink"
                      aria-hidden="true"
                    />
                  </div>

                  <h3 className="font-display text-2xl font-semibold text-ink">
                    {feature.title}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
                    {feature.description}
                  </p>

                  <ul className="mt-5 flex flex-wrap gap-2 pt-1">
                    {feature.chips.map((chip) => (
                      <li
                        key={chip}
                        className="inline-flex items-center rounded-full border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-soft"
                      >
                        {chip}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Teachers and students */}
        <section className="border-t border-border bg-canvas py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-8 px-6 md:grid-cols-2 lg:px-10">
            <article
              id="teachers"
              className="surface-folio scroll-mt-10 flex flex-col justify-between rounded-2xl border border-border p-8 sm:p-10"
            >
              <div>
                <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-ochre uppercase">
                  {t.navTeachers}
                </p>

                <h2 className="font-display text-3xl leading-snug font-semibold sm:text-4xl">
                  {t.landing.teachersTitle1}
                  <br />
                  {t.landing.teachersTitle2}
                </h2>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
                  {t.landing.teachersDesc}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-border pt-6">
                  {t.landing.teachersBullets.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-ink-soft"
                    >
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-forest"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/login"
                className="group mt-8 inline-flex w-fit items-center gap-2 rounded-md text-sm font-semibold text-ink transition-colors hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                {t.landing.teachersCta}
                <ArrowRight
                  size={17}
                  className="cta-arrow cta-arrow-e rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </article>

            <article
              id="students"
              className="surface-folio scroll-mt-10 flex flex-col justify-between rounded-2xl border border-border p-8 sm:p-10"
            >
              <div>
                <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-forest uppercase">
                  {t.navStudents}
                </p>

                <h2 className="font-display text-3xl leading-snug font-semibold sm:text-4xl">
                  {t.landing.studentsTitle1}
                  <br />
                  {t.landing.studentsTitle2}
                </h2>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
                  {t.landing.studentsDesc}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-border pt-6">
                  {t.landing.studentsBullets.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-ink-soft"
                    >
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-forest"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/register"
                className="group mt-8 inline-flex w-fit items-center gap-2 rounded-md text-sm font-semibold text-ink transition-colors hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40 focus-visible:ring-offset-2"
              >
                {t.landing.studentsCta}
                <ArrowRight
                  size={17}
                  className="cta-arrow cta-arrow-e rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>
            </article>
          </div>
        </section>

        {/* Call to action */}
        <section className="bg-brand px-6 py-14 text-center text-white sm:py-16">
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">
            {t.landing.ctaTitle}
          </h2>

          <p className="mx-auto mt-3.5 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
            {t.landing.ctaDesc}
          </p>

          <Link
            to="/register"
            className="btn-press cta-glide mt-7 inline-flex items-center gap-2.5 rounded-lg bg-white px-7 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-brand"
          >
            {t.navGetStarted}
            <ArrowUpRight
              size={17}
              className="cta-arrow cta-arrow-ne"
              aria-hidden="true"
            />
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-9 md:flex-row md:items-center lg:px-10">
          <Logo />

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-ink-soft"
          >
            <a
              href="/#features"
              className="rounded-md transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navFeatures}
            </a>
            <a
              href="/#teachers"
              className="rounded-md transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navTeachers}
            </a>
            <a
              href="/#students"
              className="rounded-md transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navStudents}
            </a>
            <Link
              to="/login"
              className="rounded-md font-semibold text-ink transition-colors hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/40"
            >
              {t.navLogin}
            </Link>
          </nav>

          <p className="text-sm text-ink-soft">
            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
              © {new Date().getFullYear()} QuizArena.
            </span>{" "}
            {t.footerRights}
          </p>
        </div>
      </footer>
    </div>
  );
}
