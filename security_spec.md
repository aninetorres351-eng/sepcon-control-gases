# Especificación de Seguridad — SEPCON Control de Botellas de Gases

## 1. Invariantes de Datos (Data Invariants)
1. **Identidad verificada**: Ninguna lectura o escritura en `/bottles`, `/settings` o `/admins` se permite sin `request.auth != null` y `request.auth.token.email_verified == true`.
2. **Aislamiento de consultas (`allow list`)**: Un operador estándar solo puede listar y leer documentos donde `resource.data.ownerId == request.auth.uid`. Un administrador verificado (`isAdmin()`) puede acceder al inventario completo.
3. **Integridad de esquema estricta**: Todo documento `Bottle` creado o actualizado debe contener exactamente las 18 claves declaradas en `firebase-blueprint.json` sin campos fantasma.
4. **Enumeraciones y formatos cerrados**:
   - `descripcionGas` ∈ `{ARGON, NITROGENO, ACETILENO, OXIGENO}`
   - `propietario` ∈ `{ALQUILADO, PRESTADO, SEPCON}`
   - `estadoCarga` ∈ `{LLENO, VACÍO}`
   - `ubicacion` ∈ `{MALVINAS, LIMA, PUCALLPA}`
   - `fechaIngresoObra` cumple `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`
   - `numBot` cumple `^[a-zA-Z0-9\-_./ ]+$` (1..50 caracteres)
5. **Integridad de despacho**:
   - Si `ubicacion == 'MALVINAS'`, entonces `fechaDespacho == null`.
   - Si `ubicacion` ∈ `{LIMA, PUCALLPA}`, entonces `fechaDespacho` es `timestamp` (igual a `request.time` al despachar) y `grSalidaMalvinas` no está vacío (`size() >= 1`).
6. **Campos inmutables y marcas de tiempo del servidor**: `ownerId`, `createdAt` e `item` son inmutables tras la creación. `createdAt` (al crear) y `updatedAt` (al crear/actualizar) deben igualar `request.time`.
7. **Límites volumétricos**: Todo campo string tiene un límite máximo `.size() <= MAX` y `customProviders` en `/settings` está limitado a máximo 20 elementos.
8. **Privilegios de administrador**: Ningún usuario puede escribir en `/admins/{adminId}` desde el SDK cliente.

## 2. "Dirty Dozen" Payloads (Casos de Rechazo Esperado -> PERMISSION_DENIED)
1. **Unauthenticated read/write**: Crear o listar `/bottles` sin sesión iniciada.
2. **Unverified email spoofing**: Usuario con `email: "aninetorres351@gmail.com"` pero `email_verified: false` intentando listar botellas ajenas.
3. **Identity spoofing on create**: Usuario A creando botella con `ownerId: "usuario-B"`.
4. **Shadow field injection**: Crear botella incluyendo campo fantasma `{ "isAdmin": true }`.
5. **Invalid gas enum**: Crear botella con `descripcionGas: "HELIO"`.
6. **Invalid location enum**: Crear botella con `ubicacion: "CUSCO"`.
7. **Invalid carga state**: Crear botella con `estadoCarga: "MEDIO"`.
8. **Dispatch shortcut without GR Salida**: Actualizar botella de `MALVINAS` a `LIMA` con `grSalidaMalvinas: ""`.
9. **Client-forged timestamp**: Crear botella con `createdAt` distinto a `request.time`.
10. **Immutable ownerId mutation**: Actualizar botella intentando cambiar `ownerId`.
11. **Oversized ID / Poisoning**: Crear botella con ID de documento de 200 caracteres o caracteres inválidos (`../hack`).
12. **Privilege escalation on `/admins`**: Usuario intentando escribir `/admins/{uid}` con `{ "active": true }`.
