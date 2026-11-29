// The scrolling screen every tab uses, with sections it can jump to (like the
// website's #how or #camera links) and an optional floating button.
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { Fonts, Gutter, MaxWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang, type Lang } from '@/lib/i18n';

export type Tab = '/' | '/drawer' | '/chat' | '/dashboard' | '/fixes' | '/account';

// Cast: the generated route types only refresh when the dev server runs.
export const go = (path: Tab | '/device', params?: Record<string, string>) => router.navigate({ pathname: path as never, params });

// ES / EN, used in the screen headers and in Account settings.
export function LangSwitch({ onDark = true, style }: { onDark?: boolean; style?: object }) {
  const c = useTheme();
  const { lang, setLang } = useLang();
  const ink = onDark ? c.navink : c.ink;
  const bg = onDark ? c.navbg : c.surface;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Idioma / Language" style={[styles.lang, { borderColor: ink + '66' }, style]}>
      {(['es', 'en'] as Lang[]).map((l) => (
        <Pressable
          key={l}
          accessibilityRole="button"
          accessibilityState={{ selected: lang === l }}
          onPress={() => setLang(l)}
          style={[styles.langBtn, lang === l && { backgroundColor: ink }]}>
          <Text style={{ fontFamily: Fonts.mono500, fontSize: 12.8, color: lang === l ? bg : ink }}>{l.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------------- scrolling page ----------------
type PageApi = {
  register: (name: string, y: number) => void;
  scrollTo: (name: string, where?: 'start' | 'center') => boolean;
  content: React.RefObject<ComponentRef<typeof View> | null>;
};
const PageContext = createContext<PageApi | null>(null);
export const usePage = () => useContext(PageContext)!;

// A section the page can scroll to by name, like an element with an id on the website.
export function Anchor({ name, children, style }: { name: string; children: ReactNode; style?: object }) {
  const page = usePage();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const onLayout = (_e: LayoutChangeEvent) => {
    const content = page.content.current;
    if (!ref.current || !content) return;
    ref.current.measureLayout(content, (_x: number, y: number) => page.register(name, y), () => {});
  };
  return (
    <View ref={ref} onLayout={onLayout} style={style} collapsable={false}>
      {children}
    </View>
  );
}

// `overlay` sits above the scrolling content, e.g. a floating action button.
export function Page({ children, anchor, overlay, padTop = 20 }: { children: ReactNode; anchor?: string; overlay?: ReactNode; padTop?: number }) {
  const c = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const positions = useRef<Record<string, number>>({});
  const pending = useRef<string | undefined>(anchor);
  const height = useRef(0);

  const scrollTo = useCallback((name: string, where: 'start' | 'center' = 'start') => {
    const y = positions.current[name];
    if (y == null) return false;
    const target = where === 'center' ? y - height.current / 3 : y - 12;
    scroll.current?.scrollTo({ y: Math.max(0, target), animated: true });
    return true;
  }, []);

  const register = useCallback(
    (name: string, y: number) => {
      positions.current[name] = y;
      if (pending.current === name) {
        pending.current = undefined;
        setTimeout(() => scrollTo(name), 50);
      }
    },
    [scrollTo],
  );

  useEffect(() => {
    pending.current = anchor;
    if (anchor && positions.current[anchor] != null) {
      pending.current = undefined;
      scrollTo(anchor);
    }
  }, [anchor, scrollTo]);

  return (
    <PageContext.Provider value={{ register, scrollTo, content }}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          onLayout={(e) => (height.current = e.nativeEvent.layout.height)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets>
          <View ref={content} collapsable={false} style={[styles.page, { paddingTop: padTop, paddingBottom: overlay ? 104 : 40 }]}>
            {children}
          </View>
        </ScrollView>
        {overlay}
      </View>
    </PageContext.Provider>
  );
}

// A group of content with a top border (the website's section.band, tightened for phones).
export function Band({ children, style }: { children: ReactNode; style?: object }) {
  const c = useTheme();
  return <View style={[{ paddingVertical: 32, borderTopWidth: 1, borderTopColor: c.line }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  lang: { flexDirection: 'row', borderWidth: 1, borderRadius: Radius.pill, overflow: 'hidden' },
  langBtn: { paddingVertical: 5, paddingHorizontal: 10 },
  page: { paddingHorizontal: Gutter, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' },
});
