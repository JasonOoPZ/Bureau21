"use client";

import Image from "next/image";
import { useMotionPreference } from "./use-motion-preference";
import { useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import { starterCharacters } from "@/lib/starter-characters";
import { motionTokens } from "@/lib/motion-tokens";
import styles from "./operator-showcase.module.css";

export function OperatorShowcase({
  onBoard,
  paused,
}: {
  onBoard: () => void;
  paused: boolean;
}) {
  const [selected, setSelected] = useState(2);
  const reduced = useMotionPreference();
  const operator = starterCharacters[selected];
  const still = reduced || paused;

  return (
    <section
      id="operators"
      className={styles.showcase}
      aria-labelledby="operators-title"
      style={{ "--operator-color": operator.glow } as CSSProperties}
    >
      <div className={styles.heading}>
        <p>PERSONNEL ARCHIVE / 07 ORIGINALS</p>
        <h2 id="operators-title">
          Not human.
          <br />
          <span>Entirely you.</span>
        </h2>
        <p>
          Seven origins. Seven ways to make an entrance.
          <br />
          Meet the operators of Bureau 21.
        </p>
      </div>
      <div className={styles.console}>
        <div className={styles.stage}>
          <div className={styles.stageTop}>
            <span>
              OPERATOR VISUAL / {String(selected + 1).padStart(2, "0")}
            </span>
            <span>◇ ARCHIVE VERIFIED</span>
          </div>
          <div className={styles.reticle} aria-hidden="true" />
          <div className={styles.model}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={operator.slug}
                className={styles.portrait}
                initial={{ opacity: 1 }}
                animate={{ opacity: still ? 1 : [0, 1] }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionTokens.duration.fast }}
              >
                <Image
                  src={operator.image}
                  alt={`${operator.name}, ${operator.title}`}
                  fill
                  sizes="(max-width: 760px) 85vw, 500px"
                  className={styles.character}
                />
                <motion.div
                  className={styles.scan}
                  aria-hidden="true"
                  initial={{ opacity: 0, scaleY: 0 }}
                  animate={
                    still
                      ? { opacity: 0 }
                      : { opacity: [0, 0.65, 0], scaleY: [0, 1, 1] }
                  }
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: motionTokens.duration.scan,
                    ease: motionTokens.easing.smooth,
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
          <div className={styles.stageBottom}>
            <span>IDENTITY PREVIEW</span>
            <span>CHOOSE YOUR PILOT AFTER SIGNUP ↗</span>
          </div>
        </div>
        <div className={styles.dossier}>
          <div className={styles.dossierTop}>
            <span>SELECT AN ORIGIN</span>
            <span>{String(selected + 1).padStart(2, "0")} / 07</span>
          </div>
          <div
            className={styles.roster}
            role="group"
            aria-label="Preview an operator"
          >
            {starterCharacters.map((character, index) => (
              <button
                key={character.slug}
                type="button"
                aria-label={`Preview ${character.name}, ${character.title}`}
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
                style={{ "--swatch": character.glow } as CSSProperties}
              >
                <span aria-hidden="true" />
                <small aria-hidden="true">
                  {character.name.replace("Unit ", "")}
                </small>
              </button>
            ))}
          </div>
          <div
            className={styles.identity}
            aria-live="polite"
            aria-atomic="true"
          >
            <p className={styles.unit}>{operator.name}</p>
            <h3>{operator.title}</h3>
            <p>{operator.summary}</p>
          </div>
          <div className={styles.perk}>
            <span>INNATE ADVANTAGE</span>
            <h4>{operator.perk.name}</h4>
            <div>
              <strong>{operator.perk.value}</strong>
              <span>{operator.perk.stat}</span>
            </div>
          </div>
          <div className={styles.controls}>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  (selected + starterCharacters.length - 1) %
                    starterCharacters.length,
                )
              }
              aria-label="Previous operator"
            >
              ←
            </button>
            <span>FIND YOUR FREQUENCY</span>
            <button
              type="button"
              onClick={() =>
                setSelected((selected + 1) % starterCharacters.length)
              }
              aria-label="Next operator"
            >
              →
            </button>
          </div>
          <button className={styles.board} type="button" onClick={onBoard}>
            Begin your story <span aria-hidden="true">↗</span>
          </button>
          <p className={styles.note}>
            Just exploring? Your final character choice happens after signup.
          </p>
        </div>
      </div>
    </section>
  );
}
