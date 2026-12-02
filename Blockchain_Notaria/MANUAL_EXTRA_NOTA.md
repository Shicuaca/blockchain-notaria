# Manual extra: Créditos NOTA y anclaje blockchain

**Fecha:** 2 de diciembre de 2026  
**Versión:** implementación ERC-20 NOTA  
**Audiencia:** administradores, notarios, operadores técnicos y usuarios institucionales

> NOTA es un crédito técnico de uso. No es dinero, no tiene valor monetario, no es medio de pago y no acredita validez legal.

## 1. Qué se añadió

El sistema incorporó un flujo completo para controlar cuántos registros blockchain puede pagar la wallet firmante:

1. El propietario de `NotaToken` emite NOTA.
2. La wallet firmante aprueba el contrato de registro.
3. La API consulta saldo, permiso y costo.
4. Antes de enviar una transacción, verifica si existe al menos un registro disponible.
5. Si no existen créditos, guarda el documento localmente como `PENDING/NO_CREDITS`.
6. Si existen créditos, el contrato guarda la huella y cobra 1 NOTA a la tesorería.
7. El panel muestra saldo, permiso y registros disponibles.
8. La verificación pública exige coincidencia de hash y wallet registrada.

![Flujo completo](./docs/capturas-nota/02-flujo-creditos.png)

## 2. Contratos incorporados

### NotaToken

`NotaToken` es un ERC-20 con:

- Nombre: `NotaToken`.
- Símbolo: `NOTA`.
- Decimales: 18.
- Propietario inicial: wallet firmante.
- Suministro inicial configurable.
- Función `emitir(address, amount)` protegida por `onlyOwner`.

La propiedad corresponde a la administración técnica. Solo el propietario puede emitir nuevos créditos.

### NotarialDocumentRegistry

El registro incorpora:

- `NOTARIO_ROLE`.
- `DEFAULT_ADMIN_ROLE` asignado al desplegador.
- Dirección del token.
- Tesorería receptora.
- Costo fijo por registro.
- `safeTransferFrom`.
- Control por wallet registrada para nuevas versiones.

Cada registro utiliza `transferFrom(msg.sender, tesorería, costo)`.

## 3. Variables de configuración

Agrega o verifica estas variables en `.env`:

```text
NOTA_INITIAL_SUPPLY=1000
NOTA_APPROVAL_LIMIT=500
NOTA_COST_PER_REGISTRATION=1
NOTARY_TREASURY_ADDRESS=
NOTA_TOKEN_ADDRESS=
NOTA_LOW_CREDIT_THRESHOLD=10
CHAIN_RPC_URL=https://testnet.hsk.xyz
CHAIN_ID=133
NOTARY_REGISTRY_ADDRESS=
BLOCKCHAIN_SIGNER_PRIVATE_KEY=
```

### Significado

| Variable | Uso |
|---|---|
| `NOTA_INITIAL_SUPPLY` | NOTA emitida al desplegar el token |
| `NOTA_APPROVAL_LIMIT` | Límite inicial absoluto aprobado al registro |
| `NOTA_COST_PER_REGISTRATION` | Costo en NOTA de cada nuevo registro o versión |
| `NOTARY_TREASURY_ADDRESS` | Dirección que recibe NOTA consumida |
| `NOTA_TOKEN_ADDRESS` | Referencia escrita por el despliegue |
| `NOTA_LOW_CREDIT_THRESHOLD` | Umbral para mostrar nivel `low` |
| `NOTARY_REGISTRY_ADDRESS` | Contrato de registro activo |
| `BLOCKCHAIN_SIGNER_PRIVATE_KEY` | Clave privada local de la wallet firmante |

No copies claves privadas en documentación, capturas, auditoría o código.

## 4. Preparación del despliegue

### Paso 1: crear o comprobar la wallet

```powershell
npm run blockchain:wallet
```

Este comando:

1. Crea una wallet local si corresponde.
2. Guarda la clave privada en `.env`.
3. Muestra solo la dirección pública.

No imprimas ni compartas el archivo `.env`.

### Paso 2: obtener HSK de prueba

La wallet necesita HSK nativo para pagar gas. En HSK Testnet:

- Chain ID: `133`.
- RPC: `https://testnet.hsk.xyz`.

El HSK no es NOTA. Paga la transacción EVM, pero no representa los créditos documentales.

### Paso 3: desplegar

```powershell
npm run blockchain:deploy
```

El proceso exacto es:

1. Compilar los dos contratos.
2. Verificar RPC y Chain ID.
3. Verificar que la wallet tenga HSK.
4. Desplegar `NotaToken(initialOwner, initialSupply)`.
5. Desplegar `NotarialDocumentRegistry(admin, token, tesorería, costo)`.
6. Conceder `NOTARIO_ROLE`.
7. Aprobar el límite definido.
8. Verificar código, rol, allowance y registros disponibles.
9. Guardar las direcciones en `.env`.

Si `NOTARY_TREASURY_ADDRESS` queda vacío, usa la dirección quemada:

```text
0x000000000000000000000000000000000000dEaD
```

El despliegue se niega si la tesorería es la wallet firmante o la dirección cero.

