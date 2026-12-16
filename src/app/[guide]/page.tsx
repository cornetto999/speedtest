import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { GuideLinks } from "@/components/seo/guide-links";
import { StructuredData } from "@/components/seo/structured-data";
import { GuideSpeedTest } from "@/components/speed-test/guide-speed-test";
import { PingTest } from "@/components/speed-test/ping-test";
import { guides } from "@/lib/test-guides";
import { pageMetadata } from "@/lib/seo";
import styles from "@/components/seo/guides.module.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return guides.map(({ slug }) => ({ guide: slug }));
}

type Props = { params: Promise<{ guide: string }> };
async function getGuide({ params }: Props) {
  const { guide } = await params;
  return guides.find((item) => item.slug === guide) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const guide = await getGuide(props);
  return pageMetadata(`/${guide.slug}`);
}

export default async function TestGuide(props: Props) {
  const guide = await getGuide(props);
  return (
    <>
      <StructuredData path={`/${guide.slug}`} breadcrumb={guide.name} />
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link href="/" prefetch={false}>
          SignalPulse
        </Link>
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page">{guide.name}</span>
      </nav>
      <header className={styles.heading}>
        <h1>{guide.name}</h1>
        <p>{guide.intro}</p>
      </header>
      <div className={styles.layout}>
        {guide.slug === "ping-test" ? <PingTest /> : <GuideSpeedTest />}
        <div className={styles.advice}>
          <section className={`panel ${styles.steps}`}>
            <h2>{guide.task}</h2>
            <ol>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section>
            <h2>{guide.question}</h2>
            <p>{guide.answer}</p>
            <h2>{guide.followUp}</h2>
            <p>{guide.detail}</p>
            <Link href={guide.link} prefetch={false}>
              {guide.linkLabel}
              <ArrowRight size={15} aria-hidden />
            </Link>
          </section>
        </div>
      </div>
      <GuideLinks current={guide.slug} />
    </>
  );
}
