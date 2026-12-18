import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import Icon, { type IconName } from '@/components/Icon';
import type { Coordinate } from '@/lib/geo';
import type { PlaceKind } from '@/services/interesting';
import { colors } from '@/theme';

export const KIND_ICON: Record<PlaceKind, IconName> = {
  history: 'history',
  art: 'art',
  view: 'view',
  park: 'park',
  water: 'water',
  worship: 'worship',
  market: 'market',
  curious: 'spiral',
  yours: 'yours',
};

type Props = {
  coordinate: Coordinate;
  kind: PlaceKind;
  title: string;
  /** Already passed: greyed out. */
  faded?: boolean;
};

/** A stop on the map: its icon in paper on an ink dot. */
export default function MapPlaceMarker({ coordinate, kind, title, faded }: Props) {
  // Android snapshots custom marker views; let it draw once, then stop
  // re-rendering the bitmap. Apple Maps ignores this.
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(timer);
  }, [faded]);

  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracks} title={title}>
      <View style={[styles.dot, faded && styles.faded]}>
        <Icon name={KIND_ICON[kind]} size={18} color={colors.paper} strokeWidth={2.1} />
      </View>
    </Marker>
  );
}

/** The end of the walk: a flag in paper on a red dot. */
export function MapEndMarker({ coordinate, title }: { coordinate: Coordinate; title: string }) {
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} title={title}>
      <View style={[styles.dot, styles.end]}>
        <Icon name="arrive" size={18} color={colors.paper} strokeWidth={2.2} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.ink,
    borderWidth: 2.5,
    borderColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(0, 0, 0, 0.2)',
  },
  faded: { backgroundColor: colors.passed, boxShadow: 'none' },
  end: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.red },
});
