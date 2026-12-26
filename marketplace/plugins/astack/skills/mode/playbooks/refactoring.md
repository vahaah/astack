# Refactoring

1. Trace the behavior that must stay the same. Include errors and side effects.
2. Capture missing coverage with a characterization test, equivalence check or representative replay.
3. Identify the duplication, invalid state or unnecessary dependency that the new structure removes.
   For a design comparison, see `astack:codebase-design references/architect.md`.
4. Remove unnecessary code in scope. Move callers with their internal API change.
   For a staged migration, keep each supported version working.
5. Search for stale names in code, configuration and docs. Compare behavior before and after the move.
6. Run relevant repo checks. Report the simpler structure, preserved behavior and any unverified cases.
