const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");

function loadSolc() {
  try {
    return require("solc");
  } catch {
    return require(require.resolve("solc", { paths: [path.join(root, "api")] }));
  }
}

function loadEnvFile() {
  return process.env.NOTARIA_ENV_FILE || path.join(root, ".env");
}

function setEnvValue(content, key, value) {
  const expression = new RegExp(`^${key}=.*$`, "m");
  return expression.test(content)
    ? content.replace(expression, `${key}=${value}`)
    : `${content.trimEnd()}${content.trimEnd() ? "\n" : ""}${key}=${value}\n`;
}

function compileContracts() {
  const solc = loadSolc();
  const openZeppelinRoot = path.dirname(require.resolve("@openzeppelin/contracts/package.json"));
  const sources = {
    "NotaToken.sol": { content: fs.readFileSync(path.join(root, "contracts/NotaToken.sol"), "utf8") },
    "NotarialDocumentRegistry.sol": { content: fs.readFileSync(path.join(root, "contracts/NotarialDocumentRegistry.sol"), "utf8") },
  };
  const input = {
    language: "Solidity",
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input), {
    import: (importPath) => {
      if (!importPath.startsWith("@openzeppelin/contracts/")) return { error: `Importación no soportada: ${importPath}` };
      const absolutePath = path.resolve(openZeppelinRoot, importPath.replace("@openzeppelin/contracts/", ""));
      if (!absolutePath.startsWith(openZeppelinRoot)) return { error: "Ruta de importación fuera de OpenZeppelin." };
      return { contents: fs.readFileSync(absolutePath, "utf8") };
    },
  }));
  const errors = (output.errors || []).filter((item) => item.severity === "error");
  if (errors.length) throw new Error(errors.map((item) => item.formattedMessage || item.message).join("\n"));
  return {
    NotaToken: { abi: output.contracts["NotaToken.sol"].NotaToken.abi, bytecode: `0x${output.contracts["NotaToken.sol"].NotaToken.evm.bytecode.object}` },
    NotarialDocumentRegistry: { abi: output.contracts["NotarialDocumentRegistry.sol"].NotarialDocumentRegistry.abi, bytecode: `0x${output.contracts["NotarialDocumentRegistry.sol"].NotarialDocumentRegistry.evm.bytecode.object}` },
  };
}

module.exports = { compileContracts, loadEnvFile, setEnvValue };
