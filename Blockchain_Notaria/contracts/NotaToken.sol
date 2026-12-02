// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract NotaToken is ERC20, Ownable {
    constructor(address initialOwner, uint256 initialSupply)
        ERC20("NotaToken", "NOTA")
        Ownable(initialOwner)
    {
        if (initialSupply > 0) {
            _mint(initialOwner, initialSupply);
        }
    }

    function emitir(address to, uint256 amount) public onlyOwner {
        _mint(to, amount);
    }

    function miSaldo() public view returns (uint256) {
        return balanceOf(msg.sender);
    }
}
