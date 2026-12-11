export const COLAS = ["Coca-Cola", "Pepsi", "RC Cola"] as const;
export type Cola = typeof COLAS[number];
