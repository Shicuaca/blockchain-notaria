const { ethers } = require("ethers");
const env = require("../config");
const { evaluateCredits, describeChainError } = require("../lib/credits");

const REGISTRY_ABI = [
  "function registerDocument(bytes32 publicId, bytes32 fileHash)",
  "function addVersion(bytes32 publicId, bytes32 fileHash)",
  "function getVersions(bytes32 publicId) view returns ((bytes32 fileHash,uint64 timestamp,address registeredBy)[])",
  "function creditosDisponibles(address registrar) view returns (uint256)",
  "function costoPorRegistro() view returns (uint256)",
  "function token() view returns (address)",
  "function tesoreria() view returns (address)",
  "function NOTARIO_ROLE() view returns (bytes32)",
  "function hasRole(bytes32 role, address account) view returns (bool)",
];
const TOKEN_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
];

let provider;
let wallet;
let registry;
let creditsCache;

function getProvider() {
  if (!env.CHAIN_RPC_URL) return null;
  if (!provider) provider = new ethers.JsonRpcProvider(env.CHAIN_RPC_URL);
  return provider;
}

function getWallet() {
  const rpcProvider = getProvider();
  if (!rpcProvider || !env.BLOCKCHAIN_SIGNER_PRIVATE_KEY) return null;
  if (!wallet) wallet = new ethers.Wallet(env.BLOCKCHAIN_SIGNER_PRIVATE_KEY, rpcProvider);
  return wallet;
}

function getRegistry() {
  const signer = getWallet();
  if (!signer || !env.NOTARY_REGISTRY_ADDRESS) return null;
  if (!registry) registry = new ethers.Contract(env.NOTARY_REGISTRY_ADDRESS, REGISTRY_ABI, signer);
  return registry;
}

function getReadOnlyRegistry(contractAddress) {
  const rpcProvider = getProvider();
  if (!rpcProvider || !contractAddress) return null;
  return new ethers.Contract(contractAddress, REGISTRY_ABI, rpcProvider);
}

function toBytes32(hex) {
  return `0x${hex.replace(/^0x/, "")}`;
}

function publicIdToBytes32(publicId) {
  return ethers.keccak256(ethers.toUtf8Bytes(publicId));
}

async function validateNetwork(rpcProvider) {
  const network = await rpcProvider.getNetwork();
  if (env.CHAIN_ID && network.chainId !== BigInt(env.CHAIN_ID)) {
    throw new Error(`La red configurada tiene Chain ID ${network.chainId}; se esperaba ${env.CHAIN_ID}.`);
  }
  return network;
}

function isConfigured() {
  return Boolean(env.CHAIN_RPC_URL && env.NOTARY_REGISTRY_ADDRESS && env.BLOCKCHAIN_SIGNER_PRIVATE_KEY);
}

async function anchorDocument(publicId, fileHash, isNewDocument) {
  if (!isConfigured()) {
    return {
      status: "PENDING",
      reason: "NOT_CONFIGURED",
      message: "La blockchain no está configurada.",
      transactionHash: null,
      blockNumber: null,
      chainId: env.CHAIN_ID || null,
    };
  }

  const rpcProvider = getProvider();
  const network = await validateNetwork(rpcProvider);
  const signer = getWallet();
  const contract = getRegistry();
  const role = await contract.NOTARIO_ROLE();
  if (!(await contract.hasRole(role, signer.address))) {
    throw new Error("AccessControlUnauthorizedAccount");
  }

  const available = await contract.creditosDisponibles(signer.address);
  if (available === 0n) {
    invalidateCreditsCache();
    return {
      status: "PENDING",
      reason: "NO_CREDITS",
      message: "No hay créditos NOTA suficientes (saldo o permiso agotado). El documento se guardó pero no se ancló en cadena.",
      transactionHash: null,
      blockNumber: null,
      chainId: network.chainId.toString(),
    };
  }

  const id = publicIdToBytes32(publicId);
  const hash = toBytes32(fileHash);
  const tx = isNewDocument
    ? await contract.registerDocument(id, hash)
    : await contract.addVersion(id, hash);
  const receipt = await tx.wait();
  if (receipt.status !== 1) throw new Error("La transacción blockchain no se confirmó correctamente.");

  invalidateCreditsCache();
  return {
    status: "ANCHORED",
    reason: null,
    transactionHash: receipt.hash,
    blockNumber: BigInt(receipt.blockNumber),
    chainId: network.chainId.toString(),
  };
}

