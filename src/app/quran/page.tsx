import SectionPage from "@/components/section-page";

export default function QuranPage() {
  return (
    <SectionPage
      title="القرآن الكريم"
      subtitle="اقرأ، تدبّر، واحفظ"
      description="مساحة القرآن في سكينة: المصحف، التفسير، التلاوات، وخطة الحفظ والمراجعة."
      features={[
        "المصحف الشريف — قيد التجهيز",
        "التفسير — قيد التجهيز",
        "التلاوات الصوتية — قيد التجهيز",
        "الحفظ والمراجعة — قيد التجهيز",
        "العلامات المرجعية — قيد التجهيز",
        "خطة ختم القرآن — قيد التجهيز",
      ]}
    />
  );
}
