import styles from "./BackendDown.module.css";

export function BackendDown() {
  return (
    <main className={styles.page}>
      <h1>The backend cannot be reached</h1>
      <p>
        This app needs the backend to be running. Start it, then reload this page. The file{" "}
        <code>docs/LOCAL_DEV.md</code> shows how to run both parts together.
      </p>
    </main>
  );
}
