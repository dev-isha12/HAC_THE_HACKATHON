const PLACEHOLDER_VALUES = new Set([
  "",
  "your-key",
  "your-openai-key",
  "your-azure-openai-key",
  "your-gemini-api-key",
  "your-google-api-key",
  "your-neon-url",
  "change-me",
  "...",
]);

export function getRealEnv(name: string): string | undefined {
  const value = process.env[name]?.trim().replace(/^['"]|['"]$/g, "");
  if (!value) return undefined;
  if (PLACEHOLDER_VALUES.has(value.toLowerCase())) return undefined;
  return value;
}

export function hasRealEnv(name: string): boolean {
  return Boolean(getRealEnv(name));
}
