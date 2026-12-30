"use client";
import { useEffect } from "react";

/** Fades sections in as they scroll into view. Without JavaScript everything stays visible. */
export default function Reveal() {
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.remove("hidden"); seen.unobserve(e.target); }
    }), { rootMargin: "0px 0px -60px" });
    document.querySelectorAll(".reveal").forEach((el) => {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("hidden"); seen.observe(el); }
    });
    return () => seen.disconnect();
  }, []);
  return null;
}
