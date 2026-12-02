const fs = require("node:fs");
const path = require("node:path");
const { ethers } = require("ethers");
const dotenv = require("dotenv");
const { compileContracts, loadEnvFile, setEnvValue } = require("./lib/contracts");

const envPath = loadEnvFile();
dotenv.config({ path: envPath, override: false });

function positiveIntegerNota(value, name) {
  if (!/^\d+$/.test(value) || BigInt(value) <= 0n) {
    throw new Error(`${name} debe ser un entero positivo expresado en NOTA enteras.`);
  }
  return value;
}

async function main() {
  const { CHAIN_RPC_URL, CHAIN_ID, BLOCKCHAIN_SIGNER_PRIVATE_KEY } = process.env;
  if (!CHAIN_RPC_URL) throw new Error("Falta CHAIN_RPC_URL en el archivo de entorno.");
  if (!CHAIN_ID) throw new Error("Falta CHAIN_ID en el archivo de entorno.");
  if (!BLOCKCHAIN_SIGNER_PRIVATE_KEY) throw new Error("Falta BLOCKCHAIN_SIGNER_PRIVATE_KEY en el archivo de entorno.");

  const initialSupplyText = positiveIntegerNota(process.env.NOTA_INITIAL_SUPPLY || "1000", "NOTA_INITIAL_SUPPLY");
  const approvalText = positiveIntegerNota(process.env.NOTA_APPROVAL_LIMIT || "500", "NOTA_APPROVAL_LIMIT");
  const costText = positiveIntegerNota(process.env.NOTA_COST_PER_REGISTRATION || "1", "NOTA_COST_PER_REGISTRATION");
  const treasury = process.env.NOTARY_TREASURY_ADDRESS || "0x000000000000000000000000000000000000dEaD";
  if (!ethers.isAddress(treasury)) throw new Error("NOTARY_TREASURY_ADDRESS no es una dirección EVM válida.");

  if (BigInt(approvalText) < BigInt(costText)) {
    throw new Error("NOTA_APPROVAL_LIMIT debe ser mayor o igual que NOTA_COST_PER_REGISTRATION.");
  }
  if (BigInt(initialSupplyText) < BigInt(approvalText)) {
    throw new Error("NOTA_INITIAL_SUPPLY debe ser mayor o igual que NOTA_APPROVAL_LIMIT.");
  }

  const provider = new ethers.JsonRpcProvider(CHAIN_RPC_URL);
  const signer = new ethers.Wallet(BLOCKCHAIN_SIGNER_PRIVATE_KEY, provider);
  if (treasury.toLowerCase() === signer.address.toLowerCase()) {
    throw new Error("NOTARY_TREASURY_ADDRESS no puede ser la dirección de la wallet firmante.");
  }
  if (treasury === ethers.ZeroAddress) {
    throw new Error("NOTARY_TREASURY_ADDRESS no puede ser la dirección cero.");
  }
  if (BigInt(await provider.getNetwork().then((network) => network.chainId)) !== BigInt(CHAIN_ID)) {
    const network = await provider.getNetwork();
    throw new Error(`La red respondió Chain ID ${network.chainId}; se esperaba ${CHAIN_ID}.`);
  }
  const balance = await provider.getBalance(signer.address);
  if (balance === 0n) {
    throw new Error(Number(CHAIN_ID) === 133
      ? "La wallet no tiene fondos nativos de HSK Testnet. Consigue fondos de prueba en el faucet de HSK Testnet."
      : "La wallet firmante no tiene saldo nativo para pagar gas.");
  }

  const initialSupply = ethers.parseUnits(initialSupplyText, 18);
  const approvalLimit = ethers.parseUnits(approvalText, 18);
  const costPerRegistration = ethers.parseUnits(costText, 18);
  const artifacts = compileContracts();
  let nonce = await provider.getTransactionCount(signer.address, "latest");
  const tokenFactory = new ethers.ContractFactory(artifacts.NotaToken.abi, artifacts.NotaToken.bytecode, signer);
  const token = await tokenFactory.deploy(signer.address, initialSupply, { nonce });
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  const tokenDeployment = token.deploymentTransaction();

  nonce += 1;
  const registryFactory = new ethers.ContractFactory(artifacts.NotarialDocumentRegistry.abi, artifacts.NotarialDocumentRegistry.bytecode, signer);
  const registry = await registryFactory.deploy(signer.address, tokenAddress, treasury, costPerRegistration, { nonce });
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  const registryDeployment = registry.deploymentTransaction();

  const role = await registry.NOTARIO_ROLE();
  nonce += 1;
  const roleTx = await registry.grantRole(role, signer.address, { nonce });
  await roleTx.wait();
  nonce += 1;
  const approvalTx = await token.approve(registryAddress, approvalLimit, { nonce });
  await approvalTx.wait();

  if ((await provider.getCode(tokenAddress)) === "0x" || (await provider.getCode(registryAddress)) === "0x") {
    throw new Error("La verificación posterior encontró que uno de los contratos no tiene código desplegado.");
  }
  if (!(await registry.hasRole(role, signer.address))) throw new Error("No se pudo verificar NOTARIO_ROLE para la wallet firmante.");
  if ((await token.allowance(signer.address, registryAddress)) !== approvalLimit) throw new Error("No se pudo verificar el límite de allowance.");
  const available = await registry.creditosDisponibles(signer.address);
  if (available !== approvalLimit / costPerRegistration) throw new Error("No se pudo verificar la cantidad de registros disponibles.");

  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  content = setEnvValue(content, "NOTA_TOKEN_ADDRESS", tokenAddress);
  content = setEnvValue(content, "NOTARY_REGISTRY_ADDRESS", registryAddress);
  content = setEnvValue(content, "NOTARY_TREASURY_ADDRESS", treasury);
  fs.writeFileSync(envPath, content, { mode: 0o600 });

  const symbolBalance = await token.balanceOf(signer.address);
  const allowance = await token.allowance(signer.address, registryAddress);
  console.log("Despliegue completado");
  console.log(`Wallet firmante: ${signer.address}`);
  console.log(`NotaToken: ${tokenAddress}`);
  console.log(`Registro: ${registryAddress}`);
  console.log(`Tesorería: ${treasury}${treasury.toLowerCase() === "0x000000000000000000000000000000000000dead" ? " (dirección quemada)" : ""}`);
  console.log(`Despliegue NOTA: ${tokenDeployment.hash}`);
  console.log(`Despliegue registro: ${registryDeployment.hash}`);
  console.log(`Concesión de rol: ${roleTx.hash}`);
  console.log(`Aprobación: ${approvalTx.hash}`);
  console.log(`Saldo NOTA: ${ethers.formatUnits(symbolBalance, 18)} NOTA`);
  console.log(`Allowance: ${ethers.formatUnits(allowance, 18)} NOTA`);
  console.log(`Registros disponibles: ${available}`);
  if (Number(CHAIN_ID) === 133) {
    console.log(`Explorar NOTA: https://testnet-explorer.hskchain.net/address/${tokenAddress}`);
    console.log(`Explorar registro: https://testnet-explorer.hskchain.net/address/${registryAddress}`);
  }
  console.log("Reinicia la API para activar el anclaje.");
}

main().catch((error) => {
  console.error(`Error de despliegue: ${error.message}`);
  process.exitCode = 1;
});
