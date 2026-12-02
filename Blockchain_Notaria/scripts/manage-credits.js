const { ethers } = require("ethers");
const dotenv = require("dotenv");
const { loadEnvFile } = require("./lib/contracts");

const envPath = loadEnvFile();
dotenv.config({ path: envPath, override: false });

const TOKEN_ABI = [
  "function owner() view returns (address)",
  "function emitir(address to,uint256 amount)",
  "function symbol() view returns (string)",
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner,address spender) view returns (uint256)",
  "function approve(address spender,uint256 amount) returns (bool)",
];
const REGISTRY_ABI = [
  "function token() view returns (address)",
  "function tesoreria() view returns (address)",
  "function costoPorRegistro() view returns (uint256)",
  "function NOTARIO_ROLE() view returns (bytes32)",
  "function hasRole(bytes32 role,address account) view returns (bool)",
  "function creditosDisponibles(address registrar) view returns (uint256)",
];

function printHelp() {
  console.log("Comandos:");
  console.log("  status");
  console.log("  mint <cantidad>");
  console.log("  approve <cantidad> [--revoke]");
  console.log("Ejemplo: npm run blockchain:credits -- approve 500");
}

function parsePositive(value) {
  if (!/^(?:\d+)(?:\.\d{1,18})?$/.test(value)) throw new Error("La cantidad debe ser un decimal NOTA positivo.");
  const amount = ethers.parseUnits(value, 18);
  if (amount <= 0n) throw new Error("La cantidad debe ser mayor que cero.");
  return amount;
}

async function printStatus(provider, signer, registry) {
  const network = await provider.getNetwork();
  const tokenAddress = await registry.token();
  const token = new ethers.Contract(tokenAddress, TOKEN_ABI, signer);
  const treasury = await registry.tesoreria();
  const cost = await registry.costoPorRegistro();
  const role = await registry.NOTARIO_ROLE();
  const [symbol, balance, allowance, owner, hasRole, available] = await Promise.all([
    token.symbol(),
    token.balanceOf(signer.address),
    token.allowance(signer.address, await registry.getAddress()),
    token.owner(),
    registry.hasRole(role, signer.address),
    registry.creditosDisponibles(signer.address),
  ]);
  console.log(`Red/chainId: ${network.chainId}`);
  console.log(`Dirección firmante: ${signer.address}`);
  console.log(`Registro: ${await registry.getAddress()}`);
  console.log(`Token ${symbol}: ${tokenAddress}`);
  console.log(`Tesorería: ${treasury}`);
  console.log(`Costo por registro: ${ethers.formatUnits(cost, 18)} NOTA`);
  console.log(`Saldo: ${ethers.formatUnits(balance, 18)} NOTA`);
  console.log(`Allowance: ${ethers.formatUnits(allowance, 18)} NOTA`);
  console.log(`Registros disponibles: ${available}`);
  console.log(`NOTARIO_ROLE: ${hasRole ? "sí" : "no"}`);
  console.log(`Propietaria del token: ${owner.toLowerCase() === signer.address.toLowerCase() ? "sí" : "no"}`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  if (!command || !["status", "mint", "approve"].includes(command)) {
    printHelp();
    if (command) process.exitCode = 1;
    return;
  }
  const { CHAIN_RPC_URL, CHAIN_ID, BLOCKCHAIN_SIGNER_PRIVATE_KEY, NOTARY_REGISTRY_ADDRESS } = process.env;
  if (!CHAIN_RPC_URL || !CHAIN_ID || !BLOCKCHAIN_SIGNER_PRIVATE_KEY || !NOTARY_REGISTRY_ADDRESS) {
    throw new Error("Configura CHAIN_RPC_URL, CHAIN_ID, BLOCKCHAIN_SIGNER_PRIVATE_KEY y NOTARY_REGISTRY_ADDRESS.");
  }
  const provider = new ethers.JsonRpcProvider(CHAIN_RPC_URL);
  const signer = new ethers.Wallet(BLOCKCHAIN_SIGNER_PRIVATE_KEY, provider);
  const network = await provider.getNetwork();
  if (network.chainId !== BigInt(CHAIN_ID)) throw new Error(`Chain ID esperado ${CHAIN_ID}, recibido ${network.chainId}.`);
  const registry = new ethers.Contract(NOTARY_REGISTRY_ADDRESS, REGISTRY_ABI, signer);

  if (command === "status") {
    await printStatus(provider, signer, registry);
    return;
  }

  const revoke = args.includes("--revoke");
  const value = args[1];
  if (!value) throw new Error(`Falta la cantidad. Ejemplo: npm run blockchain:credits -- ${command} 10`);
  if (value === "0" && !revoke) throw new Error("Cantidad cero rechazada. Para revocar el permiso usa --revoke.");
  if (value !== "0" && !/^(?:\d+)(?:\.\d{1,18})?$/.test(value)) throw new Error("La cantidad debe ser un decimal NOTA positivo.");
  const amount = ethers.parseUnits(value, 18);
  if (amount < 0n) throw new Error("La cantidad no puede ser negativa.");

  if (command === "mint") {
    const tokenAddress = await registry.token();
    const token = new ethers.Contract(tokenAddress, TOKEN_ABI, signer);
    if ((await token.owner()).toLowerCase() !== signer.address.toLowerCase()) throw new Error("La wallet firmante no es propietaria del token; no puede emitir.");
    const tx = await token.emitir(signer.address, amount);
    const receipt = await tx.wait();
    console.log(`Transacción mint: ${receipt.hash}`);
  } else {
    if (amount === 0n && !revoke) throw new Error("Para revocar el permiso usa approve 0 --revoke.");
    const tokenAddress = await registry.token();
    const token = new ethers.Contract(tokenAddress, TOKEN_ABI, signer);
    const tx = await token.approve(NOTARY_REGISTRY_ADDRESS, amount);
    const receipt = await tx.wait();
    console.log(`Fija el allowance absoluto a ${ethers.formatUnits(amount, 18)} NOTA para el registro.`);
    console.log(`Transacción approve: ${receipt.hash}`);
  }
  await printStatus(provider, signer, registry);
}

main().catch((error) => {
  console.error(`No se pudo gestionar los créditos: ${error.message}`);
  process.exitCode = 1;
});
