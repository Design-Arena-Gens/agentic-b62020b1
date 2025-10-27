"use client";

import styles from "./page.module.css";
import { SceneLoop } from "@/components/SceneLoop";

export default function HomePage() {
  return (
    <main className={styles.main}>
      <SceneLoop />
    </main>
  );
}
