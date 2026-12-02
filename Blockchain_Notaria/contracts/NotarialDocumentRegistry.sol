// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract NotarialDocumentRegistry is AccessControl {
    using SafeERC20 for IERC20;

    bytes32 public constant NOTARIO_ROLE = keccak256("NOTARIO_ROLE");

    struct Version {
        bytes32 fileHash;
        uint64 timestamp;
        address registeredBy;
    }

    IERC20 public immutable token;
    address public immutable tesoreria;
    uint256 public immutable costoPorRegistro;

    mapping(bytes32 => Version[]) private versions;
    mapping(bytes32 => address) public registrars;

    event DocumentRegistered(
        bytes32 indexed publicId,
        bytes32 indexed fileHash,
        uint256 version,
        address indexed registrar,
        uint64 timestamp
    );
    event CreditsConsumed(address indexed registrar, bytes32 indexed publicId, uint256 amount);

    error InvalidPublicId();
    error InvalidFileHash();
    error AlreadyRegistered();
    error NotDocumentRegistrar();
    error InvalidAddress();
    error InvalidCost();

    constructor(address admin, IERC20 token_, address tesoreria_, uint256 costoPorRegistro_) {
        if (admin == address(0) || address(token_) == address(0) || tesoreria_ == address(0)) {
            revert InvalidAddress();
        }
        if (costoPorRegistro_ == 0) revert InvalidCost();
        token = token_;
        tesoreria = tesoreria_;
        costoPorRegistro = costoPorRegistro_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function registerDocument(bytes32 publicId, bytes32 fileHash) external onlyRole(NOTARIO_ROLE) {
        if (publicId == bytes32(0)) revert InvalidPublicId();
        if (fileHash == bytes32(0)) revert InvalidFileHash();
        if (versions[publicId].length != 0) revert AlreadyRegistered();
        registrars[publicId] = msg.sender;
        _appendVersion(publicId, fileHash);
        _cobrar(publicId);
    }

    function addVersion(bytes32 publicId, bytes32 fileHash) external onlyRole(NOTARIO_ROLE) {
        if (fileHash == bytes32(0)) revert InvalidFileHash();
        if (registrars[publicId] == address(0)) revert InvalidPublicId();
        if (registrars[publicId] != msg.sender) revert NotDocumentRegistrar();
        _appendVersion(publicId, fileHash);
        _cobrar(publicId);
    }

    function getVersions(bytes32 publicId) external view returns (Version[] memory) {
        return versions[publicId];
    }

    function creditosDisponibles(address registrar) external view returns (uint256) {
        uint256 saldo = token.balanceOf(registrar);
        uint256 permiso = token.allowance(registrar, address(this));
        uint256 usable = saldo < permiso ? saldo : permiso;
        return usable / costoPorRegistro;
    }

    function _appendVersion(bytes32 publicId, bytes32 fileHash) private {
        uint64 timestamp = uint64(block.timestamp);
        versions[publicId].push(Version(fileHash, timestamp, msg.sender));
        emit DocumentRegistered(publicId, fileHash, versions[publicId].length, msg.sender, timestamp);
    }

    function _cobrar(bytes32 publicId) private {
        token.safeTransferFrom(msg.sender, tesoreria, costoPorRegistro);
        emit CreditsConsumed(msg.sender, publicId, costoPorRegistro);
    }
}
