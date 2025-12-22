/**
 * Centraliza regras de negócio de status de nota/ordem.
 * Mantemos aqui para reutilizar em telas e conseguir testar facilmente.
 */

export function isOrderFinalizedStatus(status?: string | null): boolean {
  return (
    status === "Concluído" ||
    status === "Finalizado" ||
    status === "Finalizado (Pendente Sync)" ||
    status === "Não Inspecionado" ||
    status === "Não Inspecionado (Pendente Sync)"
  );
}

export function canAccessNextByPreviousStatus(previousStatus?: string | null): boolean {
  return isOrderFinalizedStatus(previousStatus);
}


