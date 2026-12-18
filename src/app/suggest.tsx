import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import HandButton from '@/components/HandButton';
import HandText from '@/components/HandText';
import Icon from '@/components/Icon';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { regionAround } from '@/lib/core';
import { FALLBACK_REGION, type Coordinate } from '@/lib/geo';
import { searchPlaces } from '@/services/places';
import { addSuggestion } from '@/services/suggestions';
import { colors, type } from '@/theme';

const PIN_REGION_DELTA = 0.004;

export default function SuggestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const location = useCurrentLocation();

  const [what, setWhat] = useState('');
  const [why, setWhy] = useState('');
  const [where, setWhere] = useState('');
  const [pin, setPin] = useState<Coordinate | null>(null);
  const [street, setStreet] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const moved = useRef(false);

  // Defaults to where you're standing, until you say otherwise.
  useEffect(() => {
    if (location.coordinate && !moved.current) {
      setPin(location.coordinate);
      map.current?.animateToRegion(regionAround(location.coordinate, PIN_REGION_DELTA), 400);
    }
  }, [location.coordinate]);

  // Name the street under the pin.
  useEffect(() => {
    if (!pin) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      Location.reverseGeocodeAsync(pin)
        .then(([address]) => {
          if (cancelled) return;
          const name = address?.street ?? address?.name ?? address?.district ?? null;
          setStreet(name ? name.toLowerCase() : null);
        })
        .catch(() => !cancelled && setStreet(null));
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pin]);

  // A typed address moves the pin.
  useEffect(() => {
    const text = where.trim();
    if (text.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(text, location.coordinate, controller.signal)
        .then(([place]) => {
          if (!place || controller.signal.aborted) return;
          moved.current = true;
          setPin(place);
          map.current?.animateToRegion(regionAround(place, PIN_REGION_DELTA), 400);
        })
        .catch(() => {});
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [where, location.coordinate]);

  const onRegionChangeComplete = (region: Region, details?: { isGesture?: boolean }) => {
    if (details?.isGesture) moved.current = true;
    if (moved.current || !location.coordinate) setPin({ latitude: region.latitude, longitude: region.longitude });
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('no camera', 'allow camera access in settings to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const ready = what.trim().length > 0 && why.trim().length > 0 && pin !== null && !sending;

  const send = async () => {
    if (!ready || !pin) return;
    setSending(true);
    try {
      await addSuggestion({
        latitude: pin.latitude,
        longitude: pin.longitude,
        what: what.trim(),
        why: why.trim(),
        where: where.trim() || street || undefined,
        photo: photo ?? undefined,
      });
      Alert.alert('thank you.', "it's on the map now. walks that pass nearby will take you there.", [
        { text: 'ok', onPress: () => router.back() },
      ]);
    } catch (error) {
      console.warn(error);
      Alert.alert("couldn't save that", 'please try again.');
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <HandText size={32} weight={8}>
            suggest a place
          </HandText>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
            <Text style={styles.cancel}>cancel</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>what is it?</Text>
        <TextInput
          style={styles.input}
          value={what}
          onChangeText={setWhat}
          selectionColor={colors.blue}
          accessibilityLabel="what is it?"
          returnKeyType="next"
        />

        <Text style={styles.label}>why is it interesting?</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={why}
          onChangeText={setWhy}
          multiline
          selectionColor={colors.blue}
          accessibilityLabel="why is it interesting?"
        />
        <Text style={styles.hint}>
          this is the important bit. not &quot;a nice building&quot;. &quot;the windows are blacked out because
          it&apos;s a subway vent.&quot;
        </Text>

        <Text style={styles.label}>where?</Text>
        <TextInput
          style={styles.input}
          value={where}
          onChangeText={setWhere}
          selectionColor={colors.blue}
          accessibilityLabel="where?"
          autoCorrect={false}
        />
        <Text style={styles.hint}>{street ?? ' '}</Text>

        <View style={styles.mapBox}>
          <MapView
            ref={map}
            style={StyleSheet.absoluteFill}
            initialRegion={regionAround(FALLBACK_REGION, PIN_REGION_DELTA)}
            showsCompass={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            onRegionChangeComplete={onRegionChangeComplete}
            onPress={(e) => {
              moved.current = true;
              map.current?.animateToRegion(regionAround(e.nativeEvent.coordinate, PIN_REGION_DELTA), 300);
            }}
          />
          <View style={styles.pin}>
            <Icon name="pin" size={54} color={colors.blue} strokeWidth={2} />
          </View>
        </View>
        <Text style={styles.hint}>
          defaults to where you&apos;re standing. type an address above, or tap the map, if it&apos;s somewhere else.
        </Text>

        <Text style={styles.label}>a photo, if you have one (it really helps)</Text>
        {photo ? (
          <View style={styles.photoRow}>
            <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel="your photo" />
            <Pressable onPress={() => setPhoto(null)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>remove</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.links}>
            <Pressable onPress={takePhoto} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>take a photo</Text>
            </Pressable>
            <Pressable onPress={choosePhoto} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>choose one</Text>
            </Pressable>
          </View>
        )}

        <HandButton
          label={sending ? 'sending...' : 'send it in'}
          onPress={send}
          disabled={!ready}
          seed={5}
          style={styles.send}
          accessibilityHint="saves the place so walks can pass it"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  cancel: { fontSize: 18, color: colors.muted },
  label: { ...type.label, marginTop: 28 },
  input: {
    fontSize: 17,
    color: colors.ink,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.line,
    paddingVertical: 14,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  hint: { ...type.hint, marginTop: 10 },
  mapBox: { height: 220, borderRadius: 10, overflow: 'hidden', marginTop: 12 },
  pin: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -27,
    marginTop: -50,
    pointerEvents: 'none',
  },
  links: { flexDirection: 'row', gap: 28, marginTop: 16 },
  link: { fontSize: 18, color: colors.ink, textDecorationLine: 'underline' },
  photoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginTop: 16 },
  photo: { width: 120, height: 90, borderRadius: 8 },
  send: { marginTop: 36 },
});
