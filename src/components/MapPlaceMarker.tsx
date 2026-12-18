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
  faded?: boolean;
};

/** A stop on the map: its hand-drawn icon, in blue. */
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
      <View style={[styles.badge, faded && styles.faded]}>
        <Icon name={KIND_ICON[kind]} size={30} color={colors.blue} strokeWidth={1.9} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  badge: { padding: 3, borderRadius: 20, backgroundColor: 'rgba(253, 251, 240, 0.7)' },
  faded: { opacity: 0.4 },
});
