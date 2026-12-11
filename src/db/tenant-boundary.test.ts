import { readdirSync, readFileSync } from "node:fs";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";

/**
 * A fronteira de dados do GlowHub e o tenant. RLS barra a query fora do tenant,
 * mas a coluna precisa existir, ser obrigatoria e indexada para o banco
 * conseguir aplicar a policy sem varrer a tabela inteira.
 *
 * Excecoes ficam na allowlist abaixo, cada uma com o motivo escrito. Uma
 * entrada que sumiu ou que ganhou tenant_id quebra o teste: isencao obsoleta
 * esconde a proxima tabela que a regra deveria pegar.
 *
 * Fica em src/db/, e nao em src/db/schema/, de proposito: o drizzle-kit carrega
 * todo .ts da pasta do schema em `npm run db:generate` e o import do vitest
 * quebra a geracao de migration.
 */
const ALLOWED_WITHOUT_TENANT: Record<string, string> = {
  tenants: "raiz do isolamento: a linha e a propria empresa",
  user: "tabela global do Better Auth; o vinculo com empresa e em memberships",
  session: "tabela global do Better Auth, por usuario",
  account: "tabela global do Better Auth, por usuario",
  verification: "tabela global do Better Auth",
  profiles: "perfil do usuario; o tenant ativo e so um ponteiro",
  rate_limits: "contador interno por chave, acesso so pela conexao admin",
  legal_acceptances:
    "aceite de termos por usuario, documento global (LGPD), conexao admin",
  webhook_events:
    "caixa de entrada do provedor: o dedupe acontece antes de resolver o tenant",
};

type SchemaTable = {
  config: ReturnType<typeof getTableConfig>;
};

function schemaTables(): SchemaTable[] {
  const tables: SchemaTable[] = [];
  for (const value of Object.values(schema)) {
    if (!(value instanceof PgTable)) continue;
    tables.push({ config: getTableConfig(value) });
  }
  return tables.sort((a, b) => a.config.name.localeCompare(b.config.name));
}

function tenantColumn(config: SchemaTable["config"]) {
  return config.columns.find((column) => column.name === "tenant_id");
}

describe("fronteira por tenant no schema Drizzle", () => {
  const tables = schemaTables();

  it("encontra as tabelas do schema", () => {
    expect(tables.length).toBeGreaterThan(0);
  });

  it("toda tabela de dominio tem tenant_id nao-nulo", () => {
    const missing = tables
      .filter(({ config }) => !Object.hasOwn(ALLOWED_WITHOUT_TENANT, config.name))
      .filter(({ config }) => {
        const column = tenantColumn(config);
        return !column || !column.notNull;
      })
      .map(({ config }) => config.name);

    expect(missing).toEqual([]);
  });

  it("o tenant_id referencia tenants com on delete cascade", () => {
    const wrong = tables
      .filter(({ config }) => tenantColumn(config))
      .filter(({ config }) => {
        const fk = config.foreignKeys.find((key) =>
          key.reference().columns.some((column) => column.name === "tenant_id"),
        );
        return !fk || fk.reference().foreignTable !== schema.tenants;
      })
      .map(({ config }) => config.name);

    const withoutCascade = tables
      .filter(({ config }) => tenantColumn(config))
      .filter(({ config }) => {
        const fk = config.foreignKeys.find((key) =>
          key.reference().columns.some((column) => column.name === "tenant_id"),
        );
        return fk?.onDelete !== "cascade";
      })
      .map(({ config }) => config.name);

    expect(wrong).toEqual([]);
    expect(withoutCascade).toEqual([]);
  });

  it("tenant_id lidera indice ou chave primaria", () => {
    const unindexed = tables
      .filter(({ config }) => tenantColumn(config))
      .filter(({ config }) => {
        const column = tenantColumn(config);
        const leadsIndex = config.indexes.some((index) => {
          const first = index.config.columns[0];
          return first !== undefined && "name" in first && first.name === "tenant_id";
        });
        const leadsPrimaryKey =
          column?.primary === true ||
          config.primaryKeys.some((key) => key.columns[0]?.name === "tenant_id");
        return !leadsIndex && !leadsPrimaryKey;
      })
      .map(({ config }) => config.name);

    expect(unindexed).toEqual([]);
  });

  it("a allowlist nao tem entrada obsoleta", () => {
    const tableNames = new Set(tables.map(({ config }) => config.name));
    const unknown = Object.keys(ALLOWED_WITHOUT_TENANT).filter(
      (name) => !tableNames.has(name),
    );

    const nowHasTenant = tables
      .filter(({ config }) => Object.hasOwn(ALLOWED_WITHOUT_TENANT, config.name))
      .filter(({ config }) => tenantColumn(config))
      .map(({ config }) => config.name);

    expect(unknown).toEqual([]);
    expect(nowHasTenant).toEqual([]);
  });

  it("todo arquivo do diretório do schema é re-exportado por index.ts", () => {
    const dir = new URL("./schema/", import.meta.url);
    const index = readFileSync(new URL("./schema/index.ts", import.meta.url), "utf8");
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".ts") && name !== "index.ts")
      .map((name) => name.replace(/\.ts$/, ""));

    const notExported = files.filter(
      (name) => !index.includes(`from "./${name}"`),
    );
    expect(notExported).toEqual([]);
  });

  it("toda tabela aparece em db/rls.sql (RLS habilitada ou acesso revogado)", () => {
    const sql = readFileSync(
      new URL("../../db/rls.sql", import.meta.url),
      "utf8",
    ).replace(/--.*$/gm, "");

    const missing = tables
      .filter(({ config }) => {
        const name = config.name;
        return !(
          sql.includes(`public.${name}`) ||
          sql.includes(`public."${name}"`) ||
          sql.includes(`'${name}'`)
        );
      })
      .map(({ config }) => config.name);

    expect(missing).toEqual([]);
  });
});
