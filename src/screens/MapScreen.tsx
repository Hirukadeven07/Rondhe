import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import * as Location from 'expo-location';

// Shown until we know where the user is, or if they decline location access.
const FALLBACK_REGION: Region = {
  latitude: 37.3349,
  longitude: -122.009,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

type LocationState =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'ready'; region: Region };

// No `provider` prop: iOS uses Apple Maps (free, no key), Android uses Google Maps.
export default function MapScreen() {
  const [location, setLocation] = useState<LocationState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!cancelled) setLocation({ status: 'denied' });
        return;
      }

      const position = await Location.getCurrentPositionAsync({});
      if (cancelled) return;
      setLocation({
        status: 'ready',
        region: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        },
      });
    })().catch(() => {
      if (!cancelled) setLocation({ status: 'denied' });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (location.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const region = location.status === 'ready' ? location.region : FALLBACK_REGION;

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        showsUserLocation={location.status === 'ready'}
      >
        {location.status === 'ready' && (
          <Marker coordinate={location.region} title="You are here" />
        )}
      </MapView>

      {location.status === 'denied' && (
        <Pressable style={styles.banner} onPress={() => Linking.openSettings()}>
          <Text style={styles.bannerText}>
            Location is off. Tap to allow it in Settings.
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  banner: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 40,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#E8193F',
  },
  bannerText: { color: '#fff', fontWeight: '600', textAlign: 'center' },
});
