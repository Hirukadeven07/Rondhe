import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import MapView, { Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import InkButton from '@/components/InkButton';
import Icon from '@/components/Icon';
import WanderToggle from '@/components/WanderToggle';
import Wordmark from '@/components/Wordmark';
import MapPlaceMarker, { MapEndMarker } from '@/components/MapPlaceMarker';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { regionAround } from '@/lib/core';
import { formatDistance, formatDuration } from '@/lib/format';
import { FALLBACK_REGION, type Coordinate } from '@/lib/geo';
import { DEFAULT_WANDER_LEVEL, wanderDetail } from '@/lib/wanderStops';
import type { InterestingPlace } from '@/services/interesting';
import { searchPlaces, type Place } from '@/services/places';
import { findCandidates, planTrip, wanderMinutes, type Trip } from '@/services/trip';
import { setTrip } from '@/state/trip';
import { colors, paperAt, WALKING_SPEED } from '@/theme';

/** The outcome of one planning request, tagged with what was asked. */
type PlanResult = { key: string; trip: Trip; lookupFailed: boolean } | { key: string; error: string };

const tripSummary = (trip: Trip, lookupFailed: boolean) => {
  const time = formatDuration(trip.route.distance / WALKING_SPEED);
  if (trip.stops.length > 0) return `${formatDistance(trip.route.distance)} · ${time.value} ${time.unit} in all`;
  return lookupFailed
    ? `couldn't look for nice things just now. straight there, ${time.value} ${time.unit}. tap to look again.`
    : `nothing nice on the way. straight there, ${time.value} ${time.unit}.`;
};

export default function PlanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const input = useRef<TextInputInstance>(null);
  const location = useCurrentLocation();

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [found, setFound] = useState<{ query: string; places: Place[] }>({ query: '', places: [] });
  const [destination, setDestination] = useState<Place | null>(null);
  const [start, setStart] = useState<Coordinate | null>(null);
  const [level, setLevel] = useState(DEFAULT_WANDER_LEVEL);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<PlanResult | null>(null);
  const candidates = useRef<{ key: string; places: InterestingPlace[] } | null>(null);

  // Results stay up after the keyboard goes, until a place is picked.
  const searchText = destination ? '' : query.trim();
  const results = searchText.length >= 2 && found.query === searchText ? found.places : [];

  // What is being planned right now; a new key means a new plan is due.
  const planKey =
    destination && start
      ? `${start.latitude},${start.longitude}|${destination.latitude},${destination.longitude}|${level}|${attempt}`
      : null;
  const plan =
    planKey === null
      ? ({ status: 'idle' } as const)
      : result?.key !== planKey
        ? ({ status: 'finding' } as const)
        : 'trip' in result
          ? ({ status: 'ready', trip: result.trip, lookupFailed: result.lookupFailed } as const)
          : ({ status: 'failed', message: result.error } as const);

  // Centre on the walker once we know where they are and the map can move.
  // Apple Maps ignores a camera move before the map is ready, and a cached
  // fix often arrives first.
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    if (mapReady && location.coordinate) map.current?.animateToRegion(regionAround(location.coordinate), 600);
  }, [mapReady, location.coordinate]);

  // Search as you type.
  useEffect(() => {
    if (searchText.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(searchText, location.coordinate, controller.signal)
        .then((places) => setFound({ query: searchText, places }))
        .catch(() => {
          if (!controller.signal.aborted) setFound({ query: searchText, places: [] });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText, location.coordinate]);

  // Plan the walk whenever the destination or the level changes.
  useEffect(() => {
    if (!planKey || !destination || !start) return;
    const controller = new AbortController();
    const { signal } = controller;
    const padding = { top: insets.top + 200, bottom: 320, left: 50, right: 50 };
    map.current?.fitToCoordinates([start, destination], { edgePadding: padding, animated: true });

    (async () => {
      // A failed map search is not kept, so another level or a tap tries again.
      const placesKey = `${start.latitude},${start.longitude}|${destination.latitude},${destination.longitude}`;
      let places = candidates.current?.key === placesKey ? candidates.current.places : null;
      let lookupFailed = false;
      if (!places) {
        const found = await findCandidates(start, destination, signal);
        places = found.places;
        lookupFailed = !found.complete;
        candidates.current = found.complete ? { key: placesKey, places } : null;
      }
      const trip = await planTrip({ start, destination, level, candidates: places, signal });
      if (signal.aborted) return;
      setResult({ key: planKey, trip, lookupFailed });
      map.current?.fitToCoordinates(trip.route.line, { edgePadding: padding, animated: true });
    })().catch((error: unknown) => {
      if (signal.aborted) return;
      console.warn(error);
      setResult({ key: planKey, error: "couldn't plan that walk. tap to try again." });
    });

    return () => controller.abort();
  }, [planKey, destination, start, level, insets.top]);

  const choose = useCallback(
    (place: Place) => {
      setDestination(place);
      setStart(location.coordinate);
      setQuery(place.label);
      setFocused(false);
      Keyboard.dismiss();
      input.current?.blur();
    },
    [location.coordinate],
  );

  const clear = () => {
    setQuery('');
    setDestination(null);
    input.current?.focus();
  };

  const onChangeText = (text: string) => {
    setQuery(text);
    if (destination) setDestination(null);
  };

  const findTheWay = () => {
    if (results[0]) choose(results[0]);
    else input.current?.focus();
  };

  const startWandering = () => {
    if (plan.status !== 'ready') return;
    setTrip(plan.trip);
    router.push('/walk');
  };

  const recentre = async () => {
    const here = (await location.refresh()) ?? location.coordinate;
    if (here) map.current?.animateToRegion(regionAround(here), 500);
  };

  const showResults = results.length > 0;
  const trip = plan.status === 'ready' ? plan.trip : null;
  const lookupFailed = plan.status === 'ready' && plan.lookupFailed && plan.trip.stops.length === 0;

  let status: string | null = null;
  if (location.status === 'denied') status = 'rondhe needs your location to plan a walk. tap to allow it.';
  else if (plan.status === 'finding') status = 'finding nice things...';
  else if (plan.status === 'failed') status = plan.message;
  else if (trip) status = tripSummary(trip, lookupFailed);

  const onStatusPress = () => {
    if (location.status === 'denied') Linking.openSettings();
    else if (plan.status === 'failed' || lookupFailed) setAttempt((n) => n + 1);
  };

  return (
    <View style={styles.screen}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={FALLBACK_REGION}
        onMapReady={() => setMapReady(true)}
        showsUserLocation={location.status === 'ready'}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        onPress={() => focused && Keyboard.dismiss()}
      >
        {destination && start && !trip && (
          <Polyline coordinates={[start, destination]} strokeColor={colors.muted} strokeWidth={3} lineDashPattern={[6, 8]} />
        )}
        {trip && (
          <>
            {/* A paper edge keeps the ink line clear of the streets under it. */}
            <Polyline coordinates={trip.route.line} strokeColor={colors.paper} strokeWidth={10} />
            <Polyline coordinates={trip.route.line} strokeColor={colors.ink} strokeWidth={4.5} />
          </>
        )}
        {trip?.stops.map((stop) => (
          <MapPlaceMarker key={stop.id} coordinate={stop} kind={stop.kind} title={stop.name} />
        ))}
        {destination && <MapEndMarker coordinate={destination} title={destination.name} />}
      </MapView>

      {/* Washes the map toward paper, and fades it out under the text. */}
      <View style={[StyleSheet.absoluteFill, styles.wash]} />
      <LinearGradient
        colors={[colors.paper, paperAt(0.92), paperAt(0)]}
        locations={[0, 0.55, 1]}
        style={[styles.topFade, { height: insets.top + (destination ? 230 : 190) }]}
      />
      <LinearGradient
        colors={[paperAt(0), paperAt(0.9), paperAt(0.96)]}
        locations={[0, 0.45, 1]}
        style={styles.bottomFade}
      />

      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + 24 }]}>
          <View style={styles.titleRow}>
            <Wordmark height={62} />
            <Pressable
              onPress={() => router.push('/suggest')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="suggest a place"
              style={({ pressed }) => [styles.suggest, pressed && styles.suggestPressed]}
            >
              <Icon name="plus" size={22} color={colors.paper} strokeWidth={2.4} />
            </Pressable>
          </View>

          {destination && !focused && (
            <View style={styles.field}>
              <Icon name="locate" size={18} color={colors.ink} strokeWidth={2.2} />
              <Text style={styles.fieldText}>current location</Text>
            </View>
          )}
          <View style={styles.field}>
            {destination && !focused ? (
              // A picked place reads as text, cut short with an ellipsis; tap to change it.
              <Pressable
                style={styles.inputText}
                onPress={() => setFocused(true)}
                accessibilityRole="button"
                accessibilityLabel={`to ${destination.label}. tap to change`}
              >
                <Text style={styles.fieldText} numberOfLines={1}>
                  {destination.label}
                </Text>
              </Pressable>
            ) : (
              <TextInput
                ref={input}
                style={styles.input}
                value={query}
                onChangeText={onChangeText}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={findTheWay}
                autoFocus={focused}
                placeholder="where to?"
                placeholderTextColor={colors.faint}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                selectionColor={colors.blue}
                accessibilityLabel="where to?"
              />
            )}
            {focused && query.length > 0 && (
              <Pressable onPress={clear} hitSlop={10} accessibilityRole="button" accessibilityLabel="clear">
                <Icon name="close" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {showResults && (
            <View style={styles.results}>
              {results.map((place, i) => (
                <Pressable
                  key={`${place.label}-${i}`}
                  onPress={() => choose(place)}
                  style={({ pressed }) => [styles.result, i > 0 && styles.resultDivider, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.resultText} numberOfLines={1}>
                    {place.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.spacer} />

        <View style={[styles.bottom, { paddingBottom: insets.bottom + 18 }]}>
          <Pressable
            onPress={recentre}
            style={styles.recentre}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="show where I am"
          >
            <Icon name="locate" size={34} strokeWidth={1.5} />
          </Pressable>

          <WanderToggle
            value={level}
            onChange={setLevel}
            detail={wanderDetail(level, trip && !lookupFailed ? { minutes: wanderMinutes(trip), stops: trip.stops.length } : undefined)}
          />

          {status && (
            <Pressable onPress={onStatusPress} disabled={location.status !== 'denied' && plan.status !== 'failed' && !lookupFailed}>
              <Text style={styles.status} numberOfLines={2}>
                {status}
              </Text>
            </Pressable>
          )}

          {destination ? (
            <InkButton
              label="start wandering"
              onPress={startWandering}
              dimmed={plan.status !== 'ready'}
              style={styles.mainButton}
              icon={<Icon name="arrowUp" size={22} color={colors.paper} strokeWidth={2.2} />}
            />
          ) : (
            <InkButton
              label="find the way"
              onPress={findTheWay}
              style={styles.mainButton}
              icon={<Icon name="search" size={22} color={colors.paper} strokeWidth={2.2} />}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  wash: { backgroundColor: paperAt(0.28), pointerEvents: 'none' },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
  bottomFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 360, pointerEvents: 'none' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'box-none' },
  header: { paddingHorizontal: 24 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  // An ink rounded square, like the stop markers on the map.
  suggest: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestPressed: { backgroundColor: colors.red, transform: [{ scale: 0.94 }] },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 2,
    borderBottomColor: colors.line,
    minHeight: 52,
  },
  fieldText: { fontSize: 20, color: colors.ink },
  input: { flex: 1, fontSize: 20, color: colors.ink, paddingVertical: 12 },
  inputText: { flex: 1, paddingVertical: 12 },
  results: {
    marginTop: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  result: { paddingVertical: 14 },
  resultDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.faint },
  resultText: { fontSize: 17, color: colors.ink },
  pressed: { opacity: 0.5 },
  spacer: { flex: 1, pointerEvents: 'none' },
  bottom: { gap: 6, pointerEvents: 'box-none' },
  mainButton: { marginHorizontal: 24 },
  recentre: { alignSelf: 'flex-end', marginRight: 24, marginBottom: 4, padding: 4 },
  status: { textAlign: 'center', fontSize: 16, color: colors.muted, paddingHorizontal: 32, marginTop: 6 },
});
