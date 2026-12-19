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
  curious: 'sparkle',
  yours: 'yours',
};

type Props = {
  coordinate: Coordinate;
  kind: PlaceKind;
  title: string;
  /** Already passed: grey, without the red. */
  faded?: boolean;
};

/** A stop on the map: its icon in paper, with one detail in red, on an ink square. */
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
      <View style={[styles.square, faded && styles.faded]}>
        <Icon name={KIND_ICON[kind]} size={19} color={colors.paper} strokeWidth={2} accent={faded ? undefined : colors.red} />
      </View>
    </Marker>
  );
}

/** The end of the walk: a flag in paper on a red square. */
export function MapEndMarker({ coordinate, title }: { coordinate: Coordinate; title: string }) {
  return (
    <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} title={title}>
      <View style={[styles.square, styles.end]}>
        <Icon name="arrive" size={18} color={colors.paper} strokeWidth={2.2} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  square: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.ink,
    borderWidth: 2.5,
    borderColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(0, 0, 0, 0.2)',
  },
  faded: { backgroundColor: colors.passed, boxShadow: 'none' },
  end: { backgroundColor: colors.red },
});
