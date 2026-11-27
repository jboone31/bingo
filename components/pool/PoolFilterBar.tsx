"use client";
import type { FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import {
  SEARCH_MAX,
  SORT_KEYS,
  SORT_LABELS,
  DEFAULT_QUERY,
  categoryParam,
  isDefaultQuery,
  parsePoolQuery,
  type PoolQuery,
} from "@/lib/pool/query";
import type { CategoryOption } from "@/lib/pool/read";
import styles from "./PoolFilterBar.module.css";

/**
 * Category, search and sort for the pool. A plain GET form, so it works without
 * client JavaScript and every result has a shareable URL. Submitting starts on page 1.
 * Takes its own `basePath`, so the draft room can reuse it. With `onApply` (the draft
 * room), the form filters in place instead of navigating.
 */
export function PoolFilterBar({
  basePath,
  query,
  categories,
  onApply,
}: {
  basePath: string;
  query: PoolQuery;
  categories: readonly CategoryOption[];
  onApply?: (query: PoolQuery) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    if (!onApply) return;
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onApply(
      parsePoolQuery({
        cat: String(data.get("cat") ?? ""),
        q: String(data.get("q") ?? ""),
        sort: String(data.get("sort") ?? ""),
      }),
    );
  }
  const uncategorized = categories.find((c) => c.key === "");
  const named = categories.filter((c) => c.key !== "");
  return (
    <form
      method="get"
      action={basePath}
      className={styles.bar}
      onSubmit={submit}
      // Remount on a local clear so the fields show the defaults again.
      key={onApply ? JSON.stringify(query) : undefined}
    >
      <Select
        label="Category"
        name="cat"
        defaultValue={categoryParam(query.category)}
        options={[
          { value: "", label: "All categories" },
          ...named.map((c) => ({
            value: `c:${c.key}`,
            label: `${c.label} (${c.count})`,
          })),
          ...(uncategorized
            ? [
                {
                  value: "none",
                  label: `Uncategorized (${uncategorized.count})`,
                },
              ]
            : []),
        ]}
      />
      <TextField
        label="Search"
        name="q"
        type="search"
        defaultValue={query.q}
        maxLength={SEARCH_MAX}
        autoComplete="off"
      />
      <Select
        label="Sort by"
        name="sort"
        defaultValue={query.sort}
        options={SORT_KEYS.map((key) => ({
          value: key,
          label: SORT_LABELS[key],
        }))}
      />
      <div className={styles.actions}>
        <Button type="submit">Apply</Button>
        {!isDefaultQuery(query) ? (
          onApply ? (
            <Button variant="ghost" onClick={() => onApply(DEFAULT_QUERY)}>
              Clear
            </Button>
          ) : (
            <ButtonLink href={basePath} variant="ghost">
              Clear
            </ButtonLink>
          )
        ) : null}
      </div>
    </form>
  );
}
