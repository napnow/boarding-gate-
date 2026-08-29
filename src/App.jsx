import { useState } from "react";
import AccessPass from "./AccessPass";

export default function App() {
  const [entered, setEntered] = useState(false);
  const [runId, setRunId] = useState(0);

  if (!entered) {
    return (
      <AccessPass
        key={runId}
        onGranted={() => setEntered(true)}
        onSkip={() => setEntered(true)}
      />
    );
  }

  return (
    <div className="gate-done">
      <h1>Welcome aboard</h1>
      <p>Your boarding pass has been accepted.</p>
      <button
        onClick={() => {
          setEntered(false);
          setRunId((n) => n + 1);
        }}
      >
        Replay
      </button>
    </div>
  );
}
