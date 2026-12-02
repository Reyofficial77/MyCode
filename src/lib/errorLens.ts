import { StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import type { DiagnosticItem } from "../types";

export const setDiagnosticsEffect = StateEffect.define<DiagnosticItem[]>();

class ErrorLensWidget extends WidgetType {
  constructor(
    readonly message: string,
    readonly severity: "error" | "warning" | "info"
  ) {
    super();
  }

  eq(other: ErrorLensWidget): boolean {
    return other.message === this.message && other.severity === this.severity;
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className =
      this.severity === "error"
        ? "cm-error-lens-inline-error"
        : "cm-error-lens-inline-warning";
    span.textContent = `  ${this.severity === "error" ? "✕" : "⚠"} ${this.message}`;
    span.title = this.message;
    return span;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const errorLensField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setDiagnosticsEffect)) {
        const items = effect.value;
        const builder: { from: number; deco: Decoration }[] = [];
        const seenLines = new Set<number>();

        for (const item of items) {
          if (item.line < 1 || item.line > tr.state.doc.lines) continue;
          if (seenLines.has(item.line)) continue;
          seenLines.add(item.line);

          const lineInfo = tr.state.doc.line(item.line);
          const lineClass =
            item.severity === "error"
              ? "cm-error-lens-line-error"
              : "cm-error-lens-line-warning";

          builder.push({
            from: lineInfo.from,
            deco: Decoration.line({ class: lineClass }),
          });
          builder.push({
            from: lineInfo.to,
            deco: Decoration.widget({
              widget: new ErrorLensWidget(item.message, item.severity),
              side: 1,
            }),
          });
        }

        builder.sort((a, b) => a.from - b.from);
        return Decoration.set(
          builder.map((b) => b.deco.range(b.from)),
          true
        );
      }
    }
    return decos.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

export function errorLensExtension(): Extension {
  return errorLensField;
}

// Fast local syntax check for JS/TS/JSON so Error Lens reacts instantly (< 500ms)
export function runQuickClientDiagnostics(
  filePath: string,
  content: string
): DiagnosticItem[] {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const items: DiagnosticItem[] = [];

  if (ext === "json") {
    try {
      JSON.parse(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON";
      const lineMatch = msg.match(/line\s+(\d+)/i);
      const posMatch = msg.match(/position\s+(\d+)/i);
      let line = 1;
      if (lineMatch) {
        line = Number(lineMatch[1]);
      } else if (posMatch) {
        const pos = Number(posMatch[1]);
        line = content.slice(0, pos).split("\n").length;
      }
      items.push({
        filePath,
        line,
        column: 1,
        severity: "error",
        message: msg,
        source: "json",
      });
    }
  } else if (["js", "ts", "jsx", "tsx"].includes(ext)) {
    // Check unclosed braces/brackets/parens quickly
    const stack: { ch: string; line: number }[] = [];
    const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
    const closers = new Set([")", "]", "}"]);
    const lines = content.split("\n");
    let inSingle = false;
    let inDouble = false;
    let inTemplate = false;

    for (let i = 0; i < lines.length; i++) {
      const text = lines[i];
      inSingle = false;
      inDouble = false;
      for (let j = 0; j < text.length; j++) {
        const ch = text[j];
        const prev = j > 0 ? text[j - 1] : "";
        if (!inSingle && !inDouble && !inTemplate && ch === "/" && text[j + 1] === "/") {
          break;
        }
        if (ch === "'" && !inDouble && !inTemplate && prev !== "\\") {
          inSingle = !inSingle;
          continue;
        }
        if (ch === '"' && !inSingle && !inTemplate && prev !== "\\") {
          inDouble = !inDouble;
          continue;
        }
        if (ch === "`" && !inSingle && !inDouble && prev !== "\\") {
          inTemplate = !inTemplate;
          continue;
        }
        if (inSingle || inDouble || inTemplate) continue;

        if (pairs[ch]) {
          stack.push({ ch, line: i + 1 });
        } else if (closers.has(ch)) {
          const top = stack.pop();
          if (!top || pairs[top.ch] !== ch) {
            items.push({
              filePath,
              line: i + 1,
              column: j + 1,
              severity: "error",
              message: `Unexpected closing '${ch}'`,
              source: "syntax",
            });
            break;
          }
        }
      }
    }
    if (stack.length > 0 && items.length === 0) {
      const unclosed = stack[stack.length - 1];
      items.push({
        filePath,
        line: unclosed.line,
        column: 1,
        severity: "error",
        message: `Unclosed '${unclosed.ch}'`,
        source: "syntax",
      });
    }
  }

  return items;
}
