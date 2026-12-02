const assert = require("node:assert/strict");
const test = require("node:test");
const { describeChainError, evaluateCredits } = require("../src/lib/credits");

test("evaluateCredits calcula niveles y factor limitante", () => {
  assert.deepEqual(evaluateCredits({ balance: 5n, allowance: 10n, cost: 2n, lowThreshold: 2 }), {
    registrationsAvailable: 2,
    level: "low",
    limitingFactor: "balance",
  });
  assert.deepEqual(evaluateCredits({ balance: 10n, allowance: 5n, cost: 2n, lowThreshold: 2 }), {
    registrationsAvailable: 2,
    level: "low",
    limitingFactor: "allowance",
  });
  assert.deepEqual(evaluateCredits({ balance: 10n, allowance: 10n, cost: 3n, lowThreshold: 2 }), {
    registrationsAvailable: 3,
    level: "ok",
    limitingFactor: "none",
  });
  assert.equal(evaluateCredits({ balance: 1n, allowance: 10n, cost: 2n, lowThreshold: 10 }).level, "empty");
  assert.throws(() => evaluateCredits({ balance: 1n, allowance: 1n, cost: 0n, lowThreshold: 10 }));
});

test("describeChainError reconoce nombres y textos conocidos", () => {
  assert.match(describeChainError({ revert: { name: "ERC20InsufficientAllowance" } }), /allowance/);
  assert.match(describeChainError({ errorName: "ERC20InsufficientBalance" }), /saldo NOTA/);
  assert.match(describeChainError({ message: "AccessControlUnauthorizedAccount" }), /NOTARIO_ROLE/);
  assert.match(describeChainError({ shortMessage: "AlreadyRegistered" }), /ya está registrado/);
  assert.match(describeChainError({ message: "NotDocumentRegistrar" }), /wallet que registró/);
  assert.match(describeChainError({ message: "InvalidPublicId" }), /identificador/);
  assert.match(describeChainError({ message: "InvalidFileHash" }), /huella/);
  assert.equal(describeChainError({ message: "x".repeat(400) }).length, 300);
});
