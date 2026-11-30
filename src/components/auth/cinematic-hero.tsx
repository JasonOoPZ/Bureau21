"use client";

import Image from "next/image";
import { useMotionPreference } from "./use-motion-preference";
import { useRef, type PointerEvent, type ReactNode } from "react";
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { motionTokens, springs } from "@/lib/motion-tokens";
import styles from "./cinematic-hero.module.css";

function Ship({ distant = false }: { distant?: boolean }) {
  return (
    <svg
      viewBox="0 0 170 50"
      fill="none"
      className={distant ? styles.distantShip : styles.ship}
      aria-hidden="true"
    >
      <path d="M0 24L104 20V30Z" fill="#9bf4ff" opacity=".12" />
      <path d="M32 24L108 22V28Z" fill="#74e8ff" opacity=".5" />
      <path
        d="M100 18L124 5L132 18L165 25L132 32L124 45L100 32L114 25Z"
        fill="#233f4b"
        stroke="#97c9d6"
        strokeWidth="1.5"
      />
      <path d="M118 22L141 25L118 28Z" fill="#a7f1ff" />
      <path d="M104 19L104 31" stroke="#b5ffff" strokeWidth="3" />
    </svg>
  );
}

export function CinematicHero({
  children,
  paused,
  onPause,
  className,
}: {
  children: ReactNode;
  paused: boolean;
  onPause: () => void;
  className: string;
}) {
  const reduced = useMotionPreference();
  const section = useRef<HTMLElement>(null);
  const visible = useInView(section);
  const elapsed = useMotionValue(0);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, springs.gentle);
  const y = useSpring(pointerY, springs.gentle);
  const flightX = useTransform(
    elapsed,
    (t) => `${-30 + ((t / (motionTokens.duration.flyby * 1000)) % 1) * 160}%`,
  );
  const flightY = useTransform(
    elapsed,
    (t) => `${65 - ((t / (motionTokens.duration.flyby * 1000)) % 1) * 40}%`,
  );
  const farX = useTransform(
    elapsed,
    (t) =>
      `${-40 + ((t / (motionTokens.duration.flyby * 1600) + 0.65) % 1) * 170}%`,
  );

  useAnimationFrame((_, delta) => {
    if (
      visible &&
      !paused &&
      !reduced &&
      document.visibilityState === "visible"
    ) {
      elapsed.set(elapsed.get() + Math.min(delta, 64));
    }
  });

  function trackPointer(event: PointerEvent<HTMLElement>) {
    if (reduced || paused || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(
      ((event.clientX - bounds.left) / bounds.width - 0.5) *
        motionTokens.distance.parallax,
    );
    pointerY.set(
      ((event.clientY - bounds.top) / bounds.height - 0.5) *
        motionTokens.distance.parallax,
    );
  }

  return (
    <section
      ref={section}
      className={`${className} ${styles.hero}`}
      aria-labelledby="hero-title"
      onPointerMove={trackPointer}
      onPointerLeave={() => {
        pointerX.set(0);
        pointerY.set(0);
      }}
    >
      <motion.div
        className={styles.backdrop}
        style={{ x: reduced || paused ? 0 : x, y: reduced || paused ? 0 : y }}
        aria-hidden="true"
      >
        <Image
          src="/landing/station-arrival.webp"
          alt=""
          fill
          preload
          sizes="100vw"
          className={styles.art}
        />
      </motion.div>
      <div className={styles.shade} aria-hidden="true" />
      <div className={styles.traffic} aria-hidden="true">
        <motion.div
          className={styles.flight}
          style={{ x: flightX, y: flightY }}
        >
          <Ship />
        </motion.div>
        <motion.div className={styles.farFlight} style={{ x: farX }}>
          <Ship distant />
        </motion.div>
      </div>
      {children}
      <div className={styles.destination} aria-hidden="true">
        <span className={styles.target}>＋</span>
        <div>
          <span>DESTINATION / 021</span>
          <strong>BUREAU STATION</strong>
          <small>Beyond the jurisdiction of ordinary.</small>
        </div>
      </div>
      <div className={styles.arrivalBar}>
        <div>
          <span className={styles.liveDot} /> APPROACH VECTOR 021 <i>/</i>{" "}
          <span className={styles.arrivalNote}>YOUR NEXT CHAPTER IS AHEAD</span>
        </div>
        <button
          type="button"
          aria-pressed={paused || !!reduced}
          disabled={!!reduced}
          onClick={onPause}
        >
          {reduced
            ? "Motion reduced"
            : paused
              ? "▶ Resume motion"
              : "Ⅱ Pause motion"}
        </button>
      </div>
    </section>
  );
}
