import { canAccessNextByPreviousStatus, isOrderFinalizedStatus } from "../../utils/order-status";

describe("order-status helpers", () => {
  describe("isOrderFinalizedStatus", () => {
    it("should treat finalized statuses as finalized", () => {
      expect(isOrderFinalizedStatus("Concluído")).toBe(true);
      expect(isOrderFinalizedStatus("Finalizado")).toBe(true);
      expect(isOrderFinalizedStatus("Não Inspecionado")).toBe(true);
    });

    it("should treat pending-sync finalized statuses as finalized", () => {
      expect(isOrderFinalizedStatus("Finalizado (Pendente Sync)")).toBe(true);
      expect(isOrderFinalizedStatus("Não Inspecionado (Pendente Sync)")).toBe(true);
    });

    it("should treat non-finalized statuses as not finalized", () => {
      expect(isOrderFinalizedStatus("Aberto")).toBe(false);
      expect(isOrderFinalizedStatus("Em Andamento")).toBe(false);
      expect(isOrderFinalizedStatus(undefined)).toBe(false);
      expect(isOrderFinalizedStatus(null)).toBe(false);
    });
  });

  describe("canAccessNextByPreviousStatus", () => {
    it("should allow access when previous is finalized (including pending sync)", () => {
      expect(canAccessNextByPreviousStatus("Finalizado (Pendente Sync)")).toBe(true);
      expect(canAccessNextByPreviousStatus("Não Inspecionado (Pendente Sync)")).toBe(true);
      expect(canAccessNextByPreviousStatus("Finalizado")).toBe(true);
    });

    it("should block access when previous is not finalized", () => {
      expect(canAccessNextByPreviousStatus("Aberto")).toBe(false);
      expect(canAccessNextByPreviousStatus("Em Andamento")).toBe(false);
    });
  });
});


