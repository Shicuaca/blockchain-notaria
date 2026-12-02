# Manual de usuario: Nexo Notarial

**Versión del manual:** 2 de diciembre de 2026  
**Aplicación:** Nexo Notarial  
**Ámbito:** uso local e instalación de desarrollo en Windows

> Nexo Notarial es una herramienta técnica de gestión documental extraprotocolar. No sustituye la identificación, la firma, la fe pública, la validez jurídica ni las formalidades propias de una actuación notarial.

## 1. Qué hace el sistema

Nexo Notarial permite:

- Registrar documentos extraprotocolarios.
- Calcular una huella criptográfica SHA-256 del archivo original.
- Cifrar y guardar el archivo en almacenamiento privado.
- Conservar versiones históricas.
- Consultar expedientes según el rol del usuario.
- Generar constancias PDF y códigos QR.
- Descargar el original o copias derivadas con QR.
- Comparar dos archivos.
- Verificar un archivo contra un expediente.
- Registrar el documento en una red EVM cuando existe configuración blockchain.
- Administrar usuarios y consultar auditoría.
- Mostrar créditos técnicos NOTA y avisos de disponibilidad.

NOTA es un crédito técnico ERC-20 de uso interno para registros. **No es dinero, no tiene valor monetario y no es un medio de pago.**

## 2. Requisitos

- Windows con PowerShell.
- Node.js 20 o posterior.
- npm.
- Puerto local `3001` disponible para la API.
- Puerto local `5173` disponible para la interfaz web.
- Una copia de `.env` configurada.
- Para usar blockchain: RPC, Chain ID, wallet firmante con gas y contratos desplegados.

## 3. Instalación inicial

1. Abre PowerShell.
2. Cambia a la carpeta del proyecto:

```powershell
cd C:\ruta\Blockchain_Notaria
```

3. Instala dependencias:

```powershell
npm install
```

4. Ejecuta la configuración inicial:

```powershell
npm run setup
```

El asistente:

- Crea `.env` si todavía no existe.
- Genera secretos locales.
- Configura SQLite.
- Crea el administrador inicial.

Guarda una sola vez la contraseña inicial mostrada por el asistente. No la envíes por correo ni la escribas en documentación.

## 4. Iniciar el sistema

### Inicio diario mediante el lanzador

Haz doble clic en `Iniciar-Blockchain-Notaria.cmd`.

El lanzador inicia:

- La API en `http://127.0.0.1:3001`.
- La interfaz en `http://127.0.0.1:5173`.
- Comprueba la respuesta de ambos servicios.
- Abre el navegador.

### Inicio manual

Terminal 1:

```powershell
npm run dev:api
```

Terminal 2:

```powershell
npm run dev:web
```

Abre `http://127.0.0.1:5173`.

## 5. Inicio de sesión

En la pantalla de inicio:

1. Escribe el correo registrado.
2. Escribe la contraseña.
3. Pulsa **Ingresar**.

El indicador superior debe mostrar **Sistema listo**. Si aparece **API desconectada**, verifica que la API esté iniciada y que `.env` sea válido.

![Pantalla de inicio de sesión](./docs/capturas-manual/01-inicio-sesion.png)

## 6. Roles y permisos

| Rol | Funciones principales |
|---|---|
| Administrador | Usuarios, expedientes, auditoría, anclaje y configuración institucional |
| Notario | Expedientes permitidos y reintento de anclajes |
| Operador | Registro de documentos y nuevas versiones de expedientes propios |
| Auditor | Consulta expedientes y eventos de auditoría |

Los permisos se aplican nuevamente en la API. Ocultar un botón en la interfaz no otorga acceso.

## 7. Panel principal

El panel muestra:

- Expedientes totales.
- Huellas ya ancladas.
- Expedientes pendientes.
- Tipos de actos disponibles.
- Estado de red.
- Créditos NOTA disponibles.
- Acceso rápido a comparación y registro.

![Panel principal](./docs/capturas-manual/02-panel-principal.png)

El panel consulta los créditos cada inicio y, mientras la pestaña está abierta, los actualiza periódicamente.

### Estados de créditos

- **Créditos NOTA: N registros disponibles**.
- Verde: nivel `ok`.
- Ámbar: `low`.
- Rojo: `empty`.
- Si no hay datos: **No se pudo consultar los créditos**.

El saldo mostrado junto al permiso indica cuánto NOTA hay disponible y cuánto está permitido transferir al contrato.

## 8. Registrar un expediente

1. Selecciona **Registrar documento**.
2. Elige el tipo de acto.
3. Escribe una referencia interna breve.
4. Opcionalmente escribe una nota operativa.
5. Adjunta el archivo original.
6. Pulsa **Guardar y registrar huella**.

