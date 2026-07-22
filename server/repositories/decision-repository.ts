import { access, appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export type DecisionRecord = {
  id: string;
  idempotencyKey: string;
  createdAt: string;
  actor: string;
  synthetic: true;
  action: {
    id: string;
    label: string;
  };
  snapshot: Record<string, unknown>;
  originalRisk: {
    riskScore: number;
    state: string;
    confidence: number;
  };
  residualRisk: {
    riskScore: number;
    state: string;
    confidence: number;
  };
};

export class DecisionRepository {
  readonly filePath: string;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(dataDir: string) {
    this.filePath = join(dataDir, "decision-audit.jsonl");
  }

  async init(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      await access(this.filePath);
    } catch {
      await appendFile(this.filePath, "", "utf8");
    }
  }

  async list(limit = 20): Promise<DecisionRecord[]> {
    const records = await this.readAll();
    return records.slice(-limit).reverse();
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<DecisionRecord | undefined> {
    const records = await this.readAll();
    return records.find((record) => record.idempotencyKey === idempotencyKey);
  }

  async findOrAppend(record: DecisionRecord): Promise<{ record: DecisionRecord; created: boolean }> {
    let outcome: { record: DecisionRecord; created: boolean } | undefined;
    this.writeChain = this.writeChain
      .catch(() => undefined)
      .then(async () => {
        const existing = await this.findByIdempotencyKey(record.idempotencyKey);
        if (existing) {
          outcome = { record: existing, created: false };
          return;
        }
        await appendFile(this.filePath, `${JSON.stringify(record)}\n`, "utf8");
        outcome = { record, created: true };
      });
    await this.writeChain;
    if (!outcome) throw new Error("Decision write completed without an outcome");
    return outcome;
  }

  async append(record: DecisionRecord): Promise<void> {
    this.writeChain = this.writeChain
      .catch(() => undefined)
      .then(() => appendFile(this.filePath, `${JSON.stringify(record)}\n`, "utf8"));
    return this.writeChain;
  }

  private async readAll(): Promise<DecisionRecord[]> {
    let content = "";
    try {
      content = await readFile(this.filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }

    return content
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as DecisionRecord);
  }
}
