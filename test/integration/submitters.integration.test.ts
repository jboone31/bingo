import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getSql } from "@/lib/db/server";
import { asRole, cleanup, createLeague, createUser, hasDb } from "./helpers";

/** Live checks for several submitters per square (migration 0015). */

describe.skipIf(!hasDb)("submitters", { timeout: 60_000 }, () => {
  let admin: string;
  let member: string;
  let stranger: string;
  let league: string;

  const add = (text: string, submitter: string) =>
    getSql()`
      insert into public.submissions (league_id, text, submitter)
      values (${league}, ${text}, ${submitter})`;

  beforeAll(async () => {
    admin = await createUser({ full_name: "Submitter Admin" });
    member = await createUser({ full_name: "Submitter Member" });
    stranger = await createUser({ full_name: "Submitter Stranger" });
    league = await createLeague(admin);
    await getSql()`
      insert into public.league_members (league_id, user_id) values (${league}, ${member})`;
    await add("Solo", "Sam");
    await add("Duo", "Alex; Sam");
    await add("Lookalike", "Samantha; Alex");
    await add("Nobody", "");
  });

  afterAll(async () => {
    await cleanup();
    await closeDb();
  });

  it("derives lower-case keys from the names", async () => {
    const rows = await getSql()`
      select text, submitter_keys from public.submissions
       where league_id = ${league} order by seq`;
    expect(rows.map((r) => r.submitter_keys)).toEqual([
      ["sam"],
      ["alex", "sam"],
      ["samantha", "alex"],
      [],
    ]);
  });

  it("matches a whole name, not part of one", async () => {
    const rows = await asRole("authenticated", member, (tx) => {
      return tx`select text from public.available_submissions
                 where league_id = ${league} and submitter_keys @> array['sam']
                 order by seq`;
    });
    expect(rows.map((r) => r.text)).toEqual(["Solo", "Duo"]);
  });

  it("lists each name once with its count, for members only", async () => {
    const rows = await asRole("authenticated", member, (tx) => {
      return tx`select key, label, count from public.available_pool_submitters
                 where league_id = ${league} order by key`;
    });
    expect(rows.map((r) => [r.key, r.label, Number(r.count)])).toEqual([
      ["alex", "Alex", 2],
      ["sam", "Sam", 2],
      ["samantha", "Samantha", 1],
    ]);
    const plain = await asRole("authenticated", member, (tx) => {
      return tx`select key from public.pool_submitters where league_id = ${league}`;
    });
    expect(plain).toHaveLength(3);
    const outsider = await asRole("authenticated", stranger, (tx) => {
      return tx`select key from public.available_pool_submitters
                 where league_id = ${league}`;
    });
    expect(outsider).toHaveLength(0);
  });

  it("allows 120 characters and refuses 121", async () => {
    await add("Long", "a".repeat(120));
    await expect(add("Too long", "a".repeat(121))).rejects.toThrow();
  });
});
