import { getApps, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  OperationType,
  PRIMARY_ADMIN_EMAILS,
  UbicacionType,
  UserRole,
  type CreateManagedUserInput,
  type ManagedUserRecord,
} from '../types';
import { auth, db, handleFirestoreError } from './firebase';

const MANAGED_USERS_COLLECTION = 'managedUsers';
const MAX_USERS_QUERY = 200;

export function isPrimaryAdminEmail(
  email: string | null | undefined,
  emailVerified: boolean,
): boolean {
  if (!emailVerified || !email) return false;
  const normalized = email.trim().toLowerCase();
  return PRIMARY_ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === normalized);
}

function getProvisionerAuth() {
  const existing = getApps().find((a) => a.name === 'sepconUserProvisioner');
  const secondaryApp = existing ?? initializeApp(firebaseConfig, 'sepconUserProvisioner');
  return getAuth(secondaryApp);
}

function mapAuthErrorToSpanish(err: unknown, context: 'login' | 'create' | 'password' | 'reset'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'El inicio de sesión con correo y contraseña aún no está habilitado en Firebase Console. Un administrador debe activarlo en Authentication → Sign-in method → Correo electrónico/contraseña.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Ya existe una cuenta registrada con este correo electrónico.';
  }
  if (code === 'auth/invalid-email') {
    return 'El formato del correo electrónico no es válido.';
  }
  if (code === 'auth/weak-password') {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    if (context === 'password') {
      return 'La contraseña actual es incorrecta. Verifica e inténtalo de nuevo.';
    }
    return 'Correo o contraseña incorrectos. Verifica tus credenciales.';
  }
  if (code === 'auth/user-not-found') {
    return 'No se encontró una cuenta registrada con ese correo electrónico.';
  }
  if (code === 'auth/user-disabled') {
    return 'Esta cuenta ha sido deshabilitada en el sistema.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentar.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Por seguridad, vuelve a iniciar sesión antes de cambiar tu contraseña.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Error de conexión. Verifica tu acceso a internet e inténtalo nuevamente.';
  }

  if (context === 'create') {
    return 'No se pudo crear la cuenta de usuario. Verifica los datos e inténtalo de nuevo.';
  }
  if (context === 'password') {
    return 'No se pudo actualizar la contraseña. Inténtalo nuevamente.';
  }
  if (context === 'reset') {
    return 'No se pudo enviar el correo de restablecimiento.';
  }
  return 'No se pudo iniciar sesión. Verifica tu correo y contraseña.';
}

export function getAuthLoginErrorMessage(err: unknown): string {
  return mapAuthErrorToSpanish(err, 'login');
}

export function subscribeManagedUsers(
  onData: (users: ManagedUserRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, MANAGED_USERS_COLLECTION), limit(MAX_USERS_QUERY));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: ManagedUserRecord[] = snapshot.docs.map((snap) => {
        const d = snap.data();
        return {
          uid: snap.id,
          fullName: String(d.fullName ?? ''),
          cargo: String(d.cargo ?? ''),
          sede: (d.sede as UbicacionType) ?? UbicacionType.MALVINAS,
          email: String(d.email ?? ''),
          role: (d.role as UserRole) ?? UserRole.ALMACENERO,
          active: Boolean(d.active),
          authMethod: d.authMethod === 'GOOGLE' ? 'GOOGLE' : 'PASSWORD',
          createdBy: String(d.createdBy ?? ''),
          createdAt: (d.createdAt as Timestamp | null) ?? null,
          updatedAt: (d.updatedAt as Timestamp | null) ?? null,
        };
      });

      list.sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MANAGED_USERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    },
  );
}

export async function getMyManagedProfile(uid: string): Promise<ManagedUserRecord | null> {
  const path = `${MANAGED_USERS_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, MANAGED_USERS_COLLECTION, uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: snap.id,
      fullName: String(d.fullName ?? ''),
      cargo: String(d.cargo ?? ''),
      sede: (d.sede as UbicacionType) ?? UbicacionType.MALVINAS,
      email: String(d.email ?? ''),
      role: (d.role as UserRole) ?? UserRole.ALMACENERO,
      active: Boolean(d.active),
      authMethod: d.authMethod === 'GOOGLE' ? 'GOOGLE' : 'PASSWORD',
      createdBy: String(d.createdBy ?? ''),
      createdAt: (d.createdAt as Timestamp | null) ?? null,
      updatedAt: (d.updatedAt as Timestamp | null) ?? null,
    };
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      return null;
    }
    console.warn('No se pudo obtener perfil de usuario en', path, err);
    return null;
  }
}

export async function provisionManagedUser(
  adminUid: string,
  input: CreateManagedUserInput,
): Promise<void> {
  const fullName = input.fullName.trim().replace(/\s+/g, ' ').slice(0, 100);
  const cargo = input.cargo.trim().replace(/\s+/g, ' ').slice(0, 80);
  const email = input.email.trim().toLowerCase().slice(0, 120);
  const initialPassword = input.initialPassword;

  if (fullName.length < 2) {
    throw new Error('Ingresa un nombre completo válido (mínimo 2 caracteres).');
  }
  if (cargo.length < 2) {
    throw new Error('Ingresa un cargo válido (mínimo 2 caracteres).');
  }
  if (!email.includes('@') || email.length < 5) {
    throw new Error('Ingresa un correo electrónico válido.');
  }
  if (initialPassword.length < 6) {
    throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
  }

  const secondaryAuth = getProvisionerAuth();
  let newUid = '';

  try {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email, initialPassword);
    newUid = credential.user.uid;
    await updateProfile(credential.user, { displayName: fullName }).catch(() => {
      // Non-blocking displayName sync
    });
    await signOut(secondaryAuth);
  } catch (err) {
    await signOut(secondaryAuth).catch(() => undefined);
    throw new Error(mapAuthErrorToSpanish(err, 'create'));
  }

  const path = `${MANAGED_USERS_COLLECTION}/${newUid}`;
  try {
    await setDoc(doc(db, MANAGED_USERS_COLLECTION, newUid), {
      uid: newUid,
      fullName,
      cargo,
      sede: input.sede,
      email,
      role: input.role,
      active: true,
      authMethod: 'PASSWORD',
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateManagedUser(
  uid: string,
  updates: {
    fullName: string;
    cargo: string;
    sede: UbicacionType;
    role: UserRole;
    active: boolean;
  },
): Promise<void> {
  const fullName = updates.fullName.trim().replace(/\s+/g, ' ').slice(0, 100);
  const cargo = updates.cargo.trim().replace(/\s+/g, ' ').slice(0, 80);

  if (fullName.length < 2) {
    throw new Error('El nombre completo debe tener al menos 2 caracteres.');
  }
  if (cargo.length < 2) {
    throw new Error('El cargo debe tener al menos 2 caracteres.');
  }

  const path = `${MANAGED_USERS_COLLECTION}/${uid}`;
  try {
    await updateDoc(doc(db, MANAGED_USERS_COLLECTION, uid), {
      fullName,
      cargo,
      sede: updates.sede,
      role: updates.role,
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function sendUserPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  } catch (err) {
    throw new Error(mapAuthErrorToSpanish(err, 'reset'));
  }
}

export async function changeCurrentUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('No hay una sesión activa con correo electrónico.');
  }
  if (!currentPassword) {
    throw new Error('Ingresa tu contraseña actual.');
  }
  if (newPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  if (currentPassword === newPassword) {
    throw new Error('La nueva contraseña debe ser diferente a la contraseña actual.');
  }

  try {
    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
  } catch (err) {
    throw new Error(mapAuthErrorToSpanish(err, 'password'));
  }
}
