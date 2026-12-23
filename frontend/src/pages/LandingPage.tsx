import {
  ArrowUpRight,
  ArrowRight,
  FilePenLine,
  Timer,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { Link } from "react-router-dom";
import { LandingNavbar } from "../components/LandingNavbar";
import { Logo } from "../components/Logo";
import heroImage from "../assets/images/landing-hero.png";

const features = [
  {
    icon: FilePenLine,
    title: "Create with confidence.",
    description:
      "Build meaningful assessments with customizable questions, difficulty levels, and scoring rules.",
  },
  {
    icon: Timer,
    title: "Make every second count.",
    description:
      "Take timed assessments designed to provide a fair and consistent experience for every student.",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "Turn results into progress.",
    description:
      "Understand performance through clear results, detailed corrections, and quiz leaderboards.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <LandingNavbar />

      <main>
        {/* Hero section */}
        <section className="relative isolate overflow-hidden">
          <img
            src={heroImage}
            alt="University students exploring knowledge through books and technology"
            fetchPriority="high"
            className="absolute inset-0 -z-20 hidden h-full w-full object-cover object-right lg:block"
          />

          <div className="absolute inset-0 -z-10 hidden bg-linear-to-r from-white via-white/70 to-transparent lg:block" />

          <div className="mx-auto flex max-w-7xl flex-col px-6 pb-12 pt-16 lg:min-h-[720px] lg:justify-center lg:px-10 lg:py-24">
            <div className="max-w-xl">
              <p className="mb-6 text-sm font-semibold tracking-widest text-muted uppercase">
                A better way to learn
              </p>

              <h1 className="font-display text-5xl leading-[1.12] font-semibold tracking-tight sm:text-6xl lg:text-[76px]">
                Knowledge is
                <br />
                your next
                <br />
                <span className="italic text-forest">adventure.</span>
              </h1>

              <p className="mt-7 max-w-md text-base leading-relaxed text-muted sm:text-lg">
                Create meaningful assessments, challenge your knowledge, and discover what
                you are capable of. QuizArena brings teachers and students together
                through learning.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-6">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-3 rounded-lg bg-brand px-7 py-4 font-medium text-white transition-colors hover:bg-brand-hover"
                >
                  Get started
                  <ArrowUpRight size={19} />
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center gap-2 font-medium text-ink hover:underline"
                >
                  Explore platform
                  <ArrowRight size={18} />
                </a>
              </div>
            </div>

            <img
              src={heroImage}
              alt="Illustration of students learning"
              className="mt-12 w-full object-contain lg:hidden"
            />
          </div>
        </section>

        {/* Features section */}
        <section id="features" className="scroll-mt-10 bg-white py-24 lg:py-32">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="max-w-2xl">
              <p className="mb-4 text-sm font-semibold tracking-widest text-muted uppercase">
                The platform
              </p>

              <h2 className="font-display text-4xl leading-tight font-semibold sm:text-5xl">
                Everything you need.
                <br />
                Nothing you don't.
              </h2>

              <p className="mt-5 text-lg leading-relaxed text-muted">
                Simple tools that make teaching more effective and learning more engaging.
              </p>
            </div>

            <div className="mt-16 grid gap-12 md:grid-cols-3">
              {features.map((feature) => (
                <article key={feature.title}>
                  <feature.icon size={32} strokeWidth={1.5} className="mb-6 text-ink" />

                  <h3 className="text-xl font-semibold">{feature.title}</h3>

                  <p className="mt-3 leading-relaxed text-muted">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Teachers and students */}
        <section className="bg-surface py-24">
          <div className="mx-auto grid max-w-7xl gap-16 px-6 md:grid-cols-2 lg:px-10">
            <article id="teachers" className="scroll-mt-10">
              <p className="mb-4 text-sm font-medium tracking-widest text-muted uppercase">
                For teachers
              </p>

              <h2 className="font-display text-4xl font-semibold">
                Focus on teaching.
                <br />
                We'll handle the assessment.
              </h2>

              <p className="mt-5 max-w-md leading-relaxed text-muted">
                Create quizzes, organize questions, configure scoring, and understand how
                your students perform.
              </p>

              <Link
                to="/login"
                className="mt-7 inline-flex items-center gap-2 font-semibold"
              >
                Teacher access
                <ArrowRight size={18} />
              </Link>
            </article>

            <article id="students" className="scroll-mt-10">
              <p className="mb-4 text-sm font-medium tracking-widest text-muted uppercase">
                For students
              </p>

              <h2 className="font-display text-4xl font-semibold">
                Challenge yourself.
                <br />
                Discover your potential.
              </h2>

              <p className="mt-5 max-w-md leading-relaxed text-muted">
                Take assessments, test your understanding, explore your results, and see
                how far your knowledge can take you.
              </p>

              <Link
                to="/register"
                className="mt-7 inline-flex items-center gap-2 font-semibold"
              >
                Join as a student
                <ArrowRight size={18} />
              </Link>
            </article>
          </div>
        </section>

        {/* Call to action */}
        <section className="bg-brand px-6 py-24 text-center text-white">
          <h2 className="font-display text-4xl font-semibold sm:text-5xl">
            Your next challenge starts here.
          </h2>

          <p className="mx-auto mt-5 max-w-lg leading-relaxed text-white/70">
            Make learning an experience worth looking forward to.
          </p>

          <Link
            to="/register"
            className="mt-8 inline-flex items-center gap-3 rounded-lg bg-white px-7 py-4 font-semibold text-ink transition-colors hover:bg-surface"
          >
            Get started
            <ArrowUpRight size={18} />
          </Link>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center lg:px-10">
          <Logo />

          <p className="text-sm text-muted">
            © {new Date().getFullYear()} QuizArena. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
