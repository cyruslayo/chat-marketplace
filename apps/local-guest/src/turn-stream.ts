export interface SseFrame {
  readonly event: string;
  readonly data: string;
}

/**
 * Incremental Server-Sent Events (SSE) frame parser safe across arbitrary chunk boundaries
 * and both LF and CRLF line endings.
 */
export function createSseFrameParser(onFrame: (frame: SseFrame) => void): {
  push(chunk: string): void;
  finish(): void;
} {
  let buffer = "";
  let currentEvent = "message";
  let dataLines: string[] = [];

  const dispatch = (): void => {
    if (dataLines.length === 0) {
      currentEvent = "message";
      return;
    }
    const event = currentEvent;
    const data = dataLines.join("\n");
    currentEvent = "message";
    dataLines = [];
    onFrame({ event, data });
  };

  const processLine = (rawLine: string): void => {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (line === "") {
      dispatch();
      return;
    }
    if (line.startsWith(":")) return;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") {
      currentEvent = value || "message";
    } else if (field === "data") {
      dataLines.push(value);
    }
  };

  return {
    push(chunk: string): void {
      buffer += chunk;
      for (;;) {
        const nl = buffer.indexOf("\n");
        if (nl === -1) break;
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        processLine(line);
      }
    },
    finish(): void {
      if (buffer.length > 0) {
        processLine(buffer);
        buffer = "";
      }
      dispatch();
    },
  };
}
