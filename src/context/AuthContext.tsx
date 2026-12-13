import React, { createContext, useContext, useState, useEffect } from 'react';

export interface LocalUser {
  id: string;
  aud: string;
  role: string;
  email: string;
  created_at: string;
  app_metadata: { provider: string };
  user_metadata: {
    full_name: string;
    student_level: string;
    avatar_url: string;
  };
}

export interface UserProfile {
  fullName: string;
  email: string;
  studentLevel: string;
  avatarUrl?: string;
}

interface LocalAccountRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  studentLevel: string;
  avatarUrl: string;
  createdAt: string;
}

const LOCAL_USERS_KEY = 'mindstream_local_users';
const LOCAL_SESSION_KEY = 'mindstream_local_session';

const DEMO_ACCOUNT_ID = 'demo-workspace-user';
const DEMO_ACCOUNT_EMAIL = 'demo@mindstream.edu';
const DEMO_ACCOUNT_NAME = 'Alex Rivera';
const DEMO_ACCOUNT_LEVEL = 'Undergraduate (Senior)';

const hashPassword = async (password: string): Promise<string> => {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(`mindstream:${password}`);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback if subtle crypto is unavailable
  }
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `fb-${hash}`;
};

const getLocalUsers = (): LocalAccountRecord[] => {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLocalUsers = (users: LocalAccountRecord[]) => {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
};

const readStoredSession = (): LocalAccountRecord | null => {
  try {
    const raw =
      localStorage.getItem(LOCAL_SESSION_KEY) ||
      sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalAccountRecord;
    return parsed?.id && parsed?.email ? parsed : null;
  } catch {
    return null;
  }
};

const writeStoredSession = (account: LocalAccountRecord, rememberMe = true) => {
  const serialized = JSON.stringify(account);
  if (rememberMe) {
    localStorage.setItem(LOCAL_SESSION_KEY, serialized);
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
  } else {
    sessionStorage.setItem(LOCAL_SESSION_KEY, serialized);
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }
};

const clearStoredSession = () => {
  localStorage.removeItem(LOCAL_SESSION_KEY);
  sessionStorage.removeItem(LOCAL_SESSION_KEY);
};

const buildLocalUserObject = (account: LocalAccountRecord): LocalUser => {
  return {
    id: account.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: account.email,
    created_at: account.createdAt,
    app_metadata: { provider: 'local' },
    user_metadata: {
      full_name: account.fullName,
      student_level: account.studentLevel,
      avatar_url: account.avatarUrl,
    },
  };
};

interface AuthContextType {
  user: LocalUser | null;
  profile: UserProfile | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, studentLevel: string) => Promise<any>;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<any>;
  signInAsDemo: () => Promise<any>;
  signInWithGoogle: () => Promise<any>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<any>;
  updateProfile: (updated: Partial<UserProfile>) => Promise<any>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LocalUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const savedAccount = readStoredSession();
      if (savedAccount) {
        const localUser = buildLocalUserObject(savedAccount);
        setUser(localUser);
        setProfile({
          fullName: savedAccount.fullName,
          email: savedAccount.email,
          studentLevel: savedAccount.studentLevel,
          avatarUrl: savedAccount.avatarUrl,
        });
      }
    } catch (err) {
      console.warn('Failed to restore local session:', err);
      clearStoredSession();
    } finally {
      setLoading(false);
    }
  }, []);

  // Local Email Sign Up
  const signUp = async (email: string, password: string, fullName: string, studentLevel: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const avatarUrl = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(fullName || normalizedEmail)}`;

    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const existingUsers = getLocalUsers();
    if (existingUsers.some((u) => u.email === normalizedEmail)) {
      throw new Error('An account with this email already exists. Please sign in.');
    }

    const passwordHash = await hashPassword(password);
    const newAccount: LocalAccountRecord = {
      id: crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}`,
      email: normalizedEmail,
      passwordHash,
      fullName: fullName.trim(),
      studentLevel,
      avatarUrl,
      createdAt: new Date().toISOString(),
    };
    saveLocalUsers([...existingUsers, newAccount]);
    return { user: buildLocalUserObject(newAccount), session: null };
  };

  // Local Email Login
  const signIn = async (email: string, password: string, rememberMe = true) => {
    const normalizedEmail = email.trim().toLowerCase();
    const users = getLocalUsers();
    const account = users.find((u) => u.email === normalizedEmail);
    if (!account) {
      throw new Error('No local account found for this email. Create an account or use Competition Demo.');
    }
    const passwordHash = await hashPassword(password);
    if (account.passwordHash !== passwordHash) {
      throw new Error('Incorrect password. Please try again.');
    }

    const localUser = buildLocalUserObject(account);
    writeStoredSession(account, rememberMe);
    setUser(localUser);
    setProfile({
      fullName: account.fullName,
      email: account.email,
      studentLevel: account.studentLevel,
      avatarUrl: account.avatarUrl,
    });
    return { user: localUser, session: { user: localUser } };
  };

  // One-click Competition Demo Workspace Sign In (100% local)
  const signInAsDemo = async () => {
    const users = getLocalUsers();
    let demoAccount = users.find((u) => u.id === DEMO_ACCOUNT_ID || u.email === DEMO_ACCOUNT_EMAIL);

    if (!demoAccount) {
      const demoHash = await hashPassword('mindstream-demo');
      demoAccount = {
        id: DEMO_ACCOUNT_ID,
        email: DEMO_ACCOUNT_EMAIL,
        passwordHash: demoHash,
        fullName: DEMO_ACCOUNT_NAME,
        studentLevel: DEMO_ACCOUNT_LEVEL,
        avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(DEMO_ACCOUNT_NAME)}`,
        createdAt: new Date().toISOString(),
      };
      saveLocalUsers([...users, demoAccount]);
    }

    const localUser = buildLocalUserObject(demoAccount);
    writeStoredSession(demoAccount, true);
    setUser(localUser);
    setProfile({
      fullName: demoAccount.fullName,
      email: demoAccount.email,
      studentLevel: demoAccount.studentLevel,
      avatarUrl: demoAccount.avatarUrl,
    });
    return { user: localUser, session: { user: localUser } };
  };

  // External OAuth disabled in self-contained competition demo mode
  const signInWithGoogle = async () => {
    throw new Error('External OAuth is disabled in Competition Demo mode. Use One-Click Demo or a local account.');
  };

  // Local Sign Out
  const signOut = async () => {
    clearStoredSession();
    setUser(null);
    setProfile(null);
  };

  // Password reset unavailable locally
  const resetPassword = async (_email: string) => {
    throw new Error('Email password reset is disabled in local demo mode. Create a new local account or enter Competition Demo.');
  };

  // Update Local Profile
  const updateProfile = async (updated: Partial<UserProfile>) => {
    if (!user) return;

    const users = getLocalUsers();
    const nextFullName = updated.fullName || profile?.fullName || 'Student';
    const nextStudentLevel = updated.studentLevel || profile?.studentLevel || 'Undergraduate (Senior)';
    const nextAvatarUrl = updated.avatarUrl || profile?.avatarUrl || '';

    const existsInUsers = users.some((u) => u.id === user.id);
    const updatedUsers = existsInUsers
      ? users.map((u) =>
          u.id === user.id
            ? { ...u, fullName: nextFullName, studentLevel: nextStudentLevel, avatarUrl: nextAvatarUrl }
            : u
        )
      : [
          ...users,
          {
            id: user.id,
            email: profile?.email || user.email,
            passwordHash: '',
            fullName: nextFullName,
            studentLevel: nextStudentLevel,
            avatarUrl: nextAvatarUrl,
            createdAt: user.created_at || new Date().toISOString(),
          },
        ];

    saveLocalUsers(updatedUsers);
    const currentAccount = updatedUsers.find((u) => u.id === user.id);
    if (currentAccount) {
      const hasPersistentSession = Boolean(localStorage.getItem(LOCAL_SESSION_KEY));
      writeStoredSession(currentAccount, hasPersistentSession || !sessionStorage.getItem(LOCAL_SESSION_KEY));
      setUser(buildLocalUserObject(currentAccount));
    }

    setProfile({
      fullName: nextFullName,
      email: profile?.email || user.email || '',
      studentLevel: nextStudentLevel,
      avatarUrl: nextAvatarUrl,
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signUp,
        signIn,
        signInAsDemo,
        signInWithGoogle,
        signOut,
        resetPassword,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
