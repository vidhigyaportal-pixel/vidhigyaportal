// Which student a row of the enrolment import means. Plain TypeScript (no Deno
// APIs) so it can be unit tested.

type Found = { data: { user_id: string }[] | null; error: { message: string } | null };

export type StudentLookups = {
  /** Profiles matching a column, at most two. */
  profiles: (column: "roll_number" | "phone", value: string) => PromiseLike<Found>;
  userIdByEmail: (email: string) => Promise<string | null>;
};

/**
 * The account (auth user id) for a row. A roll number, when given, decides on its
 * own over a phone number, and a phone shared by several students picks nobody.
 */
export async function findImportStudent(
  row: { roll: string | null; phone: string | null; email: string | null },
  lookups: StudentLookups,
): Promise<string> {
  const key = row.roll
    ? ({ column: "roll_number", value: row.roll, label: "roll number" } as const)
    : row.phone
      ? ({ column: "phone", value: row.phone, label: "phone" } as const)
      : null;

  if (key) {
    const { data, error } = await lookups.profiles(key.column, key.value);
    if (error) throw new Error(`Could not look up the student: ${error.message}`);
    if ((data?.length ?? 0) > 1) {
      throw new Error(`Several students have the ${key.label} ${key.value}. Use the roll number or email.`);
    }
    if (data?.[0]) return data[0].user_id;
  }

  if (row.email) {
    const userId = await lookups.userIdByEmail(row.email);
    if (userId) return userId;
  }
  throw new Error("No user matches that email/phone/roll — student must sign up first");
}
