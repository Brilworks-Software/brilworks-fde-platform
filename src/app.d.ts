export function run(services: { db: unknown; user: unknown }, questions: (work: string) => Promise<string[]>, signOut: () => void): void;