## 5. Confirmar el despliegue

Después del despliegue, ejecuta:

```powershell
npm run blockchain:credits -- status
```

Ejemplo observado en Hardhat:

![Estado inicial observado](./docs/capturas-nota/01-status-inicial.png)

Se debe verificar:

- Chain ID esperado.
- Registro configurado.
- Token descubierto por `registry.token()`.
- Tesorería distinta de la wallet.
- Costo por registro.
- Saldo NOTA.
- Allowance.
- Registros disponibles.
- `NOTARIO_ROLE: sí`.
- Propietario del token: sí.

## 6. Emitir créditos NOTA

Comando:

```powershell
npm run blockchain:credits -- mint 10
```

Solo funciona si la wallet firmante es propietaria del token.

Ejemplo:

- Antes: 10 NOTA.
- Emitir 10.
- El saldo pasa a 20 NOTA.

La emisión crea capacidad técnica. No crea saldo legal, económico o monetario.

## 7. Aprobar créditos al contrato

Comando:

```powershell
npm run blockchain:credits -- approve 500
```

La cantidad fija el permiso absoluto. No lo suma:

- Si antes había 500 y se aprueba 500, sigue siendo 500.
- Si antes había 500 y se aprueba 100, pasa a 100.
- Si se aprueba 0, se revoca el permiso.

Para revocar explícitamente:

```powershell
npm run blockchain:credits -- approve 0 --revoke
```

Después de aprobar, ejecuta nuevamente `status`.

## 8. Flujo al registrar un documento

Cuando se pulsa **Guardar y registrar huella**:

1. El archivo se valida y se cifra.
2. Se calcula SHA-256.
3. Se crea el documento local.
4. La API llama `anchorDocument`.
5. Se verifica Chain ID.
6. Se verifica `NOTARIO_ROLE`.
7. Se calcula `creditosDisponibles`.

La cantidad disponible se calcula así:

```text
usable = min(saldo, allowance)
registros = usable / costoPorRegistro
```

Ejemplo:

- Saldo: 3 NOTA.
- Allowance: 10 NOTA.
- Costo: 1 NOTA.
- Registros disponibles: 3.

### Si existen créditos

La wallet firma:

- `registerDocument(publicId, fileHash)` para el primer documento.
- `addVersion(publicId, fileHash)` para una nueva versión.

El contrato:

1. Valida el identificador y hash.
2. Valida `NOTARIO_ROLE`.
3. Guarda la versión.
4. Ejecuta `safeTransferFrom`.
5. Consume 1 NOTA.
6. Emite `DocumentRegistered`.
7. Emite `CreditsConsumed`.

## 9. Si los créditos se agotan

Si el resultado disponible es `0`:

- Se devuelve `PENDING`.
- Se fija `reason: "NO_CREDITS"`.
- Se conserva `transactionHash: null`.
- No se llama al contrato.
- No se gasta gas.
- Se crea auditoría `BLOCKCHAIN_NO_CREDITS`.
- La interfaz muestra el mensaje de recarga.

Ejemplo de respuesta API:

```json
{
  "blockchain": "PENDING",
  "blockchainMessage": "Registro guardado localmente; no hay créditos NOTA suficientes..."
}
```

## 10. Reintento desde el panel

En el detalle de un expediente pendiente:

1. Pulsa **Reintentar anclaje blockchain**.
2. La API vuelve a evaluar créditos.
3. Si sigue sin haber créditos, responde HTTP 503.
4. El mensaje explica saldo o permiso agotado.
5. Después de emitir/aprobar, se vuelve a pulsar el botón.

Ejemplo de respuesta 503:

```json
{
  "error": "No hay créditos NOTA suficientes...",
  "chainStatus": "PENDING",
  "reason": "NO_CREDITS"
}
```

## 11. Indicadores en React

Los componentes muestran:

- Chip superior con registros disponibles.
- Tarjeta **ESTADO DE RED**.
- Resumen en **Mi cuenta**.
- Aviso en **Notificaciones**.
- Advertencia técnica permanente.

Niveles:

| Nivel | Condición | Color |
|---|---|---|
| `ok` | Disponible por encima del umbral | Verde |
| `low` | Disponible menor o igual al umbral | Ámbar |
| `empty` | Disponible igual a cero | Rojo |

Ejemplo de respuesta:

```json
{
  "configured": true,
  "symbol": "NOTA",
  "balance": "10.0",
  "allowance": "3.0",
  "costPerRegistration": "1.0",
  "registrationsAvailable": 3,
  "level": "ok",
  "limitingFactor": "allowance"
}
```

![Panel con estado y créditos](./docs/capturas-manual/02-panel-principal.png)

## 12. Endpoint autenticado

### Solicitud

```http
GET /api/blockchain/credits
Cookie: bn_session=...
```

Roles admitidos:

- `ADMIN`
- `NOTARY`
- `AUDITOR`

El endpoint usa `Cache-Control: no-store`.

`/api/health` no consulta créditos ni saldos.

## 13. Verificación pública

Ruta:

```text
GET /api/public/verify/:publicId
```

El sistema:

