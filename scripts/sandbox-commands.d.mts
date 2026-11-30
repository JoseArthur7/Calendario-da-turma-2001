export function createSandboxCommands(hashes: Record<string, string>): {
  authorize(args: {code: string; scope: "launch" | "unlock"}): {ok: boolean; effect?: "graduate" | "lock" | "unlock" | "owner"; ticket?: string};
  execute(args: {ticket: string}): {ok: boolean; effect?: "graduate" | "lock" | "unlock" | "owner"; message?: string};
  reset(): {ok: boolean};
};

