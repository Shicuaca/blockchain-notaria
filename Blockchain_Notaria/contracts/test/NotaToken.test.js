const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

describe("NotaToken", function () {
  async function fixture() {
    const [owner, recipient, spender] = await ethers.getSigners();
    const token = await ethers.deployContract("NotaToken", [owner.address, ethers.parseUnits("100", 18)]);
    await token.waitForDeployment();
    return { token, owner, recipient, spender };
  }

  it("expone metadatos y suministro inicial al propietario", async function () {
    const { token, owner } = await loadFixture(fixture);
    expect(await token.name()).to.equal("NotaToken");
    expect(await token.symbol()).to.equal("NOTA");
    expect(await token.decimals()).to.equal(18);
    expect(await token.owner()).to.equal(owner.address);
    expect(await token.balanceOf(owner.address)).to.equal(ethers.parseUnits("100", 18));
  });

  it("emitir solo funciona para el propietario", async function () {
    const { token, owner, recipient, spender } = await loadFixture(fixture);
    await expect(token.emitir(recipient.address, ethers.parseUnits("10", 18))).to.changeTokenBalance(token, recipient, ethers.parseUnits("10", 18));
    await expect(token.connect(spender).emitir(recipient.address, 1n))
      .to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount")
      .withArgs(spender.address);
    await expect(token.emitir(ethers.ZeroAddress, 1n)).to.be.revertedWithCustomError(token, "ERC20InvalidReceiver");
  });

  it("transfer, approve y transferFrom respetan saldos y allowance", async function () {
    const { token, owner, recipient, spender } = await loadFixture(fixture);
    const amount = ethers.parseUnits("5", 18);
    await expect(token.transfer(recipient.address, amount)).to.changeTokenBalances(token, [owner, recipient], [-amount, amount]);
    await expect(token.connect(recipient).approve(spender.address, amount))
      .to.emit(token, "Approval").withArgs(recipient.address, spender.address, amount);
    await expect(token.connect(spender).transferFrom(recipient.address, owner.address, amount))
      .to.changeTokenBalances(token, [recipient, owner], [-amount, amount]);
    await expect(token.connect(recipient).transfer(owner.address, ethers.parseUnits("1", 18)))
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
  });

  it("miSaldo devuelve el saldo del llamante", async function () {
    const { token, owner } = await loadFixture(fixture);
    expect(await token.miSaldo()).to.equal(await token.balanceOf(owner.address));
  });
});
