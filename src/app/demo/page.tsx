"use client";

import { useMemo } from "react";
import GardenApp from "@/components/GardenApp";
import { demoActivity } from "@/lib/demo";
import { computeProgression } from "@/lib/progression";

export default function DemoPage() {
  const data = useMemo(() => {
    const activity = demoActivity(3);
    return { activity, progression: computeProgression(activity), isDemo: true };
  }, []);
  return <GardenApp data={data} />;
}