El sistema:

- Valida el tipo y la firma del archivo.
- Calcula el SHA-256.
- Cifra el archivo con AES-256-GCM.
- Guarda metadatos en SQLite.
- Intenta el anclaje según la configuración blockchain.
- Muestra el resultado en el expediente.

![Formulario de registro](./docs/capturas-manual/08-formulario-completo.png)

Evita escribir DNI, nombres o datos personales innecesarios en referencia y notas.

### Estado pendiente por falta de créditos

Si blockchain está configurada pero el saldo o el permiso NOTA no alcanza:

- El expediente se guarda localmente.
- El estado permanece `PENDING`.
- No se envía una transacción.
- Se crea una auditoría `BLOCKCHAIN_NO_CREDITS`.
- Debe recargar/aprobar NOTA y reintentar.

![Detalle pendiente](./docs/capturas-manual/09-documento-pendiente.png)

## 9. Lista y búsqueda de documentos

Desde **Documentos** puedes ver expedientes, tipo, fecha, estado y versión.

Estados:

- **Anclado en blockchain**: hubo transacción confirmada.
- **Anclaje pendiente**: no se ancló todavía.
- **Anclaje fallido**: el envío falló y requiere revisión.

Desde **Historial** puedes consultar expedientes archivados según el rol.

![Lista de documentos](./docs/capturas-manual/04-lista-documentos.png)

## 10. Detalle del expediente

El detalle muestra:

- Referencia.
- Tipo de acto.
- Fecha.
- Tamaño.
- SHA-256 actual.
- Sello visual generado desde la huella.
- Versiones.
- Estado blockchain.
- Opciones de descarga.
- Opciones de verificación y nueva versión.

### Descargar el original

Descarga el archivo recibido sin modificaciones.

### Descargar copia con QR

Incorpora el QR en una copia derivada:

- PDF: todas las páginas.
- DOCX: encabezado flotante.
- XLSX: objeto flotante por hoja.
- PNG/JPEG: composición sobre la imagen.
- TXT: se convierte a PDF de consulta.

La copia puede invalidar firmas digitales embebidas. Revisa el resultado antes de imprimir o distribuir.

### QR PNG y QR PDF

Descargan solamente el código para enlazar a la consulta pública.

## 11. Registrar una nueva versión

1. Abre el expediente.
2. En la sección **Registrar nueva versión**, selecciona el archivo.
3. Pulsa **Guardar nueva versión**.

La interfaz conserva el hash anterior y registra el nuevo como versión siguiente. Para anclarla, el contrato requiere que:

- La wallet tenga `NOTARIO_ROLE`.
- La wallet sea la que registró el documento original.
- Existan saldo y permiso NOTA suficientes.

## 12. Verificar un archivo

En el detalle del expediente:

1. Selecciona **Verificar un archivo**.
2. Adjunta el archivo.
3. Pulsa **Verificar integridad**.

El resultado compara:

1. El archivo presentado contra el hash local actual.
2. Cuando está disponible, el último hash del contrato.
3. La dirección `registeredBy` contra la wallet firmante actual.

La verificación completa es verdadera solamente si el hash coincide y el registrador es la wallet confiable.

## 13. Comparar archivos

Desde **Comparar archivos** puedes:

- Elegir una versión registrada.
- Cargar dos archivos externos.
- Comparar formato PDF, DOCX, XLSX, TXT, PNG o JPG/JPEG.
- Obtener SHA-256 completo.
- Detectar igualdad byte por byte.
- Revisar diferencias extraídas para texto.
- Revisar diferencia visual para imágenes.

La comparación no crea expedientes ni ancla documentos.

![Comparar archivos](./docs/capturas-manual/05-comparar-archivos.png)

## 14. Crear usuarios

Disponible para Administrador desde **Usuarios**.

1. Escribe nombre completo.
2. Escribe correo.
3. Define contraseña inicial de al menos 12 caracteres.
4. Selecciona el rol.
5. Pulsa **Registrar usuario**.

Entrega la contraseña por un canal seguro. El usuario podrá iniciar sesión con ella.

![Administración de usuarios](./docs/capturas-manual/06-usuarios.png)

## 15. Consultar auditoría

Desde **Auditoría**, Administrador y Auditor pueden revisar eventos como:

- Inicio de sesión.
- Creación de expediente.
- Descargas.
- Comparaciones.
- Verificaciones.
- Registro blockchain.
- Pendientes por falta de créditos.
- Fallos de anclaje.

La auditoría permite reconstruir quién realizó una acción y cuándo.

## 16. Cuenta y créditos

