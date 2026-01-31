"use server";

import { readdir, readFile } from "fs/promises";
import { join } from "path";
import { homedir } from "os";

export interface ConversationEntry {
  sessionId: string;
  fullPath: string;
  fileMtime: number;
  firstPrompt: string;
  summary: string;
  messageCount: number;
  created: string;
  modified: string;
  gitBranch: string;
  projectPath: string;
  isSidechain: boolean;
}

export interface ConversationWithProject extends ConversationEntry {
  projectDir: string;
}

export async function getAllConversations(): Promise<ConversationWithProject[]> {
  const projectsDir = join(homedir(), ".claude", "projects");
  const allConversations: ConversationWithProject[] = [];
    console.log(projectsDir)

  try {
    const dirs = await readdir(projectsDir, { withFileTypes: true });
        console.log(dirs)

    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;

      const sessionIndexPath = join(projectsDir, dir.name, "sessions-index.json");
      try {
        const content = await readFile(sessionIndexPath, "utf-8");
        const data = JSON.parse(content);

        if (data.entries && Array.isArray(data.entries)) {
          for (const entry of data.entries) {
            allConversations.push({
              ...entry,
              projectDir: dir.name,
            });
          }
        }
      } catch(error) {
        console.error(error)
      }
    }
  } catch {
    // Projects directory doesn't exist
  }

  // Sort by modified time descending
  allConversations.sort(
    (a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime()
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
