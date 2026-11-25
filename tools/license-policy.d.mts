export declare const SHIPPED_ALLOWED: ReadonlySet<string>
export declare const DEV_ALLOWED: ReadonlySet<string>
export declare function licenseAllowed(expression: string, allowed: ReadonlySet<string>): boolean
export declare function findViolations<
  T extends { name: string; version: string; license: string; scope: string },
>(packages: readonly T[], exceptions?: ReadonlySet<string>): T[]
export declare function parseExceptions(markdown: string): Set<string>
