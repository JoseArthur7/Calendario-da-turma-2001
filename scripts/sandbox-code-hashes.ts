// Used only by local demonstrations and test builders. Production codes stay in Supabase.
export const CODE_HASHES: Record<string, { env: string; fallback: string }> = {
  graduate: { env: "CONTROL_GRADUATE_HASH", fallback: "5313e5bf17148de844ff74be3663d47c6e361ca469b30a36337701233c89a15e" },
  lock: { env: "CONTROL_LOCK_HASH", fallback: "65daeb378bdec35d90224389f6e10917bcc0b94c90c489014ba156dd6cbf9350" },
  unlock: { env: "CONTROL_UNLOCK_HASH", fallback: "aacef67b9a4bde7282d60bb5fe28e3835cdb3dc2af17b36bf8e2241b1564e01b" },
  owner: { env: "CONTROL_OWNER_HASH", fallback: "2652bf77b8318b46269e1dbcaf8a6c007527c6b8622595880cd21b2e49ba779c" },
};

