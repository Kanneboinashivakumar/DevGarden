"use client";
import { useEffect, useRef, useState } from "react";
import { nightFromTime } from "@/lib/daylight";

export type SkyMode = "auto" | "day" | "night";
const ORDER: SkyMode[] = ["auto", "day", "night"];

/** Day/night that follows the viewer's local time by default ("auto"), with smooth transitions. */
export function useDayNight() {
  const [mode, setMode] = useState<SkyMode>("auto");
  const [night, setNight] = useState(0);
  const target = useRef(0);
  const current = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem("devgarden-sky") as SkyMode | null;
    if (saved && ORDER.includes(saved)) setMode(saved);
  }, []);

  useEffect(() => {
    let raf = 0;
    const step = () => {
      const n = current.current;
      const next = Math.abs(target.current - n) < 0.01 ? target.current : n + (target.current - n) * 0.08;
      current.current = next;
      setNight(next);
      raf = next === target.current ? 0 : requestAnimationFrame(step);
    };
    const update = () => {
      target.current = mode === "auto" ? nightFromTime(new Date()) : mode === "night" ? 1 : 0;
      if (!raf) raf = requestAnimationFrame(step); // animate only while changing; idle otherwise
    };
    update();
    const clock = setInterval(update, 60_000);
    return () => { clearInterval(clock); cancelAnimationFrame(raf); };
  }, [mode]);

  const cycle = () =>
    setMode((m) => {
      const next = ORDER[(ORDER.indexOf(m) + 1) % ORDER.length];
      localStorage.setItem("devgarden-sky", next);
      return next;
    });
  const icon = mode === "auto" ? "🕒" : mode === "night" ? "🌙" : "☀️";
  const label = mode === "auto" ? `Auto (${night > 0.5 ? "night" : "day"} by your clock)` : mode === "night" ? "Night" : "Day";
  return { night, mode, cycle, icon, label };
}
