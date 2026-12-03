export type ModuleName = "agenda" | "clientes" | "ventas" | "caja";
export type ModuleAction = "view" | "create" | "update" | "manage" | "void" | "operate" | "close";
export declare const MODULE_PERMISSIONS: Readonly<Record<ModuleName, Readonly<Partial<Record<ModuleAction, string>>>>>;
export declare function permissionFor(module: unknown, operation: unknown): string | null;