async function verifyLatest(publicId, contractAddress) {
  const rpcProvider = getProvider();
  if (!rpcProvider || !env.NOTARY_REGISTRY_ADDRESS) {
    return { available: false, latestHash: null, chainId: env.CHAIN_ID || null, timestamp: null, registrarTrusted: false };
  }
  await validateNetwork(rpcProvider);
  const targetAddress = contractAddress
    && contractAddress.toLowerCase() !== env.NOTARY_REGISTRY_ADDRESS.toLowerCase()
    ? contractAddress
    : env.NOTARY_REGISTRY_ADDRESS;
  const contract = getReadOnlyRegistry(targetAddress);
  const versions = await contract.getVersions(publicIdToBytes32(publicId));
  const latest = versions.at(-1);
  const signer = getWallet();
  const trusted = Boolean(latest && signer && latest.registeredBy.toLowerCase() === signer.address.toLowerCase());
  return {
    available: true,
    latestHash: latest ? latest.fileHash.slice(2).toLowerCase() : null,
    chainId: (await rpcProvider.getNetwork()).chainId.toString(),
    timestamp: latest ? Number(latest.timestamp) : null,
    registeredBy: latest?.registeredBy || null,
    registrarTrusted: trusted,
  };
}

async function getCredits() {
  if (!isConfigured()) return { configured: false };
  const now = Date.now();
  if (creditsCache && creditsCache.expiresAt > now) return creditsCache.value;

  try {
    const rpcProvider = getProvider();
    const signer = getWallet();
    const contract = getRegistry();
    const network = await validateNetwork(rpcProvider);
    const tokenAddress = await contract.token();
    const cost = await contract.costoPorRegistro();
    const treasuryAddress = await contract.tesoreria();
    const role = await contract.NOTARIO_ROLE();
    const hasNotarioRole = await contract.hasRole(role, signer.address);
    const token = new ethers.Contract(tokenAddress, TOKEN_ABI, rpcProvider);
    const [symbol, decimals, balance, allowance] = await Promise.all([
      token.symbol(),
      token.decimals(),
      token.balanceOf(signer.address),
      token.allowance(signer.address, env.NOTARY_REGISTRY_ADDRESS),
    ]);
    const evaluation = evaluateCredits({
      balance,
      allowance,
      cost,
      lowThreshold: env.NOTA_LOW_CREDIT_THRESHOLD,
    });
    const value = {
      configured: true,
      symbol,
      balance: ethers.formatUnits(balance, decimals),
      allowance: ethers.formatUnits(allowance, decimals),
      costPerRegistration: ethers.formatUnits(cost, decimals),
      registrationsAvailable: evaluation.registrationsAvailable,
      level: evaluation.level,
      limitingFactor: evaluation.limitingFactor,
      lowThreshold: env.NOTA_LOW_CREDIT_THRESHOLD,
      signerAddress: signer.address,
      registryAddress: env.NOTARY_REGISTRY_ADDRESS,
      tokenAddress,
      treasuryAddress,
      hasNotarioRole,
      chainId: network.chainId.toString(),
    };
    creditsCache = { expiresAt: now + 15_000, value };
    return value;
  } catch (error) {
    return { configured: true, error: describeChainError(error) };
  }
}

function invalidateCreditsCache() {
  creditsCache = null;
}

module.exports = {
  getProvider,
  getWallet,
  getRegistry,
  getReadOnlyRegistry,
  anchorDocument,
  verifyLatest,
  isConfigured,
  getCredits,
  invalidateCreditsCache,
};
