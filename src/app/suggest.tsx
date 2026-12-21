import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputInstance,
} from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WORDMARK_INK } from '@/brand/wordmark';
import Icon from '@/components/Icon';
import InkButton from '@/components/InkButton';
import SuggestThanks from '@/components/SuggestThanks';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { useKeyboardOverlap } from '@/hooks/useKeyboardOverlap';
import { useKeyboardShown } from '@/hooks/useKeyboardShown';
import { regionAround } from '@/lib/core';
import { FALLBACK_REGION, type Coordinate } from '@/lib/geo';
import { LAST_STEP, SUGGEST_STEPS, SUGGEST_TRAITS, canLeaveStep, toggleTrait } from '@/lib/suggestSteps';
import { searchPlaces } from '@/services/places';
import { addSuggestion } from '@/services/suggestions';
import { colors } from '@/theme';

const PIN_REGION_DELTA = 0.004;
/** How long one question takes to slide over to the next. */
const STEP_MS = 520;
const native = Platform.OS !== 'web';

type Saved = { what: string; street: string | null; coordinate: Coordinate };

/** Suggest a place, one question at a time: what it is, why it's worth it, where, and a photo. */
export default function SuggestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const keyboardShown = useKeyboardShown();
  // On iOS this screen is a sheet that starts below the top of the screen,
  // which KeyboardAvoidingView cannot see, so the keyboard covered "next".
  // The sheet reaches the bottom, so iOS leaves room for the whole keyboard.
  const keyboardRoom = useKeyboardOverlap();
  const location = useCurrentLocation();
  const map = useRef<MapView>(null);
  const whatInput = useRef<TextInputInstance>(null);
  const whyInput = useRef<TextInputInstance>(null);

  const [step, setStep] = useState(0);
  const [pageWidth, setPageWidth] = useState(window.width);
  const [anim] = useState(() => ({
    slide: new Animated.Value(0),
    lift: new Animated.Value(0),
    photo: new Animated.Value(1),
  }));

  const [what, setWhat] = useState('');
  const [why, setWhy] = useState('');
  const [traits, setTraits] = useState<string[]>([]);
  const [where, setWhere] = useState('');
  const [pin, setPin] = useState<Coordinate | null>(null);
  /** The street name found for a pin, kept with the pin it belongs to. */
  const [address, setAddress] = useState<{ pin: Coordinate; street: string | null } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  // Handlers only: whether the pin has left where you're standing, and whether the map is being dragged.
  const moved = useRef(false);
  const dragging = useRef(false);

  // Defaults to where you're standing, until you say otherwise. The camera
  // moves once the map is ready: Apple Maps ignores a move before that.
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    if (location.coordinate && !moved.current) setPin(location.coordinate);
  }, [location.coordinate]);
  useEffect(() => {
    if (mapReady && location.coordinate && !moved.current) {
      map.current?.animateToRegion(regionAround(location.coordinate, PIN_REGION_DELTA), 400);
    }
  }, [mapReady, location.coordinate]);

  // Name the street under the pin.
  useEffect(() => {
    if (!pin) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      Location.reverseGeocodeAsync(pin)
        .then(([found]) => {
          if (cancelled) return;
          const name = found?.street ?? found?.name ?? found?.district ?? null;
          setAddress({ pin, street: name ? name.toLowerCase() : null });
        })
        .catch(() => !cancelled && setAddress({ pin, street: null }));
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

  const goTo = (next: number) => {
    setStep(next);
    if (next >= 2) Keyboard.dismiss();
    Animated.timing(anim.slide, {
      toValue: next,
      duration: STEP_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: native,
    }).start(({ finished }) => {
      if (!finished) return;
      // Focus once the slide has settled, so the keyboard doesn't push the page while it moves.
      if (next === 0) whatInput.current?.focus();
      if (next === 1) whyInput.current?.focus();
    });
  };

  // Android's back button goes back a question before it leaves the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saved || step === 0) return false;
      goTo(step - 1);
      return true;
    });
    return () => sub.remove();
  });

  const onRegionChange = (_: Region, details?: { isGesture?: boolean }) => {
    if (!details?.isGesture || dragging.current) return;
    dragging.current = true;
    moved.current = true;
    Animated.timing(anim.lift, { toValue: 1, duration: 150, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  };

  const onRegionChangeComplete = (region: Region, details?: { isGesture?: boolean }) => {
    if (details?.isGesture) moved.current = true;
    if (dragging.current) {
      dragging.current = false;
      Animated.spring(anim.lift, { toValue: 0, speed: 18, bounciness: 10, useNativeDriver: native }).start();
    }
    if (moved.current || !location.coordinate) setPin({ latitude: region.latitude, longitude: region.longitude });
  };

  const backToHere = () => {
    if (!location.coordinate) return;
    moved.current = false;
    setWhere('');
    setPin(location.coordinate);
    map.current?.animateToRegion(regionAround(location.coordinate, PIN_REGION_DELTA), 400);
  };

  const showPhoto = (uri: string) => {
    setPhoto(uri);
    anim.photo.setValue(0);
    Animated.spring(anim.photo, { toValue: 1, speed: 14, bounciness: 8, useNativeDriver: native }).start();
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('no camera', 'allow camera access in settings to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled) showPhoto(result.assets[0].uri);
  };

  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) showPhoto(result.assets[0].uri);
  };

  const finding = pin !== null && address?.pin !== pin;
  const street = finding ? null : (address?.street ?? null);
  const placeLabel = !pin ? 'near you' : finding ? 'finding the address…' : (street ?? 'no street name here');

  const send = async (withPhoto: boolean) => {
    if (sending || !pin) return;
    setSending(true);
    try {
      const suggestion = await addSuggestion({
        latitude: pin.latitude,
        longitude: pin.longitude,
        what: what.trim(),
        why: why.trim(),
        where: where.trim() || street || undefined,
        traits: traits.length > 0 ? traits : undefined,
        photo: withPhoto ? (photo ?? undefined) : undefined,
      });
      Keyboard.dismiss();
      setSaved({ what: suggestion.what, street: where.trim() || street, coordinate: pin });
    } catch (error) {
      console.warn(error);
      Alert.alert("couldn't save that", 'please try again.');
      setSending(false);
    }
  };

  const ready = canLeaveStep(step, { what, why, hasPin: pin !== null });
  const last = step === LAST_STEP;
  const nextLabel = !last ? 'next' : sending ? 'sending…' : 'send it in';
  const nextIcon = !last ? (
    <Icon name="arrowRight" size={22} color={colors.paper} strokeWidth={2.2} />
  ) : sending ? undefined : (
    <Icon name="arrowUp" size={22} color={colors.paper} strokeWidth={2.2} />
  );

  if (saved) {
    return <SuggestThanks what={saved.what} street={saved.street} coordinate={saved.coordinate} onDone={() => router.back()} />;
  }

  const pages: { key: string; page: ReactNode }[] = [
    {
      key: 'what',
      page: (
        <Page title="what is it?" hint="a name someone would recognise." scroll>
          <TextInput
            ref={whatInput}
            style={styles.whatInput}
            value={what}
            onChangeText={setWhat}
            placeholder="the blue door on 5th lane"
            placeholderTextColor={colors.faint}
            selectionColor={colors.blue}
            accessibilityLabel="what is it?"
            autoFocus
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => canLeaveStep(0, { what, why, hasPin: false }) && goTo(1)}
          />
        </Page>
      ),
    },
    {
      key: 'why',
      page: (
        <Page
          scroll
          title={'why is it\ninteresting?'}
          hint={'the important bit. not "a nice building" but "the windows are blacked out because it\'s a subway vent."'}
        >
          <TextInput
            ref={whyInput}
            style={styles.whyInput}
            value={why}
            onChangeText={setWhy}
            placeholder="start typing…"
            placeholderTextColor={colors.faint}
            selectionColor={colors.blue}
            accessibilityLabel="why is it interesting?"
            multiline
          />
          <Text style={styles.small}>IT&apos;S…</Text>
          <View style={styles.chips}>
            {SUGGEST_TRAITS.map((trait) => (
              <TraitChip
                key={trait}
                label={trait}
                on={traits.includes(trait)}
                onPress={() => setTraits((picked) => toggleTrait(picked, trait))}
              />
            ))}
          </View>
        </Page>
      ),
    },
    {
      key: 'where',
      page: (
        <Page title="where is it?" hint="move the map until the pin sits on it, or type the address.">
          <View style={styles.map}>
            <MapView
              ref={map}
              style={StyleSheet.absoluteFill}
              initialRegion={regionAround(FALLBACK_REGION, PIN_REGION_DELTA)}
              onMapReady={() => setMapReady(true)}
              showsCompass={false}
              pitchEnabled={false}
              toolbarEnabled={false}
              onRegionChange={onRegionChange}
              onRegionChangeComplete={onRegionChangeComplete}
              onPress={(e) => {
                moved.current = true;
                map.current?.animateToRegion(regionAround(e.nativeEvent.coordinate, PIN_REGION_DELTA), 300);
              }}
            />
            <View style={styles.pinSpot}>
              <Animated.View
                style={[
                  styles.pinShadow,
                  {
                    opacity: anim.lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }),
                    transform: [{ scale: anim.lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) }],
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.pin,
                  { transform: [{ translateY: anim.lift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }] },
                ]}
              >
                {/* A red head on an ink stem; it lifts off its shadow while the map moves. */}
                <Svg width={34} height={54} viewBox="0 0 34 54">
                  <Path d="M17 26v26" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
                  <Circle cx={17} cy={15} r={12} fill={colors.red} stroke={colors.paper} strokeWidth={3} />
                </Svg>
              </Animated.View>
            </View>
            {location.coordinate && (
              <Pressable
                style={styles.locate}
                onPress={backToHere}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="back to where I am"
              >
                <Icon name="locate" size={20} strokeWidth={1.9} />
              </Pressable>
            )}
          </View>
          <View style={[styles.card, styles.addressCard]}>
            <Icon name="pin" size={20} strokeWidth={1.9} />
            <TextInput
              style={styles.addressInput}
              value={where}
              onChangeText={setWhere}
              placeholder={placeLabel}
              placeholderTextColor={street ? colors.ink : colors.muted}
              selectionColor={colors.blue}
              accessibilityLabel="address"
              accessibilityHint="type an address to move the pin there"
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>
        </Page>
      ),
    },
    {
      key: 'photo',
      page: (
        <Page title="add a photo?" hint="it really helps people spot it.">
          <View style={styles.photoBox}>
            {photo ? (
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: anim.photo,
                    transform: [{ scale: anim.photo.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
                  },
                ]}
              >
                <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel="your photo" />
                <Pressable
                  style={styles.removePhoto}
                  onPress={() => setPhoto(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="remove the photo"
                >
                  <Icon name="close" size={16} strokeWidth={2.4} />
                </Pressable>
              </Animated.View>
            ) : (
              <View style={styles.photoButtons}>
                <Pressable style={[styles.card, styles.photoButton]} onPress={takePhoto} accessibilityRole="button">
                  <Icon name="camera" size={20} strokeWidth={1.9} />
                  <Text style={styles.photoButtonText}>take one</Text>
                </Pressable>
                <Pressable style={[styles.card, styles.photoButton]} onPress={choosePhoto} accessibilityRole="button">
                  <Icon name="image" size={20} strokeWidth={1.9} />
                  <Text style={styles.photoButtonText}>choose one</Text>
                </Pressable>
              </View>
            )}
          </View>
          {!photo && (
            <Pressable
              onPress={() => send(false)}
              disabled={sending}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityHint="sends it in without a photo"
            >
              <Text style={styles.skip}>skip</Text>
            </Pressable>
          )}
        </Page>
      ),
    },
  ];

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding" enabled={Platform.OS !== 'ios'}>
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <Pressable
            style={styles.close}
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="cancel"
          >
            <Icon name="close" size={16} strokeWidth={2.4} />
          </Pressable>
          <View style={styles.progress} accessible accessibilityLabel={`question ${step + 1} of ${SUGGEST_STEPS.length}`}>
            {SUGGEST_STEPS.map((name, i) => (
              <View
                key={name}
                style={[styles.segment, { backgroundColor: i < step ? colors.ink : i === step ? WORDMARK_INK : colors.track }]}
              />
            ))}
          </View>
          <Text style={styles.count}>
            {step + 1} of {SUGGEST_STEPS.length}
          </Text>
        </View>

        <View style={styles.viewport} onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}>
          <Animated.View
            style={[
              styles.track,
              { width: pageWidth * pages.length, transform: [{ translateX: Animated.multiply(anim.slide, -pageWidth) }] },
            ]}
          >
            {pages.map(({ key, page }, i) => (
              <View
                key={key}
                style={[styles.pageWrap, { width: pageWidth, pointerEvents: i === step ? 'auto' : 'none' }]}
                aria-hidden={i !== step}
              >
                {page}
              </View>
            ))}
          </Animated.View>
        </View>

        <View style={[styles.bottom, { paddingBottom: keyboardShown ? 12 : Math.max(insets.bottom, 16) + 8 }]}>
          <Pressable
            onPress={() => goTo(step - 1)}
            disabled={step === 0}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityState={{ disabled: step === 0 }}
            style={[styles.backButton, step === 0 && styles.backDisabled]}
          >
            <Text style={styles.back}>back</Text>
          </Pressable>
          <InkButton
            label={nextLabel}
            icon={nextIcon}
            iconAfter={!last}
            onPress={() => (last ? send(true) : goTo(step + 1))}
            disabled={!ready || sending}
            style={styles.next}
            accessibilityHint={last ? 'saves the place so walks can pass it' : undefined}
          />
        </View>
        <View style={{ height: keyboardRoom }} />
      </KeyboardAvoidingView>
    </View>
  );
}

