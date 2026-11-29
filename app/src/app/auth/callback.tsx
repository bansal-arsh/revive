// Where Google, Apple or Microsoft send people back after signing in
// (revive://auth/callback). Usually the sign-in window catches this itself; if
// the phone opens the app here instead, finish the sign-in and go to Settings.
import { Redirect, useGlobalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { finishSignIn } from '@/lib/backend';

export default function AuthCallback() {
  const c = useTheme();
  const { code, error, error_description } = useGlobalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const [done, setDone] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams();
    if (code) q.set('code', code);
    if (error) q.set('error', error);
    if (error_description) q.set('error_description', error_description);
    finishSignIn('revive://auth/callback?' + q.toString())
      .catch((e) => console.warn('[Revive] sign-in failed', e))
      .finally(() => setDone(true));
  }, [code, error, error_description]);

  if (done) return <Redirect href={'/settings' as never} />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
      <ActivityIndicator color={c.muted} />
    </View>
  );
}
