// Module: src/diff.js
// UUIDv7: 01a22e94-4a40-7016-9062-d1d93fc73462
// SemVer: 4.0.0
// Timestamp: 2026-11-30T22:30:00Z
// Payload-SHA256: 41f709eb869fd7e5a61ea9e0aabee0384f4f2152f8dd3708375c11488c7b63f4

export class UnifiedDiffEngine {
  static MAX_SAFE_LINES = 3500;
  static MAX_INTRALINE_CHARS = 500;

  static compute(baselineText, targetText, enableIntraline = true) {
    if (baselineText === targetText) {
      const lines = this.split(targetText);
      return {
        lines: lines.map((text, i) => ({ type: "neutral", text, oldLineNumber: i + 1, newLineNumber: i + 1 })),
        additions: 0,
        deletions: 0,
        isIdentical: true,
        truncated: false,
      };
    }

    const a = this.split(baselineText);
    const b = this.split(targetText);

    if (a.length > this.MAX_SAFE_LINES || b.length > this.MAX_SAFE_LINES) {
      return {
        lines: [{ type: "neutral", text: `[Notice: Diff truncated. Input exceeds ${this.MAX_SAFE_LINES} lines.]` }],
        additions: b.length,
        deletions: a.length,
        isIdentical: false,
        truncated: true,
      };
    }

    const diff = this.executeBoundedLineLCS(a, b);

    if (enableIntraline && !diff.truncated) {
      this.attachIntralineTokens(diff.lines);
    }

    return diff;
  }

  static executeBoundedLineLCS(a, b) {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        if (a[i] === b[j]) {
          dp[i + 1][j + 1] = dp[i][j] + 1;
        } else {
          dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    const diffLines = [];
    let i = n;
    let j = m;
    let additions = 0;
    let deletions = 0;

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
        diffLines.unshift({ type: "neutral", text: a[i - 1], oldLineNumber: i, newLineNumber: j });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
        diffLines.unshift({ type: "add", text: b[j - 1], newLineNumber: j });
        additions++;
        j--;
      } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
        diffLines.unshift({ type: "delete", text: a[i - 1], oldLineNumber: i });
        deletions++;
        i--;
      }
    }

    return { lines: diffLines, additions, deletions, isIdentical: additions === 0 && deletions === 0, truncated: false };
  }

  static attachIntralineTokens(lines) {
    for (let idx = 0; idx < lines.length - 1; idx++) {
      const current = lines[idx];
      const next = lines[idx + 1];

      if (current.type === "delete" && next.type === "add") {
        if (current.text.length <= this.MAX_INTRALINE_CHARS && next.text.length <= this.MAX_INTRALINE_CHARS) {
          const { oldTokens, newTokens } = this.computeSubWordTokens(current.text, next.text);
          current.intralineTokens = oldTokens;
          next.intralineTokens = newTokens;
        }
      }
    }
  }

  static computeSubWordTokens(textA, textB) {
    const tokenRegex = /[^\s]+|\s+/g;
    const tokensA = textA.match(tokenRegex) || [];
    const tokensB = textB.match(tokenRegex) || [];

    const n = tokensA.length;
    const m = tokensB.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        if (tokensA[i] === tokensB[j]) dp[i + 1][j + 1] = dp[i][j] + 1;
        else dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    const oldTokens = [];
    const newTokens = [];
    let i = n;
    let j = m;

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && tokensA[i - 1] === tokensB[j - 1]) {
        oldTokens.unshift({ type: "neutral", text: tokensA[i - 1] });
        newTokens.unshift({ type: "neutral", text: tokensB[j - 1] });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
        newTokens.unshift({ type: "add", text: tokensB[j - 1] });
        j--;
      } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
        oldTokens.unshift({ type: "delete", text: tokensA[i - 1] });
        i--;
      }
    }

    return { oldTokens, newTokens };
  }

  static renderToHTML(diff) {
    if (diff.lines.length === 0) return '<div class="diff-empty-state" role="status">No content.</div>';

    const rows = diff.lines.map((l) => {
      const typeClass = `diff-line-${l.type}`;
      const prefix = l.type === "add" ? "+" : l.type === "delete" ? "-" : " ";
      const srLabel = l.type === "add" ? "Added: " : l.type === "delete" ? "Removed: " : "";

      let contentHTML = "";
      if (l.intralineTokens && l.intralineTokens.length > 0) {
        contentHTML = l.intralineTokens.map((t) => {
          if (t.type === "add") return `<ins class="diff-token-ins">${this.escape(t.text)}</ins>`;
          if (t.type === "delete") return `<del class="diff-token-del">${this.escape(t.text)}</del>`;
          return this.escape(t.text);
        }).join("");
      } else {
        contentHTML = this.escape(l.text);
      }

      return `
        <tr class="diff-row ${typeClass}">
          <td class="diff-num" aria-hidden="true">${l.oldLineNumber ?? ""}</td>
          <td class="diff-num" aria-hidden="true">${l.newLineNumber ?? ""}</td>
          <td class="diff-prefix" aria-hidden="true">${prefix}</td>
          <td class="diff-content"><span class="sr-only">${srLabel}</span><code>${contentHTML}</code></td>
        </tr>
      `;
    }).join("");

    return `
      <div class="diff-container" role="region" aria-label="Version Diff">
        ${diff.truncated ? '<div class="diff-truncated-warning" role="alert">Diff truncated due to size.</div>' : ""}
        <div class="diff-summary-bar">
          <span class="diff-stat-add">+${diff.additions}</span>
          <span class="diff-stat-del">-${diff.deletions}</span>
        </div>
        <table class="diff-table"><tbody>${rows}</tbody></table>
      </div>
    `;
  }

  static split(t) { return t === "" ? [] : t.split(/\r\n|\r|\n/); }
  static escape(s) { return s.replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c] || c)); }
}