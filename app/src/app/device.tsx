// The add / edit device screen, opened from My Drawer (the "+" button or a device's Edit).
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';

import { Icon } from '@/components/art';
import { DeviceForm } from '@/components/device-form';
import { toast } from '@/components/sheet';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { commit, findDevice, resetAi, resetForm, S, useStore } from '@/lib/store';

export default function DeviceScreen() {
  const c = useTheme();
  const { L } = useLang();
  const store = useStore();
  const { a } = useLocalSearchParams<{ a?: string }>();
  const d = store.editId ? findDevice(store.editId) : null;

  // Closing an edit drops the changes, like the website's Cancel. Closing a new
  // device keeps what was typed, so it is still there next time.
  const close = () => {
    if (S.editId) {
      S.editId = null;
      resetAi();
      resetForm();
      commit();
    }
    router.back();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: d ? L('Editar ', 'Edit ') + d.id : L('Agregar un aparato', 'Add a device'),
          headerLeft: () => (
            // Between the screen edge and the title, a little nearer the edge.
            <Pressable accessibilityRole="button" accessibilityLabel={L('Cancelar', 'Cancel')} hitSlop={12} onPress={close} style={{ marginLeft: 14, marginRight: 22 }}>
              <Icon name="close" color={c.navink} size={24} />
            </Pressable>
          ),
        }}
      />
      <DeviceForm
        startStep={a === 'camera' ? 2 : 1}
        onDone={(id) => {
          toast(d ? L('Cambios guardados', 'Changes saved') : L('Agregado al cajón: ', 'Added to drawer: ') + id);
          router.back();
        }}
      />
    </>
  );
}