function Page({ title, hint, scroll, children }: { title: string; hint: string; scroll?: boolean; children: ReactNode }) {
  const heading = (
    <>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
    </>
  );
  if (!scroll) {
    return (
      <View style={[styles.page, styles.pagePadding]}>
        {heading}
        {children}
      </View>
    );
  }
  // A page of text fields scrolls, so what is below a field can be reached
  // while the keyboard is up, and a drag puts the keyboard away.
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.pagePadding, styles.pageScroll]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      {heading}
      {children}
    </ScrollView>
  );
}

function TraitChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const [pop] = useState(() => new Animated.Value(1));
  const press = () => {
    pop.setValue(0.92);
    Animated.spring(pop, { toValue: 1, speed: 20, bounciness: 12, useNativeDriver: native }).start();
    onPress();
  };
  return (
    <Pressable onPress={press} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}>
      <Animated.View style={[styles.chip, on && styles.chipOn, { transform: [{ scale: pop }] }]}>
        <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const cardShadow = '0px 1px 2px rgba(0, 0, 0, 0.05), 0px 2px 10px rgba(0, 0, 0, 0.04)';
const buttonShadow = '0px 2px 8px rgba(0, 0, 0, 0.12)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 26 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: buttonShadow,
  },
  progress: { flex: 1, flexDirection: 'row', gap: 5 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  count: { fontSize: 13, fontWeight: '600', color: colors.muted, fontVariant: ['tabular-nums'] },

  viewport: { flex: 1, overflow: 'hidden' },
  track: { flex: 1, flexDirection: 'row' },
  pageWrap: { flex: 1 },
  page: { flex: 1 },
  pagePadding: { paddingHorizontal: 20 },
  pageScroll: { paddingBottom: 16 },
  title: { fontSize: 34, lineHeight: 37, fontWeight: '600', letterSpacing: -0.8, color: colors.ink, marginBottom: 12 },
  hint: { fontSize: 15, lineHeight: 21, color: colors.muted, marginBottom: 24 },

  whatInput: {
    fontSize: 24,
    color: colors.ink,
    paddingVertical: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.ink,
  },
  whyInput: {
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.2,
    color: colors.ink,
    minHeight: 96,
    maxHeight: 160,
    paddingVertical: 8,
    textAlignVertical: 'top',
    borderBottomWidth: 1.5,
    borderBottomColor: colors.ink,
  },
  small: { fontSize: 12.5, fontWeight: '600', letterSpacing: 0.3, color: colors.muted, marginTop: 18, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: colors.track, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.ink },
  chipText: { fontSize: 14, fontWeight: '500', color: colors.dim },
  chipTextOn: { color: colors.paper },

  map: { flex: 1, maxHeight: 360, minHeight: 180, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.track },
  pinSpot: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, pointerEvents: 'none' },
  pin: { position: 'absolute', left: -17, top: -52 },
  pinShadow: {
    position: 'absolute',
    left: -6,
    top: -2.5,
    width: 12,
    height: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  locate: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: buttonShadow,
  },
  card: { backgroundColor: '#fff', borderRadius: 18, boxShadow: cardShadow },
  addressCard: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingHorizontal: 16 },
  addressInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 14 },

  photoBox: {
    flex: 1,
    maxHeight: 300,
    minHeight: 180,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtons: { flexDirection: 'row', gap: 10 },
  photoButton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14 },
  photoButtonText: { fontSize: 15, fontWeight: '500', color: colors.ink },
  photo: { position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 24 },
  removePhoto: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: buttonShadow,
  },
  skip: { fontSize: 15, fontWeight: '600', color: colors.muted, textAlign: 'center', marginTop: 16 },

  bottom: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 16 },
  backButton: { paddingHorizontal: 10 },
  backDisabled: { opacity: 0.35 },
  back: { fontSize: 16, fontWeight: '600', color: colors.muted },
  next: { flex: 1 },
});