Desde **Mi cuenta** puedes revisar:

- Nombre y correo.
- Rol.
- Estado de SQLite.
- Estado blockchain.
- Créditos NOTA.
- Registros disponibles.

![Mi cuenta](./docs/capturas-manual/07-mi-cuenta.png)

Los créditos no representan dinero ni validez legal.

## 17. Preparar blockchain y desplegar

La red objetivo es HSK Testnet:

- Chain ID: `133`.
- RPC: `https://testnet.hsk.xyz`.

### Crear wallet

```powershell
npm run blockchain:wallet
```

El comando genera una wallet y guarda la clave privada en `.env`, sin imprimirla.

### Obtener fondos de gas

Consigue HSK de prueba para la dirección mostrada por un faucet oficial.

### Desplegar contratos

```powershell
npm run blockchain:deploy
```

El despliegue:

1. Valida RPC y Chain ID.
2. Verifica fondos nativos.
3. Despliega `NotaToken`.
4. Despliega `NotarialDocumentRegistry`.
5. Concede `NOTARIO_ROLE` a la wallet firmante.
6. Acepta la tesorería configurada o usa la dirección quemada.
7. Hace una aprobación acotada.
8. Guarda direcciones en `.env`.

La aprobación predeterminada es de 500 NOTA y el costo predeterminado es 1 NOTA por registro.

Después reinicia la API.

## 18. Administrar créditos NOTA

### Consultar estado

```powershell
npm run blockchain:credits -- status
```

Muestra:

- Red.
- Wallet firmante.
- Registro.
- Token.
- Tesorería.
- Costo por registro.
- Saldo.
- Permiso.
- Registros disponibles.
- Rol.
- Propietario del token.

### Emitir créditos

Solo el propietario del token puede emitir:

```powershell
npm run blockchain:credits -- mint 10
```

### Aprobar créditos

Fija el allowance absoluto al número indicado:

```powershell
npm run blockchain:credits -- approve 500
```

No suma el valor anterior. Para revocar:

```powershell
npm run blockchain:credits -- approve 0 --revoke
```

## 19. Variables nuevas

El archivo `.env.example` incluye:

```text
NOTA_INITIAL_SUPPLY=1000
NOTA_APPROVAL_LIMIT=500
NOTA_COST_PER_REGISTRATION=1
NOTARY_TREASURY_ADDRESS=
NOTA_TOKEN_ADDRESS=
NOTA_LOW_CREDIT_THRESHOLD=10
```

`NOTA_TOKEN_ADDRESS` se escribe como referencia por el despliegue. La API descubre la dirección real del token mediante `registry.token()`.

## 20. Respaldo

Detén la API y conserva juntos:

- `api/notaria.db`.
- `private-storage/`.
- `.env`.

No uses una clave nueva si necesitas recuperar archivos ya cifrados. Sin el `.env` y su `DOCUMENT_ENCRYPTION_KEY`, los archivos no se pueden descifrar.

## 21. Seguridad operativa

- No publiques claves privadas.
- No subas `.env` al repositorio.
- No uses tokens reales ni credenciales reales en pruebas.
- Rota secretos si alguna versión anterior quedó expuesta.
- Revise los permisos institucionales antes de usar datos personales.
- No publique `.env.example` con contraseñas reales.
- Limita el acceso a carpeta de almacenamiento.
- Haz copias de respaldo probadas periódicamente.

## 22. Solución de problemas

| Problema | Acción |
|---|---|
| API desconectada | Ejecuta `npm run dev:api` y verifica `DATABASE_URL` |
| Contraseña rechazada | Inicia sesión con la cuenta inicial o restablece mediante una operación administrativa autorizada |
| Documento pendiente | Verifica blockchain, crédito, permiso y rol |
| Error 503 al reintentar | Recarga/aprueba NOTA o configura RPC, contrato y wallet |
| Archivo no descifra | Restaura `DOCUMENT_ENCRYPTION_KEY` desde el respaldo correcto |
| QR no abre desde teléfono | Cambia `PUBLIC_APP_URL` a una dirección accesible y publica la aplicación |
| Contrato no encontrado | Ejecuta el despliegue y reinicia la API |
| Firma notarial requerida | Usa una autoridad, protocolo o firma digital externa; no está dentro de Nexo |

## 23. Comandos frecuentes

```powershell
npm install
npm run setup
npm run dev:api
npm run dev:web
npm run build
npm run test
npm run test:contracts
npm run blockchain:node
npm run blockchain:wallet
npm run blockchain:deploy
npm run blockchain:credits -- status
npm run blockchain:credits -- mint 10
npm run blockchain:credits -- approve 500
```
