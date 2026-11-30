export type DiffLine = { kind: "same" | "add" | "del"; text: string; oldNo?: number; newNo?: number };

/**
 * Line-by-line diff from `before` to `after` (longest common subsequence). The unchanged start
 * and end are trimmed first, so a small edit to a long sketch stays cheap.
 */
export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before ? before.split("\n") : [];
  const b = after ? after.split("\n") : [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const out: DiffLine[] = [];
  for (let k = 0; k < start; k++) out.push({ kind: "same", text: a[k], oldNo: k + 1, newNo: k + 1 });

  const n = endA - start;
  const m = endB - start;
  const del = (i: number) => out.push({ kind: "del", text: a[start + i], oldNo: start + i + 1 });
  const add = (j: number) => out.push({ kind: "add", text: b[start + j], newNo: start + j + 1 });

  if (n * m > 4_000_000) {
    // Too big to compare line by line: show it as replaced.
    for (let i = 0; i < n; i++) del(i);
    for (let j = 0; j < m; j++) add(j);
  } else {
    // lcs[i][j]: longest common run of a[start+i..endA) and b[start+j..endB).
    const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i][j] = a[start + i] === b[start + j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[start + i] === b[start + j]) {
        out.push({ kind: "same", text: a[start + i], oldNo: start + i + 1, newNo: start + j + 1 });
        i++;
        j++;
      } else if (i < n && (j >= m || lcs[i + 1][j] >= lcs[i][j + 1])) {
        del(i++);
      } else {
        add(j++);
      }
    }
  }

  for (let k = 0; k < a.length - endA; k++) {
    out.push({ kind: "same", text: a[endA + k], oldNo: endA + k + 1, newNo: endB + k + 1 });
  }
  return out;
}
