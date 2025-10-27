"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./SceneLoop.module.css";
import { AudioEngine } from "@/lib/audioEngine";

const LOOP_DURATION_MS = 5000;

const smoothClamp = (value: number, min: number, max: number) => {
  const x = Math.min(Math.max((value - min) / (max - min), 0), 1);
  return x * x * (3 - 2 * x);
};

const applyTimeline = (el: HTMLElement, progress: number) => {
  const focusToHand = smoothClamp(progress, 0, 0.34);
  const handIngress = smoothClamp(progress, 0.32, 0.64);
  const shoulderPresence = smoothClamp(progress, 0.58, 0.82);
  const returnToProbe = smoothClamp(progress, 0.86, 0.99);
  const handPresence = handIngress * (1 - smoothClamp(progress, 0.8, 0.98));

  const probeFocus = 1 - Math.max(focusToHand, returnToProbe * 0.8);
  const handFocus = Math.max(focusToHand * 0.85, returnToProbe * 0.25);

  const wipeAmount = Math.max(0, Math.min(1, (progress - 0.38) / 0.14));
  const wipeReturn = Math.max(0, Math.min(1, (progress - 0.88) / 0.09));

  el.style.setProperty("--timeline-progress", progress.toString());
  el.style.setProperty("--focus-probe", probeFocus.toString());
  el.style.setProperty("--focus-hand", handFocus.toString());
  el.style.setProperty("--hand-presence", handPresence.toString());
  el.style.setProperty("--shoulder-presence", shoulderPresence.toString());
  el.style.setProperty("--wipe-amount", wipeAmount.toString());
  el.style.setProperty("--wipe-return", wipeReturn.toString());
};

export function SceneLoop() {
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>();
  const startTimestampRef = useRef<number>();
  const [isRunning, setIsRunning] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const audioEngineRef = useRef<AudioEngine>();

  const updateFrame = useCallback(
    (timestamp: number) => {
      if (!startTimestampRef.current) {
        startTimestampRef.current = timestamp;
      }
      const elapsed = (timestamp - startTimestampRef.current) % LOOP_DURATION_MS;
      const progress = elapsed / LOOP_DURATION_MS;
      if (containerRef.current) {
        applyTimeline(containerRef.current, progress);
      }
      animationFrameRef.current = requestAnimationFrame(updateFrame);
    },
    []
  );

  useEffect(() => {
    const el = containerRef.current;
    if (el) {
      applyTimeline(el, 0);
    }
  }, []);

  useEffect(() => {
    if (!isRunning) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      startTimestampRef.current = undefined;
      return;
    }

    animationFrameRef.current = requestAnimationFrame(updateFrame);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isRunning, updateFrame]);

  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
    };
  }, []);

  const handleStart = async () => {
    if (isPreparing || isRunning) {
      return;
    }

    try {
      setIsPreparing(true);
      if (!audioEngineRef.current) {
        audioEngineRef.current = new AudioEngine(LOOP_DURATION_MS);
        await audioEngineRef.current.prepare();
      }
      await audioEngineRef.current.start();
      setIsRunning(true);
    } catch (error) {
      console.error("Failed to start immersive loop", error);
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div ref={containerRef} className={styles.scene} data-running={isRunning}>
        <div className={styles.backgroundGlow} />
        <div className={styles.probeLayer}>
          <div className={styles.probeShaft} />
          <div className={styles.probeTipCore} />
          <div className={styles.probeTipHighlight} />
          <div className={styles.glovePalm} />
          <div className={styles.gloveFinger} />
        </div>
        <div className={styles.transitionWipe} />
        <div className={styles.handLayer}>
          <div className={styles.shoulderSilhouette} />
          <div className={styles.handSilhouette} />
          <div className={styles.fingerContact} />
        </div>
        <div className={styles.caption}>Gentle check-in (5s)</div>
      </div>
      {!isRunning && (
        <button
          type="button"
          className={styles.startButton}
          onClick={handleStart}
          disabled={isPreparing}
        >
          {isPreparing ? "Preparing..." : "Begin"}
        </button>
      )}
    </div>
  );
}
