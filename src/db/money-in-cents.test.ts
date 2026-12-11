import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";

/**
 * Dinheiro no banco é inteiro na menor unidade. `bigint` (mode number) e
 * `integer` guardam centavos exatos; `numeric`, `real` e `double precision`
 * voltam a introduzir arredondamento. Teste de schema, não de query.
 */
const INTEGER_COLUMN_TYPES = new Set(["PgInteger", "PgBigInt53", "PgBigInt64"]);

function collectMoneyColumns() {
  const columns: Array<{ table: string; column: string; type: string }> = [];
  for (const value of Object.values(schema)) {
    if (!(value instanceof PgTable)) continue;
    const config = getTableConfig(value);
    for (const column of config.columns) {
      if (!column.name.endsWith("_cents")) continue;
      columns.push({
        table: config.name,
        column: column.name,
        type: column.columnType,
      });
    }
  }
  return columns;
}

describe("colunas de dinheiro", () => {
  const moneyColumns = collectMoneyColumns();

  it("encontra colunas de dinheiro no schema", () => {
    expect(moneyColumns.length).toBeGreaterThan(0);
  });

  it("nenhuma coluna *_cents usa float ou numeric", () => {
    const wrong = moneyColumns
      .filter((column) => !INTEGER_COLUMN_TYPES.has(column.type))
      .map((column) => `${column.table}.${column.column}`);

    expect(wrong).toEqual([]);
  });
});
