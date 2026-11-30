// Module: src/diff.js
// UUIDv7: 01a22ecb-38c0-700e-b0a4-8fa3bc101dd7
// SemVer: 4.0.2
// SHA256: 34284e024cd40654cb0843ff82b473fdf64d318a4e313ffd24af0d7d8036a23a

export class UnifiedDiffEngine {
  static compute(baselineText, targetText) {
    if (baselineText === targetText) {
      const lines = (targetText || "").split(/\r?\n/);
      return { lines: lines.map((t, i) => ({ type: "neutral", text: t, oldLineNumber: i + 1, newLineNumber: i + 1 })), additions: 0, deletions: 0 };
    }
    const a = (baselineText || "").split(/\r?\n/);
    const b = (targetText || "").split(/\r?\n/);
    const lines = [];

    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) {
        lines.push({ type: "neutral", text: a[i], oldLineNumber: i + 1, newLineNumber: j + 1 });
        i++; j++;
      } else {
        if (i < a.length) {
          lines.push({ type: "delete", text: a[i], oldLineNumber: i + 1 });
          i++;
        }
        if (j < b.length) {
          lines.push({ type: "add", text: b[j], newLineNumber: j + 1 });
          j++;
        }
      }
    }
    return { lines, additions: b.length, deletions: a.length };
  }

  static renderToHTML(diff) {
    if (!diff || diff.lines.length === 0) return '<div class="diff-empty">No differences.</div>';
    return `
      <table class="diff-table">
        <tbody>
          ${diff.lines.map((l) => `
            <tr class="diff-row diff-line-${l.type}">
              <td class="diff-num">${l.oldLineNumber || ""}</td>
              <td class="diff-num">${l.newLineNumber || ""}</td>
              <td class="diff-prefix">${l.type === "add" ? "+" : l.type === "delete" ? "-" : " "}</td>
              <td class="diff-content"><code>${(l.text || "").replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] || c))}</code></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }
}