import { readFileSync, writeFileSync, existsSync } from "fs";
import lockfile from "proper-lockfile";

export interface ProgressData {
  lastProcessedId: string;
  totalProcessed: number;
  totalErrors: number;
  errorIds: string[];
  startedAt: string;
  lastUpdatedAt: string;
  locked: boolean;
}

const DEFAULT_PROGRESS: ProgressData = {
  lastProcessedId: "",
  totalProcessed: 0,
  totalErrors: 0,
  errorIds: [],
  startedAt: new Date().toISOString(),
  lastUpdatedAt: new Date().toISOString(),
  locked: false,
};

export class ProgressTracker {
  private filePath: string;
  private lockFilePath: string;
  private data: ProgressData;
  private isLocked = false;

  constructor(filePath: string = "./progress.json") {
    this.filePath = filePath;
    this.lockFilePath = `${filePath}.lock`;
    this.data = this.loadProgress();
  }

  async acquireLock(): Promise<void> {
    if (this.isLocked) {
      return;
    }

    // Ensure progress file exists before trying to lock it
    if (!existsSync(this.filePath)) {
      this.saveProgress();
    }

    try {
      await lockfile.lock(this.filePath, {
        lockfilePath: this.lockFilePath,
        retries: {
          retries: 5,
          minTimeout: 100,
          maxTimeout: 1000,
        },
      });

      this.isLocked = true;

      // Check if another process had the file locked
      const currentData = this.loadProgress();
      if (currentData.locked) {
        console.warn("Warning: Progress file was locked by another process. Proceeding anyway.");
      }

      // Mark as locked in the file
      this.data.locked = true;
      this.saveProgress();
    } catch (error) {
      throw new Error(`Failed to acquire lock on progress file: ${error}`);
    }
  }

  async releaseLock(): Promise<void> {
    if (!this.isLocked) {
      return;
    }

    try {
      // Mark as unlocked in the file
      this.data.locked = false;
      this.saveProgress();

      await lockfile.unlock(this.filePath, {
        lockfilePath: this.lockFilePath,
      });

      this.isLocked = false;
    } catch (error) {
      console.error(`Failed to release lock on progress file: ${error}`);
    }
  }

  private loadProgress(): ProgressData {
    if (!existsSync(this.filePath)) {
      return { ...DEFAULT_PROGRESS };
    }

    try {
      const content = readFileSync(this.filePath, "utf-8");
      const data = JSON.parse(content) as ProgressData;

      // Validate required fields
      return {
        lastProcessedId: data.lastProcessedId || "",
        totalProcessed: data.totalProcessed || 0,
        totalErrors: data.totalErrors || 0,
        errorIds: Array.isArray(data.errorIds) ? data.errorIds : [],
        startedAt: data.startedAt || new Date().toISOString(),
        lastUpdatedAt: data.lastUpdatedAt || new Date().toISOString(),
        locked: Boolean(data.locked),
      };
    } catch (error) {
      console.warn(`Failed to parse progress file, starting fresh: ${error}`);
      return { ...DEFAULT_PROGRESS };
    }
  }

  private saveProgress(): void {
    try {
      this.data.lastUpdatedAt = new Date().toISOString();
      const content = JSON.stringify(this.data, null, 2);
      writeFileSync(this.filePath, content, "utf-8");
    } catch (error) {
      console.error(`Failed to save progress: ${error}`);
      throw error;
    }
  }

  updateProgress(lastProcessedId: string, successCount: number, errorIds: string[] = []): void {
    this.data.lastProcessedId = lastProcessedId;
    this.data.totalProcessed += successCount;
    this.data.totalErrors += errorIds.length;

    // Add new error IDs (avoid duplicates)
    for (const errorId of errorIds) {
      if (!this.data.errorIds.includes(errorId)) {
        this.data.errorIds.push(errorId);
      }
    }

    this.saveProgress();
  }

  getProgress(): Readonly<ProgressData> {
    return { ...this.data };
  }

  getLastProcessedId(): string {
    return this.data.lastProcessedId;
  }

  getTotalProcessed(): number {
    return this.data.totalProcessed;
  }

  getTotalErrors(): number {
    return this.data.totalErrors;
  }

  getErrorIds(): string[] {
    return [...this.data.errorIds];
  }

  isFirstRun(): boolean {
    return this.data.totalProcessed === 0 && this.data.lastProcessedId === "";
  }

  generateReport(): string {
    const duration = new Date().getTime() - new Date(this.data.startedAt).getTime();
    const durationMinutes = Math.round(duration / 1000 / 60);

    const report = [
      "=== Tweet Insertion Report ===",
      `Started: ${this.data.startedAt}`,
      `Completed: ${new Date().toISOString()}`,
      `Duration: ${durationMinutes} minutes`,
      `Total Processed: ${this.data.totalProcessed}`,
      `Total Errors: ${this.data.totalErrors}`,
      `Success Rate: ${this.data.totalProcessed > 0 ? ((this.data.totalProcessed - this.data.totalErrors) / this.data.totalProcessed * 100).toFixed(2) : 0}%`,
      `Last Processed ID: ${this.data.lastProcessedId}`,
    ];

    if (this.data.errorIds.length > 0) {
      report.push("");
      report.push("Error IDs (first 10):");
      const displayErrors = this.data.errorIds.slice(0, 10);
      report.push(...displayErrors.map(id => `  - ${id}`));

      if (this.data.errorIds.length > 10) {
        report.push(`  ... and ${this.data.errorIds.length - 10} more`);
      }
    }

    return report.join("\n");
  }

  reset(): void {
    this.data = { ...DEFAULT_PROGRESS };
    this.saveProgress();
  }

  // Cleanup method to ensure lock is released
  async cleanup(): Promise<void> {
    await this.releaseLock();
  }
}