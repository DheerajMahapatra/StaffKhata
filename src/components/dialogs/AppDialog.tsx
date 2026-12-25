import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTheme } from '@/theme';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Txt } from '@/components/ui/Txt';

interface AppDialogProps {
  title: string;
  subtitle?: string;
  icon?: string;
  iconColor?: string;
  iconBackground?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Shared dialog frame: centered card on wide layouts, bottom sheet on phones.
 * Includes backdrop press-to-close, keyboard avoidance and a scrollable body.
 */
export function AppDialog({
  title,
  subtitle,
  icon,
  iconColor,
  iconBackground,
  onClose,
  children,
  footer,
}: AppDialogProps) {
  const theme = useTheme();
  const c = theme.colors;
  const { width, height } = useWindowDimensions();
  const wide = width >= 700;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={[
          styles.root,
          { justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
        />
        <View
          style={[
            styles.sheet,
            wide
              ? {
                  width: Math.min(540, width - 64),
                  maxHeight: Math.min(height - 96, 780),
                  borderRadius: 26,
                }
              : {
                  width: '100%',
                  maxHeight: '93%',
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 28,
                },
            { backgroundColor: c.surface, borderColor: c.outline },
          ]}
        >
          {!wide ? <View style={[styles.handle, { backgroundColor: c.outlineVariant }]} /> : null}

          <View style={[styles.header, { borderBottomColor: c.outline }]}>
            {icon ? (
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: iconBackground ?? c.primaryContainer },
                ]}
              >
                <Icon name={icon} size={22} color={iconColor ?? c.primary} />
              </View>
            ) : null}
            <View style={styles.headerText}>
              <Txt variant="titleLarge" accessibilityRole="header" numberOfLines={2}>
                {title}
              </Txt>
              {subtitle ? (
                <Txt variant="bodySmall" color={c.onSurfaceVariant} style={styles.subtitle}>
                  {subtitle}
                </Txt>
              ) : null}
            </View>
            <IconButton
              icon="close"
              accessibilityLabel="Close dialog"
              onPress={onClose}
              size={48}
              color={c.onSurfaceVariant}
            />
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {footer ? (
            <View style={[styles.footer, { borderTopColor: c.outline, backgroundColor: c.surface }]}>
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  sheet: {
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 24,
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 9,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    paddingVertical: 2,
  },
  subtitle: {
    marginTop: 2,
  },
  scroll: {
    flexGrow: 0,
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
