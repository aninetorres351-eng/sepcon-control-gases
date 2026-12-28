import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Pencil,
  Power,
  RefreshCw,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  UBICACION_DISPLAY,
  UBICACION_OPTIONS,
  UbicacionType,
  UserRole,
  type ManagedUserRecord,
} from '../types';
import {
  provisionManagedUser,
  sendUserPasswordReset,
  subscribeManagedUsers,
  updateManagedUser,
} from '../lib/userManagementService';

interface UserManagementViewProps {
  currentAdminUid: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CARGO_SUGGESTIONS = [
  'Operario de Almacén',
  'Jefe de Almacén',
  'Auxiliar de Almacén',
  'Supervisor Logístico',
  'Asistente Administrativo',
];

function generateTemporaryPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  let result = 'Sep';
  const randomValues = new Uint32Array(7);
  crypto.getRandomValues(randomValues);
  for (let i = 0; i < randomValues.length; i += 1) {
    result += chars[randomValues[i] % chars.length];
  }
  return result;
}

export function UserManagementView({
  currentAdminUid,
  onNotify,
}: UserManagementViewProps) {
  const [users, setUsers] = useState<ManagedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [cargo, setCargo] = useState('');
  const [sede, setSede] = useState<UbicacionType>(UbicacionType.MALVINAS);
  const [email, setEmail] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(UserRole.ALMACENERO);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Per-row action state
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    const unsub = subscribeManagedUsers(
      (list) => {
        setUsers(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setLoadError(
          err.message.toLowerCase().includes('permission')
            ? 'No tienes permisos para consultar las cuentas de usuario.'
            : 'No se pudo cargar el listado de usuarios desde Firestore.',
        );
      },
    );
    return unsub;
  }, []);

  const stats = useMemo(() => {
    const active = users.filter((u) => u.active).length;
    const inactive = users.length - active;
    const admins = users.filter((u) => u.role === UserRole.ADMINISTRADOR).length;
    const warehouse = users.filter((u) => u.role === UserRole.ALMACENERO).length;
    return { total: users.length, active, inactive, admins, warehouse };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.cargo.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.sede.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q),
    );
  }, [users, searchTerm]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFullName('');
    setCargo('Operario de Almacén');
    setSede(UbicacionType.MALVINAS);
    setEmail('');
    setInitialPassword('');
    setShowPassword(false);
    setRole(UserRole.ALMACENERO);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (u: ManagedUserRecord) => {
    setEditingUser(u);
    setFullName(u.fullName);
    setCargo(u.cargo);
    setSede(u.sede);
    setEmail(u.email);
    setInitialPassword('');
    setShowPassword(false);
    setRole(u.role);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (editingUser) {
        await updateManagedUser(editingUser.uid, {
          fullName,
          cargo,
          sede,
          role,
          active: editingUser.active,
        });
        onNotify('success', `Cuenta de ${fullName.trim()} actualizada correctamente.`);
      } else {
        await provisionManagedUser(currentAdminUid, {
          fullName,
          cargo,
          sede,
          email,
          initialPassword,
          role,
        });
        onNotify('success', `Usuario ${fullName.trim()} (${email.trim()}) creado correctamente.`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (u: ManagedUserRecord) => {
    setBusyUid(u.uid);
    try {
      const nextActive = !u.active;
      await updateManagedUser(u.uid, {
        fullName: u.fullName,
        cargo: u.cargo,
        sede: u.sede,
        role: u.role,
        active: nextActive,
      });
      onNotify(
        'success',
        nextActive
          ? `Cuenta de ${u.fullName} activada.`
          : `Cuenta de ${u.fullName} desactivada. Se bloqueará su acceso al inventario.`,
      );
    } catch {
      onNotify('error', 'No se pudo cambiar el estado de la cuenta.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleResetPassword = async (u: ManagedUserRecord) => {
    setBusyUid(u.uid);
    try {
      await sendUserPasswordReset(u.email);
      onNotify(
        'success',
        `Se envió un enlace para restablecer la contraseña a ${u.email}.`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'No se pudo enviar el correo de restablecimiento.',
      );
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header summary strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-950 text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-blue-950">Gestión de Cuentas de Usuario</h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Crea y administra accesos de almaceneros y administradores para Malvinas, Lima y
              Pucallpa. Las cuentas desactivadas pierden acceso al inventario en tiempo real.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Crear nuevo usuario
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-slate-100 border border-slate-700/30 border-t-4 border-t-slate-700 rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
            Total Cuentas
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {stats.total}
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-600/30 border-t-4 border-t-emerald-600 rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
            Activos
          </div>
          <div className="text-2xl font-extrabold text-emerald-950 tabular-nums mt-1">
            {stats.active}
          </div>
        </div>
        <div className="bg-red-50 border border-red-600/30 border-t-4 border-t-red-600 rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-red-800">
            Desactivados
          </div>
          <div className="text-2xl font-extrabold text-red-950 tabular-nums mt-1">
            {stats.inactive}
          </div>
        </div>
        <div className="bg-sky-50 border border-sky-600/30 border-t-4 border-t-sky-600 rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-sky-900">
            Administradores
          </div>
          <div className="text-2xl font-extrabold text-sky-950 tabular-nums mt-1">
            {stats.admins}
          </div>
        </div>
        <div className="bg-orange-50 border border-orange-500/30 border-t-4 border-t-orange-500 rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-orange-900">
            Almaceneros
          </div>
          <div className="text-2xl font-extrabold text-orange-950 tabular-nums mt-1">
            {stats.warehouse}
          </div>
        </div>
      </div>

      {/* Info banner */}
      <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-2.5 text-xs text-sky-950">
        <Shield className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Al crear un usuario se registra su cuenta en Firebase Authentication sin cerrar tu sesión
          de administrador. Las contraseñas nunca se guardan en la base de datos. Cada usuario podrá
          cambiar su clave desde el botón <strong>Cambiar Contraseña</strong> en el menú lateral.
        </p>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Search bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, cargo, correo, sede o rol..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-950/15 focus:border-blue-950"
          />
        </div>
      </div>

      {/* Users table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-blue-950">
              {users.length === 0
                ? 'Aún no hay usuarios adicionales registrados'
                : 'No se encontraron usuarios con ese criterio'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {users.length === 0
                ? 'Crea la primera cuenta para tu equipo de almacén.'
                : 'Prueba limpiando el campo de búsqueda.'}
            </p>
            {users.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Crear primer usuario
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-blue-950 text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4 font-bold whitespace-nowrap">Nombre completo</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Cargo</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Correo / Usuario</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap bg-orange-500/25 text-orange-100">
                    Sede
                  </th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Rol</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap bg-sky-500/25 text-sky-100">
                    Estado
                  </th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap text-center">Método</th>
                  <th className="py-3 px-4 font-bold whitespace-nowrap text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((u) => {
                  const isBusy = busyUid === u.uid;
                  const locStyle = UBICACION_DISPLAY[u.sede] ?? UBICACION_DISPLAY[UbicacionType.MALVINAS];
                  return (
                    <tr
                      key={u.uid}
                      className={u.active ? 'hover:bg-slate-50/80' : 'bg-red-50/35 hover:bg-red-50/60'}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                        {u.fullName}
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{u.cargo}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${locStyle.badgeClass}`}
                        >
                          {u.sede}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                            u.role === UserRole.ADMINISTRADOR
                              ? 'bg-indigo-50 text-indigo-900 border-indigo-400'
                              : 'bg-slate-100 text-slate-800 border-slate-300'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${
                            u.active
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-500/70'
                              : 'bg-red-50 text-red-800 border-red-500/70'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.active ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                          {u.active ? 'ACTIVO' : 'DESACTIVADO'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {u.authMethod === 'GOOGLE' ? 'GOOGLE' : 'CORREO'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(u)}
                            title="Editar datos de usuario"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleActive(u)}
                            title={u.active ? 'Desactivar usuario' : 'Activar usuario'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold disabled:opacity-50 cursor-pointer ${
                              u.active
                                ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Power className="w-3 h-3" />
                            )}
                            {u.active ? 'Desactivar' : 'Activar'}
                          </button>
                          {u.authMethod === 'PASSWORD' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResetPassword(u)}
                              title="Enviar correo de restablecimiento de contraseña"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              <Mail className="w-3 h-3" />
                              Restablecer
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="bg-blue-950 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-4 h-4" />
                <h3 id="user-modal-title" className="text-sm font-bold">
                  {editingUser ? 'Editar Usuario' : 'Crear Nuevo Usuario'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar"
                className="p-1 text-white/75 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitForm(e)} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="um-fullname"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Nombre completo *
                  </label>
                  <input
                    id="um-fullname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza Quispe"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-950/15 focus:border-blue-950"
                  />
                </div>

                <div>
                  <label
                    htmlFor="um-cargo"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Cargo *
                  </label>
                  <input
                    id="um-cargo"
                    type="text"
                    list="sepcon-cargo-suggestions"
                    required
                    minLength={2}
                    maxLength={80}
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    placeholder="Ej. Operario de Almacén"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-950/15 focus:border-blue-950"
                  />
                  <datalist id="sepcon-cargo-suggestions">
                    {CARGO_SUGGESTIONS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="um-sede"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Sede *
                  </label>
                  <select
                    id="um-sede"
                    value={sede}
                    onChange={(e) => setSede(e.target.value as UbicacionType)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-950"
                  >
                    {UBICACION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="um-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Correo electrónico / Usuario *
                  </label>
                  <input
                    id="um-email"
                    type="email"
                    required
                    disabled={Boolean(editingUser)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@sepcon.net"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-950/15 focus:border-blue-950 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                {!editingUser && (
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="um-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Contraseña inicial *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setInitialPassword(generateTemporaryPassword());
                          setShowPassword(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-900 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Generar segura
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="um-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={initialPassword}
                        onChange={(e) => setInitialPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full pl-3 pr-9 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-950/15 focus:border-blue-950"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label
                    htmlFor="um-role"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Rol de acceso *
                  </label>
                  <select
                    id="um-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-950"
                  >
                    <option value={UserRole.ALMACENERO}>
                      Almacenero (registro, consulta y despachos)
                    </option>
                    <option value={UserRole.ADMINISTRADOR}>
                      Administrador (control total del inventario)
                    </option>
                  </select>
                </div>
              </div>

              {editingUser && (
                <div className="flex items-center gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Para cambiar la contraseña de este usuario, usa el botón{' '}
                    <strong>Restablecer</strong> en la tabla.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-950 text-white text-xs font-bold hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingUser ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
