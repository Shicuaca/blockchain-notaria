function evaluateCredits({ balance, allowance, cost, lowThreshold }) {
  if (typeof balance !== "bigint" || typeof allowance !== "bigint" || typeof cost !== "bigint") {
    throw new TypeError("Los valores de créditos deben ser bigint.");
  }
  if (cost <= 0n) throw new Error("El costo por registro debe ser mayor que cero.");
  const usable = balance < allowance ? balance : allowance;
  const registrationsAvailable = Number(usable / cost);
  const level = registrationsAvailable === 0
    ? "empty"
    : registrationsAvailable <= lowThreshold
      ? "low"
      : "ok";
  const limitingFactor = balance < allowance
    ? "balance"
    : allowance < balance
      ? "allowance"
      : "none";
  return { registrationsAvailable, level, limitingFactor };
}

function describeChainError(error) {
  const revertName = error?.revert?.name || error?.errorName;
  const text = `${error?.shortMessage || ""}\n${error?.message || ""}`;
  const name = revertName || ["ERC20InsufficientAllowance", "ERC20InsufficientBalance", "AccessControlUnauthorizedAccount", "AlreadyRegistered", "NotDocumentRegistrar", "InvalidPublicId", "InvalidFileHash"].find((candidate) => text.includes(candidate));
  const messages = {
    ERC20InsufficientAllowance: "El permiso (allowance) de créditos NOTA concedido al registro se agotó. Un administrador debe aprobar más créditos.",
    ERC20InsufficientBalance: "La wallet de la notaría no tiene saldo NOTA suficiente. Un administrador debe emitir más créditos.",
    AccessControlUnauthorizedAccount: "La wallet firmante no tiene el rol NOTARIO_ROLE en el contrato.",
    AlreadyRegistered: "Ese documento ya está registrado en la cadena.",
    NotDocumentRegistrar: "Solo la wallet que registró el documento puede añadir versiones.",
    InvalidPublicId: "El identificador público del documento no es válido.",
    InvalidFileHash: "La huella SHA-256 del documento no es válida.",
  };
  if (name && messages[name]) return messages[name];
  return String(error?.shortMessage || error?.message || "No se pudo completar la operación en blockchain.").slice(0, 300);
}

module.exports = { evaluateCredits, describeChainError };
