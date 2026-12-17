import type { IEmailAssignment } from "@/core/controllers/accountEmail";

/**
 * Reads a "login,email" list, one account per line. The last comma or semicolon splits the line, so logins may
 * have commas; blank lines and lines starting with "#" are skipped. Throws on a line without a separator.
 */
export function parseEmailList(content: string): IEmailAssignment[] {
  return content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(({ line }) => line && !line.startsWith("#"))
    .map(({ line, number }) => {
      const at = Math.max(line.lastIndexOf(","), line.lastIndexOf(";"));
      const login = line.slice(0, Math.max(at, 0)).trim();
      const email = line.slice(at + 1).trim();
      if (!login || !email) throw new Error(`Linha ${number}: use o formato login,e-mail.`);
      return { login, email };
    });
}
