import { useCallback, useEffect, useState } from 'react';
import { WorkspaceContext } from './workspace';

const TARGET_ROLE_KEY = 'career_quest_target_role';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [targetRole, setTargetRoleState] = useState(() => (
    localStorage.getItem(TARGET_ROLE_KEY) || ''
  ));

  const setTargetRole = useCallback((role: string) => {
    const cleaned = role.trim();
    setTargetRoleState(cleaned);
    if (cleaned) {
      localStorage.setItem(TARGET_ROLE_KEY, cleaned);
    } else {
      localStorage.removeItem(TARGET_ROLE_KEY);
    }
  }, []);

  useEffect(() => {
    const syncRole = (event: StorageEvent) => {
      if (event.key === TARGET_ROLE_KEY) {
        setTargetRoleState(event.newValue || '');
      }
    };
    window.addEventListener('storage', syncRole);
    return () => window.removeEventListener('storage', syncRole);
  }, []);

  return (
    <WorkspaceContext.Provider value={{ targetRole, setTargetRole }}>
      {children}
    </WorkspaceContext.Provider>
  );
}
