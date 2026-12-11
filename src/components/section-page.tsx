import Link from "next/link";

type Props = {
  title: string;
  subtitle: string;
  description: string;
  features: string[];
};

export default function SectionPage({
  title,
  subtitle,
  description,
  features,
}: Props) {
  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f8f3] px-5 py-8 text-[#183b2c]">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm text-[#64816e]">
          ← العودة إلى الرئيسية
        </Link>

        <header className="mb-9 mt-10">
          <p className="mb-3 text-sm font-medium text-[#b28b42]">
            سَكِينَة | رفيق المسلم اليومي
          </p>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-[#8b754b]">{subtitle}</p>
          <p className="mt-5 text-base leading-8 text-[#65766a]">
            {description}
          </p>
        </header>

        <section className="space-y-3">
          {features.map((feature, index) => (
            <div
              key={index}
              className="rounded-2xl border border-[#e4e9df] bg-white p-5 shadow-sm"
            >
              <span className="font-semibold">{feature}</span>
            </div>
          ))}
        </section>

        <footer className="mt-12 border-t border-[#e4e9df] pt-5 text-center text-xs text-[#8b968a]">
          التقنية بذكاء، والحياة ببساطة.
        </footer>
      </div>
    </main>
  );
}
