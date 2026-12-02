const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("NotarialDocumentRegistry", function () {
  async function fixture() {
    const [admin, registrar, treasury, other] = await ethers.getSigners();
    const cost = ethers.parseUnits("1", 18);
    const token = await ethers.deployContract("NotaToken", [registrar.address, ethers.parseUnits("100", 18)]);
    await token.waitForDeployment();
    const registry = await ethers.deployContract("NotarialDocumentRegistry", [admin.address, await token.getAddress(), treasury.address, cost]);
    await registry.waitForDeployment();
    await registry.grantRole(await registry.NOTARIO_ROLE(), registrar.address);
    await token.connect(registrar).approve(await registry.getAddress(), ethers.parseUnits("500", 18));
    return { token, registry, admin, registrar, treasury, other, cost };
  }

  it("guarda configuración y roles", async function () {
    const { token, registry, admin, registrar, treasury, cost } = await loadFixture(fixture);
    expect(await registry.token()).to.equal(await token.getAddress());
    expect(await registry.tesoreria()).to.equal(treasury.address);
    expect(await registry.costoPorRegistro()).to.equal(cost);
    expect(await registry.hasRole(await registry.DEFAULT_ADMIN_ROLE(), admin.address)).to.equal(true);
    expect(await registry.hasRole(await registry.NOTARIO_ROLE(), registrar.address)).to.equal(true);
  });

  it("rechaza direcciones y costo inválidos", async function () {
    const [admin, registrar, treasury] = await ethers.getSigners();
    const token = await ethers.deployContract("NotaToken", [registrar.address, 0n]);
    const factory = await ethers.getContractFactory("NotarialDocumentRegistry");
    await expect(factory.deploy(ethers.ZeroAddress, await token.getAddress(), treasury.address, 1n))
      .to.be.revertedWithCustomError(factory, "InvalidAddress");
    await expect(factory.deploy(admin.address, await token.getAddress(), treasury.address, 0n))
      .to.be.revertedWithCustomError(factory, "InvalidCost");
  });

  it("cobra y registra el primer documento", async function () {
    const { token, registry, registrar, treasury, cost } = await loadFixture(fixture);
    const publicId = ethers.id("document-1");
    const fileHash = ethers.id("file-1");
    await expect(registry.connect(registrar).registerDocument(publicId, fileHash))
      .to.emit(registry, "DocumentRegistered").withArgs(publicId, fileHash, 1n, registrar.address, anyValue)
      .and.to.emit(registry, "CreditsConsumed").withArgs(registrar.address, publicId, cost);
    expect(await token.balanceOf(treasury.address)).to.equal(cost);
    expect(await registry.creditosDisponibles(registrar.address)).to.equal(99n);
  });

  it("sin rol, allowance o saldo revierte", async function () {
    const { token, registry, registrar, other, cost } = await loadFixture(fixture);
    const publicId = ethers.id("document-2");
    const fileHash = ethers.id("file-2");
    await expect(registry.connect(other).registerDocument(publicId, fileHash))
      .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");

    await token.connect(registrar).approve(await registry.getAddress(), 0n);
    await expect(registry.connect(registrar).registerDocument(publicId, fileHash))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");
  });

  it("añade versiones solo al registrador original", async function () {
    const { registry, registrar, other } = await loadFixture(fixture);
    const publicId = ethers.id("document-3");
    await registry.connect(registrar).registerDocument(publicId, ethers.id("first"));
    await registry.grantRole(await registry.NOTARIO_ROLE(), other.address);
    await expect(registry.connect(registrar).addVersion(publicId, ethers.id("second")))
      .to.emit(registry, "DocumentRegistered").withArgs(publicId, ethers.id("second"), 2n, registrar.address, anyValue);
    await expect(registry.connect(other).addVersion(publicId, ethers.id("third")))
      .to.be.revertedWithCustomError(registry, "NotDocumentRegistrar");
  });

  it("rechaza duplicados y valores inválidos", async function () {
    const { registry, registrar } = await loadFixture(fixture);
    const publicId = ethers.id("document-4");
    await registry.connect(registrar).registerDocument(publicId, ethers.id("hash"));
    await expect(registry.connect(registrar).registerDocument(publicId, ethers.id("hash2")))
      .to.be.revertedWithCustomError(registry, "AlreadyRegistered");
    await expect(registry.connect(registrar).registerDocument(ethers.ZeroHash, ethers.id("hash")))
      .to.be.revertedWithCustomError(registry, "InvalidPublicId");
    await expect(registry.connect(registrar).registerDocument(ethers.id("new"), ethers.ZeroHash))
      .to.be.revertedWithCustomError(registry, "InvalidFileHash");
  });

  it("creditosDisponibles usa el mínimo de saldo y allowance", async function () {
    const { token, registry, registrar, cost } = await loadFixture(fixture);
    expect(await registry.creditosDisponibles(registrar.address)).to.equal(100n);
    await token.connect(registrar).approve(await registry.getAddress(), ethers.parseUnits("2.5", 18));
    expect(await registry.creditosDisponibles(registrar.address)).to.equal(2n);
  });
});
