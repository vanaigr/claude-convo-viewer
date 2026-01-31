"use server";

import { readdir, readFile, stat } from "fs/promises";
import { join } from "path";
import { homedir } from "os";

export interface ConversationEntry {
  sessionId: string;
  fullPath: string;
  fileMtime: number;
  firstPrompt?: string;
  summary?: string;
  messageCount?: number;
  created?: string;
  modified?: string;
  gitBranch?: string;
  projectPath?: string;
  isSidechain?: boolean;
}

export interface ConversationWithProject extends ConversationEntry {
  projectDir: string;
}

export async function getAllConversations(): Promise<ConversationWithProject[]> {
  const projectsDir = join(homedir(), ".claude", "projects");
  const sessionMap = new Map<string, Omit<ConversationEntry, "sessionId">>();
  const allConversations: ConversationWithProject[] = [];

  try {
    const dirs = await readdir(projectsDir, { withFileTypes: true });

    // First pass: Build map from session-index files
    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;

      const sessionIndexPath = join(projectsDir, dir.name, "sessions-index.json");
      try {
        const content = await readFile(sessionIndexPath, "utf-8");
        const data = JSON.parse(content);

        if (data.entries && Array.isArray(data.entries)) {
          for (const entry of data.entries) {
            sessionMap.set(entry.sessionId, {
              fullPath: entry.fullPath,
              fileMtime: entry.fileMtime,
              firstPrompt: entry.firstPrompt,
              summary: entry.summary,
              messageCount: entry.messageCount,
              created: entry.created,
              modified: entry.modified,
              gitBranch: entry.gitBranch,
              projectPath: entry.projectPath,
              isSidechain: entry.isSidechain,
            });
          }
        }
      } catch {
        // No session-index in this directory
      }
    }

    // Second pass: Read all .jsonl files
    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;

      const dirPath = join(projectsDir, dir.name);
      const files = await readdir(dirPath);

      for (const file of files) {
        if (!file.endsWith(".jsonl")) continue;

        const sessionId = file.replace(".jsonl", "");
        const fullPath = join(dirPath, file);
        const fileStats = await stat(fullPath);

        const indexEntry = sessionMap.get(sessionId);
        console.log(sessionId)

        allConversations.push({
          sessionId,
          fullPath: indexEntry?.fullPath || fullPath,
          fileMtime: indexEntry?.fileMtime || fileStats.mtimeMs,
          firstPrompt: indexEntry?.firstPrompt,
          summary: indexEntry?.summary,
          messageCount: indexEntry?.messageCount,
          created: indexEntry?.created,
          modified: indexEntry?.modified || fileStats.mtime.toISOString(),
          gitBranch: indexEntry?.gitBranch,
          projectPath: indexEntry?.projectPath,
          isSidechain: indexEntry?.isSidechain,
          projectDir: dir.name,
        });
      }
    }
  } catch (error) {
    console.error("Error reading projects:", error);
  }

  // Sort by modified time descending
  allConversations.sort(
    (a, b) => {
      const aTime = a.modified ? new Date(a.modified).getTime() : a.fileMtime;
      const bTime = b.modified ? new Date(b.modified).getTime() : b.fileMtime;
      return bTime - aTime;
    }
  );

  return allConversations;
}

export async function getConversationContent(
  fullPath: string
): Promise<object[]> {
  try {
    const content = await readFile(fullPath, "utf-8");
    const lines = content.trim().split("\n");
    return lines.map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

export async function searchProjectFiles(query: string): Promise<string[]> {
  if (!query || query.trim().length === 0) {
    return [];
  }

  const projectsDir = join(homedir(), ".claude", "projects");

  try {
    const { exec } = await import("child_process");
    const { promisify } = await import("util");
    const execAsync = promisify(exec);

    const { stdout } = await execAsync(
      `rg --files-with-matches --glob '*.jsonl' --fixed-strings ${JSON.stringify(query)} ${JSON.stringify(projectsDir)}`
    );

    return stdout.trim().split("\n").filter(Boolean);
  } catch (error) {
    // rg returns exit code 1 when no matches found
    return [];
  }
}
