"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ArrowRight, Sparkles, ScanLine } from "lucide-react";
import ResidenceGallery from "./ResidenceGallery";
import "./residence-detail-theme.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ResidenceDetails } from "@/content/residence-details";

export default function ResidenceStory({ details, name, assetRoot, reference, credit }: {
  details: ResidenceDetails; name: string; assetRoot: string; reference: string; credit: string;
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!root.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      const el = root.current!;
      el.querySelectorAll<HTMLElement>("[data-reveal]").forEach((item) => {
        gsap.fromTo(item, { y: 34, opacity: 0 }, {
          y: 0, opacity: 1, duration: .8, ease: "power2.out",
          scrollTrigger: { trigger: item, start: "top 93%", once: true },
        });
      });
    }, root);
    return () => motion.revert();
  }, []);

  function choose(index: number, focus = false) {
    setActive(index);
    if (focus) root.current?.querySelector<HTMLButtonElement>(`#story-tab-${index}`)?.focus();
  }

  return (
    <section className="fx-story fx-container residence-detail" ref={root} aria-labelledby="story-heading">
      <div className="fx-section-top" data-reveal>
        <span><ScanLine size={15} /> THE RESIDENCE, IN DETAIL</span>
        <span>{name}</span>
      </div>
      <div className="fx-story-heading" data-reveal>
        <div>
          <p className="fx-kicker"><Sparkles size={16} /> DISCOVER WHAT DEFINES THIS PLACE</p>
          <h2 id="story-heading">{details.title}</h2>
        </div>
        <p lang="th">{details.summary}</p>
      </div>
      <dl className="fx-facts">
        {details.facts.map((fact, i) => (
          <div className="fx-fact" key={fact.label} data-reveal>
            <span className="fx-fact-index" aria-hidden="true">0{i + 1} <span>+</span></span>
            <dd>{fact.value}</dd>
            <dt lang="th">{fact.label}</dt>
          </div>
        ))}
      </dl>
      <div className="fx-story-stage" data-reveal>
        <ResidenceGallery assetRoot={assetRoot} name={name} credit={credit} />
      <div className="fx-chapter-tabs" role="tablist" aria-label="Explore project details" data-reveal>
        {details.chapters.map((item, i) => (
          <button key={item.label} type="button" role="tab" id={`story-tab-${i}`}
            aria-selected={i === active} aria-controls={`story-panel-${i}`} tabIndex={i === active ? 0 : -1}
            onClick={() => choose(i)}
            onKeyDown={(event) => {
              let next = active;
              if (event.key === "ArrowRight") next = (active + 1) % details.chapters.length;
              else if (event.key === "ArrowLeft") next = (active + details.chapters.length - 1) % details.chapters.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = details.chapters.length - 1;
              else return;
              event.preventDefault(); choose(next, true);
            }}>
            <span>0{i + 1}</span>{item.label}<ArrowUpRight size={17} />
          </button>
        ))}
      </div>
        {details.chapters.map((item, i) => (
          <div className="fx-chapter-copy" role="tabpanel" id={`story-panel-${i}`} aria-labelledby={`story-tab-${i}`} hidden={i !== active} key={item.label} tabIndex={0}>
            <span className="fx-chapter-symbol" aria-hidden="true"><ScanLine size={36} /></span>
            <p className="fx-kicker">{item.label.toUpperCase()}</p>
            <h3>{item.title}</h3>
            <p className="fx-chapter-body" lang="th">{item.body}</p>
            <ul>{item.features.map(feature => <li key={feature}><span />{feature}</li>)}</ul>
            <button className="fx-chapter-next" onClick={() => choose((active + 1) % details.chapters.length)}>
              Explore {details.chapters[(active + 1) % details.chapters.length].label}<ArrowRight size={19} />
            </button>
          </div>
        ))}
      </div>
      <div className="fx-story-source">
        <p lang="th">ข้อมูลสรุปจากผู้พัฒนาหรือสถาปนิกโครงการ · ตรวจสอบ 28 ก.ย. 2026</p>
        <a href={reference} target="_blank" rel="noreferrer">Official project details <ArrowUpRight size={15} /></a>
      </div>
    </section>
  );
}
