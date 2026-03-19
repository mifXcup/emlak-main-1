import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../theme';

const c = theme.colors.stitch;

export default function LandlordRequests() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[s.container, { paddingTop: insets.top + 24 }]}>
      <View style={s.iconWrap}>
        <MaterialIcons name="list-alt" size={64} color={c.primary} style={{ opacity: 0.3 }} />
      </View>
      <Text style={s.title}>Talepler</Text>
      <Text style={s.sub}>Bu ekran yakında hazır olacak.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.bgLight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconWrap: { marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: c.textBrown },
  sub: { fontSize: 14, color: c.textMuted },
});
