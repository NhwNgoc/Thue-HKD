/**
 * Short-lived in-memory store for generated export files, served over HTTP
 * so they can be downloaded directly (browser) or shared as a link (Zalo Bot).
 */
interface StoredFile {
  buffer: Buffer;
  fileName: string;
  contentType: string;
  createdAt: number;
}

const TTL_MS = 24 * 60 * 60 * 1000; // 24h
const files = new Map<string, StoredFile>();

export class FileStore {
  public static save(fileName: string, buffer: Buffer, contentType: string): string {
    FileStore.cleanup();
    const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    files.set(token, { buffer, fileName, contentType, createdAt: Date.now() });
    return token;
  }

  public static get(token: string): StoredFile | undefined {
    return files.get(token);
  }

  private static cleanup() {
    const now = Date.now();
    for (const [token, file] of files) {
      if (now - file.createdAt > TTL_MS) files.delete(token);
    }
  }
}