1. Obtiene el documento de SQLite.
2. Usa `contractAddress` guardado por documento.
3. Consulta `getVersions(publicId)`.
4. Selecciona la última versión.
5. Compara el `latestHash`.
6. Compara `registeredBy` con la wallet firmante.

La verificación verdadera requiere ambas condiciones:

```text
latestHash === currentHash
registeredBy === walletFirmante
```

Esto evita que una wallet distinta pueda manipular una verificación.

## 14. Contratos anteriores

Cada documento guarda `contractAddress`.

Esto permite:

- Seguir verificando documentos de una instalación anterior.
- No migrar documentos ya registrados.
- Consultar el contrato correcto sin cambiar el registro activo.

Si un documento fue registrado por una wallet ya sustituida, `registeredBy` no coincidirá y no será considerado confiable.

## 15. Prueba de punta a punta realizada

El procedimiento local fue ejecutado con:

- Hardhat Chain ID `31337`.
- 10 NOTA iniciales.
- Approval inicial de 3 NOTA.
- Costo de 1 NOTA por registro.
- Tesorería: cuenta distinta de la firmante.

Resultados observados:

| Comprobación | Resultado |
|---|---|
| Estado inicial | 3 registros disponibles |
| Documentos 1-3 | `ANCHORED` |
| Créditos después | 0 |
| Documento 4 | `PENDING/NO_CREDITS` |
| Sin crédito | Sin transacción |
| Approval recargado | 10 NOTA |
| Documento 4 reintentado | `ANCHORED` |
| Nueva versión | `ANCHORED` |
| Verificación pública válida | `integrityConfirmed: true` |
| Huella alterada | `integrityConfirmed: false` |
| Cuenta no autorizada | Revertida |

![Resultado completo de humo](./docs/capturas-nota/03-resultado-pendiente-y-reintento.png)

## 16. Bloques y tesorería observados

Ejemplo local:

- Primeros registros: bloques 5, 6 y 7.
- Cuarto documento: bloque 9 después de recarga.
- Nueva versión: bloque 10.
- Tesorería recibió exactamente 1 NOTA por cada registro.

La tesorería recibió la reducción de créditos. La firma y el permiso se validaron en el contrato.

## 17. Controles de error

| Error | Interpretación |
|---|---|
| `ERC20InsufficientAllowance` | Falta permiso de NOTA |
| `ERC20InsufficientBalance` | Falta saldo NOTA |
| `AccessControlUnauthorizedAccount` | Falta `NOTARIO_ROLE` |
| `AlreadyRegistered` | El publicId ya existe |
| `NotDocumentRegistrar` | Otra wallet intenta añadir versión |
| `InvalidPublicId` | El identificador es cero o inexistente |
| `InvalidFileHash` | El hash es cero |

## 18. Pruebas automatizadas

### Contratos

```powershell
npm run test:contracts
```

Cubre:

- Propietario y suministro NOTA.
- Emisión.
- Transferencias.
- Aprobaciones.
- Roles.
- Cobro.
- Allowance agotado.
- Saldo agotado.
- Versiones.
- IDs y hashes inválidos.
- Créditos disponibles.

Resultado esperado de esta implementación: 11 pruebas aprobadas.

### API

```powershell
npm run test
```

Cubre:

- Evaluación de niveles.
- Factores limitantes.
- Traducción de errores personalizados.
- Servicios y archivos existentes.

Resultado observado: 27 pruebas aprobadas.

### Frontend

```powershell
npm run build
```

Verifica que React y Vite compilen sin errores.

## 19. Lista de archivos que cambiaron

| Archivo | Cambio |
|---|---|
| `contracts/NotaToken.sol` | Nuevo token ERC-20 |
| `contracts/NotarialDocumentRegistry.sol` | Créditos, roles y tesorería |
| `hardhat.config.js` | Compilación Hardhat y EVM paris |
| `scripts/lib/contracts.js` | Compilación de OpenZeppelin |
| `scripts/deploy-blockchain.js` | Despliegue completo |
| `scripts/manage-credits.js` | Status, mint y approve |
| `api/src/lib/credits.js` | Evaluación y mensajes |
| `api/src/services/blockchainService.js` | Créditos y anclaje |
| `api/src/routes/blockchain.js` | Endpoint protegido |
| `api/src/routes/documents.js` | Estados PENDING y reintentos |
| `api/src/routes/public.js` | Verificación con registrador confiable |
| `web/src/App.jsx` | Panel de créditos |
| `web/src/api.js` | Consulta al endpoint |
| `web/src/styles.css` | Indicadores visuales |

## 20. Recomendaciones finales

- Mantén un respaldo seguro de `.env`.
- Usa tesorería distinta de la wallet.
- Aproxima el límite a 500 NOTA para evitar permisos ilimitados.
- Vigila el umbral `NOTA_LOW_CREDIT_THRESHOLD`.
- No despliegues de nuevo sobre documentos ya registrados.
- Conserva el `contractAddress` por documento.
- Usa HSK solo para pagar gas.
- Recarga NOTA antes de que el nivel llegue a `empty`.
- Rota claves si una wallet o secreto fue expuesto.
