# Local Database Layer

## Status: Prepared for Phase 2+

This directory will contain the database layer when local persistence is added.

## Plan

- **Phase 1 (current):** Folder structure only. No database installed.
- **Phase 2:** Install Prisma + SQLite. Create schema in `data/local/`.
- **Phase 3:** Implement repository pattern with Prisma client.

## Expected Structure (Phase 2+)

```
lib/db/
├── README.md          ← this file
├── prisma/
│   └── schema.prisma  ← Phase 2: Prisma schema for SQLite
├── client.ts          ← Phase 2: Prisma client singleton
└── repository/        ← Phase 3: repository implementations
    ├── users.ts
    ├── clients.ts
    ├── projects.ts
    └── ...
```

## Database Decision

SQLite was chosen for local development because:
- Zero configuration, no server process
- File-based: lives in `data/local/`
- Full SQL support
- Prisma has first-class SQLite support

For production, the Blueprint specifies Firebase/Firestore (§3, §6). The repository pattern
(see `docs/system-first/REPOSITORY_CONTRACTS.md`) ensures the swap from SQLite to Firestore
is a composition-root change only.

## Connection String (future)

```
DATABASE_URL="file:./data/local/agency-os.db"
```

The database file (`*.db`, `*.sqlite`, `*.sqlite3`) is gitignored.
