import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { TICK_OUTLINE, TICK_VIEWBOX } from '@/brand/tick';
import InkButton from '@/components/InkButton';
import Icon, { type IconName } from '@/components/Icon';
import MapPlaceMarker, { KIND_ICON, MapEndMarker } from '@/components/MapPlaceMarker';
import { formatClock, formatDistance, formatDuration } from '@/lib/format';
import type { Coordinate } from '@/lib/geo';
import { progressAlong } from '@/lib/route';
import type { Maneuver } from '@/services/routing';
import { fetchWalkingRoute } from '@/services/routing';
import { wanderMinutes, type Trip } from '@/services/trip';
import { walkView } from '@/services/walk';
import { setTrip, useTrip } from '@/state/trip';
import { colors, paperAt, WALKING_SPEED } from '@/theme';

const MANEUVER_ICON: Record<Maneuver, { name: IconName; mirrored?: boolean }> = {
  depart: { name: 'arrowUp' },
  straight: { name: 'arrowUp' },
  'slight right': { name: 'slightRight' },
  right: { name: 'turnRight' },
  'sharp right': { name: 'sharpRight' },
  uturn: { name: 'uturn' },
  'slight left': { name: 'slightRight', mirrored: true },
  left: { name: 'turnRight', mirrored: true },
  'sharp left': { name: 'sharpRight', mirrored: true },
  arrive: { name: 'arrive' },
};

/** Fixes in a row that must be off the line before the walk is re-planned. */
const OFF_ROUTE_FIXES = 3;

export default function WalkScreen() {
  const trip = useTrip();
  if (!trip) return <Redirect href="/" />;
  return <Walk trip={trip} />;
}

function Walk({ trip }: { trip: Trip }) {
  useKeepAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);

  // Where the walker is, and where that puts them on the route.
  const [fix, setFix] = useState(() => ({
    position: trip.start,
    progress: progressAlong(trip.route.line, trip.start, 0),
  }));
  const [heading, setHeading] = useState(0);
  const [cameraHeading, setCameraHeading] = useState(0);
  const [follow, setFollow] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [rerouting, setRerouting] = useState(false);
  // Fixed at the start: a re-plan from mid-walk would skew it.
  const [wanderMins] = useState(() => wanderMinutes(trip));

  // Read by the location callback, which outlives any one render.
  const latestTrip = useRef(trip);
  const segmentHint = useRef(0);
  const offRouteFixes = useRef(0);
  const reroutingNow = useRef(false);
  const walking = useRef(true);
  useEffect(() => {
    latestTrip.current = trip;
  }, [trip]);
  useEffect(() => {
    walking.current = true;
    return () => {
      walking.current = false;
    };
  }, []);

  // Off the line for a while: plan again from here, through the stops still ahead.
  const reroute = useCallback((position: Coordinate, nextStop: number | null) => {
    const current = latestTrip.current;
    reroutingNow.current = true;
    setRerouting(true);
    const ahead = nextStop === null ? [] : current.stops.slice(nextStop);
    fetchWalkingRoute([position, ...ahead, current.destination])
      .then((route) => {
        // The walk may have ended while the new way was being found.
        if (!walking.current) return;
        const next = { ...current, stops: ahead, route };
        latestTrip.current = next;
        segmentHint.current = 0;
        setTrip(next);
        setFix((f) => ({ position: f.position, progress: progressAlong(route.line, f.position, 0) }));
      })
      .catch((error) => console.warn(error))
      .finally(() => {
        reroutingNow.current = false;
        offRouteFixes.current = 0;
        setRerouting(false);
      });
  }, []);

  const onPosition = useCallback(
    (position: Coordinate) => {
      const current = latestTrip.current;
      const line = current.route.line;
      const progress = progressAlong(line, position, Math.min(segmentHint.current, Math.max(0, line.length - 2)));
      // Allow a little backtracking, but never to an earlier pass of a loop.
      segmentHint.current = Math.max(0, progress.segment - 2);
      setFix({ position, progress });

      const view = walkView(current, progress);
      offRouteFixes.current = view.offRoute && !view.arrived ? offRouteFixes.current + 1 : 0;
      if (offRouteFixes.current >= OFF_ROUTE_FIXES && !reroutingNow.current) reroute(position, view.nextStop);
    },
    [reroute],
  );

  // Watch the location and the compass while walking. Each watch is kept
  // as soon as it starts, so one failing (a phone with no compass) cannot
  // leave the other running after the walk.
  useEffect(() => {
    const subscriptions: Location.LocationSubscription[] = [];
    let cancelled = false;
    const keep = (subscription: Location.LocationSubscription) => {
      if (cancelled) subscription.remove();
      else subscriptions.push(subscription);
    };
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 3, timeInterval: 2000 },
      ({ coords }) => onPosition({ latitude: coords.latitude, longitude: coords.longitude }),
    )
      .then(keep)
      .catch((error) => console.warn(error));
    // The compass only turns the map; walking works without it.
    Location.watchHeadingAsync((h) => {
      const next = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      setHeading((previous) => (Math.abs(next - previous) > 4 ? next : previous));
    })
      .then(keep)
      .catch((error) => console.warn(error));
    const clock = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      cancelled = true;
      subscriptions.forEach((s) => s.remove());
      clearInterval(clock);
    };
  }, [onPosition]);

  const { position, progress } = fix;
  const view = useMemo(() => walkView(trip, progress), [trip, progress]);

  // Keep the walker in the middle, facing the way they walk.
  useEffect(() => {
    if (!follow) return;
    map.current?.animateCamera({ center: position, heading, pitch: 0, altitude: 700, zoom: 17 }, { duration: 600 });
  }, [follow, position, heading]);

  const overview = () => {
    setFollow(false);
    map.current?.fitToCoordinates(trip.route.line, {
      edgePadding: { top: insets.top + 200, bottom: 160, left: 60, right: 50 },
      animated: true,
    });
  };

  const onRegionChangeComplete = useCallback(async () => {
    const camera = await map.current?.getCamera();
    if (camera) setCameraHeading(camera.heading);
  }, []);

  const stop = () =>
    Alert.alert('stop wandering?', undefined, [
      { text: 'keep going', style: 'cancel' },
      {
        text: 'stop',
        style: 'destructive',
        onPress: () => {
          setTrip(null);
          router.back();
        },
      },
    ]);

  const finish = () => {
    setTrip(null);
    router.back();
  };

  const remainingTime = formatDuration(view.remaining / WALKING_SPEED);
  const turn = view.nextStep ? MANEUVER_ICON[view.nextStep.maneuver] : MANEUVER_ICON.arrive;
  const nextStop = view.nextStop === null ? null : trip.stops[view.nextStop];

  return (
    <View style={styles.screen}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialCamera={{ center: trip.start, heading: 0, pitch: 0, altitude: 700, zoom: 17 }}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        onPanDrag={() => follow && setFollow(false)}
        onRegionChangeComplete={onRegionChangeComplete}
      >
        {/* A paper edge keeps the ink line clear of the streets under it. */}
        <Polyline coordinates={trip.route.line} strokeColor={colors.paper} strokeWidth={11} />
        <Polyline coordinates={trip.route.line} strokeColor={colors.ink} strokeWidth={5} />
        {trip.stops.map((place, i) => (
          <MapPlaceMarker
            key={place.id}
            coordinate={place}
            kind={place.kind}
            title={place.name}
            faded={view.nextStop === null || i < view.nextStop}
          />
        ))}
        <MapEndMarker coordinate={trip.destination} title={trip.destination.name} />
        <Marker coordinate={position} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges>
          {/* Following turns the map to the walker's heading, so the arrow points up. */}
          <WalkerArrow rotation={follow ? 0 : heading - cameraHeading} />
        </Marker>
      </MapView>

      {/* As on the plan screen: the map washes toward paper and fades out under the words. */}
      <View style={[StyleSheet.absoluteFill, styles.wash]} />
      <LinearGradient
        colors={[colors.paper, paperAt(0.95), paperAt(0)]}
        locations={[0, 0.62, 1]}
        style={[styles.fade, { top: 0, height: insets.top + 270 }]}
      />
      {!view.arrived && (
        <LinearGradient
          colors={[paperAt(0), paperAt(0.92), colors.paper]}
          locations={[0, 0.4, 1]}
          style={[styles.fade, { bottom: 0, height: insets.bottom + 250 }]}
        />
      )}

      <View style={[styles.top, { top: insets.top + 20 }]}>
        <View style={styles.turnRow}>
          <View style={styles.turnBadge}>
            <Icon name={turn.name} mirrored={turn.mirrored} size={36} color={colors.paper} strokeWidth={2.4} />
          </View>
          <View style={styles.turnText}>
            <Text style={styles.turnDistance}>{formatDistance(view.toNextStep)}</Text>
            <Text style={styles.turnStreet} numberOfLines={1}>
              {rerouting ? 'finding the way back...' : view.nextStepLabel}
            </Text>
          </View>
        </View>
        <View style={styles.rule} />
        <View style={styles.nextRow}>
          <View style={[styles.nextBadge, !nextStop && styles.nextBadgeEnd]}>
            <Icon name={nextStop ? KIND_ICON[nextStop.kind] : 'arrive'} size={16} color={colors.paper} strokeWidth={2.1} accent={colors.red} />
          </View>
          <Text style={styles.nextName} numberOfLines={1}>
            {nextStop ? nextStop.name : trip.destination.name}
          </Text>
          <Text style={styles.nextDistance}>{formatDistance(view.toNextStop)}</Text>
        </View>
        {nextStop?.note && view.toNextStop < 60 && (
          <Text style={styles.note} numberOfLines={3}>
            {nextStop.note}
          </Text>
        )}
      </View>

      <ProgressRail trip={trip} along={progress.distanceAlong} top={insets.top + 250} />

      {view.arrived ? (
        <View style={[styles.arrived, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <Svg width={96} height={58} viewBox={TICK_VIEWBOX} accessible accessibilityRole="image" accessibilityLabel="arrived">
            <Path d={TICK_OUTLINE} fill={colors.red} />
          </Svg>
          <Text style={styles.arrivedTitle} accessibilityRole="header">
            you made it.
          </Text>
          <Text style={styles.arrivedText}>
            {trip.stops.length === 0
              ? `${formatDistance(trip.route.distance)} walked.`
              : `${formatDistance(trip.route.distance)} walked, ${trip.stops.length} nice ${trip.stops.length === 1 ? 'thing' : 'things'} on the way.`}
          </Text>
          <InkButton label="done" onPress={finish} style={styles.done} />
        </View>
      ) : (
        <>
          <Pressable
            onPress={overview}
            style={[styles.mapButton, styles.eyeButton, { bottom: insets.bottom + 168 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="see the whole walk"
          >
            <Icon name="eye" size={30} strokeWidth={1.7} />
          </Pressable>
          <Pressable
            onPress={() => setFollow(true)}
            style={[styles.mapButton, styles.followButton, { bottom: insets.bottom + 168 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="follow me"
          >
            <Icon name="locate" size={28} strokeWidth={1.6} color={follow ? colors.red : colors.ink} />
          </Pressable>
          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <View style={styles.stats}>
              <Stat value={formatClock(now, view.remaining / WALKING_SPEED)} label="arrival" />
              <Stat value={remainingTime.value} label={remainingTime.unit} />
              <Stat value={`+${wanderMins}`} label="wander" highlight />
              <Stat value={formatDistance(view.remaining)} label="left" />
            </View>
            <InkButton
              label="end walk"
              onPress={stop}
              icon={<Icon name="close" size={16} color={colors.paper} strokeWidth={2.4} />}
              style={styles.endButton}
            />
          </View>
        </>
      )}
    </View>
  );
}

function Stat({ value, label, highlight }: { value: string; label: string; highlight?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, highlight && styles.statHighlight]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** The walker: a red arrow pointing the way they face, in a soft red halo. */
function WalkerArrow({ rotation }: { rotation: number }) {
  return (
    <View style={styles.walker}>
      <View style={styles.walkerHalo} />
      <View style={{ transform: [{ rotate: `${rotation}deg` }] }}>
        <Svg width={34} height={34} viewBox="0 0 34 34">
          <Path d="M17 3 L29 29 L17 23 L5 29 Z" fill={colors.red} stroke={colors.paper} strokeWidth={3} strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

/**
 * The whole walk as a track up the left edge: red fills it from the start at
 * the bottom to the walker, past each stop on the way to the destination at the top.
 */
function ProgressRail({ trip, along, top }: { trip: Trip; along: number; top: number }) {
  const height = 250;
  const total = Math.max(trip.route.distance, 1);
  const y = (distance: number) => height - (Math.min(Math.max(distance, 0), total) / total) * height;

  return (
    <View style={[styles.rail, { top, height }]}>
      <View style={styles.railTrack} />
      <View style={[styles.railDone, { top: y(along) }]} />
      {trip.stops.map((place, i) => (
        <View
          key={place.id}
          style={[styles.railStop, { top: y(trip.route.legEnds[i] ?? 0) - 12 }, trip.route.legEnds[i] < along && styles.railStopPassed]}
        >
          <Icon
            name={KIND_ICON[place.kind]}
            size={14}
            color={colors.paper}
            strokeWidth={2.2}
            accent={trip.route.legEnds[i] < along ? undefined : colors.red}
          />
        </View>
      ))}
      <View style={[styles.railWalker, { top: y(along) - 9 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  wash: { backgroundColor: paperAt(0.2), pointerEvents: 'none' },
  fade: { position: 'absolute', left: 0, right: 0, pointerEvents: 'none' },
  top: { position: 'absolute', left: 24, right: 24 },
  turnRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  turnBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnText: { flex: 1 },
  turnDistance: { fontSize: 38, fontWeight: '700', color: colors.ink, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  turnStreet: { fontSize: 19, fontWeight: '500', color: colors.dim, marginTop: -2 },
  // The same ink underline as the search field on the plan screen.
  rule: { height: 1.5, backgroundColor: colors.ink, marginTop: 16, marginBottom: 2 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  nextBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBadgeEnd: { backgroundColor: colors.red },
  nextName: { flex: 1, fontSize: 17, fontWeight: '500', color: colors.ink },
  nextDistance: { fontSize: 17, color: colors.muted, fontVariant: ['tabular-nums'] },
  note: { fontSize: 15, lineHeight: 20, color: colors.dim, paddingLeft: 40 },
  rail: { position: 'absolute', left: 18, width: 30, alignItems: 'center', pointerEvents: 'none' },
  railTrack: { position: 'absolute', top: 0, bottom: 0, width: 5, borderRadius: 3, backgroundColor: colors.track },
  railDone: { position: 'absolute', bottom: 0, width: 5, borderRadius: 3, backgroundColor: colors.red },
  railStop: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railStopPassed: { backgroundColor: colors.passed },
  railWalker: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.paper,
  },
  mapButton: { position: 'absolute', padding: 6 },
  eyeButton: { left: 18 },
  followButton: { right: 18 },
  bottom: { position: 'absolute', left: 24, right: 24, bottom: 0 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statValue: { fontSize: 22, fontWeight: '600', color: colors.ink, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  statHighlight: { color: colors.red },
  statLabel: { fontSize: 13, color: colors.muted, marginTop: 1 },
  endButton: { marginTop: 14 },
  walker: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
  walkerHalo: { position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(232, 25, 63, 0.14)' },
  arrived: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 30,
    paddingHorizontal: 24,
    alignItems: 'center',
    boxShadow: '0px -6px 24px rgba(21, 20, 19, 0.08)',
  },
  arrivedTitle: { fontSize: 34, fontWeight: '600', letterSpacing: -0.8, color: colors.ink, marginTop: 16 },
  arrivedText: { fontSize: 16, lineHeight: 23, color: colors.dim, textAlign: 'center', marginTop: 8, paddingHorizontal: 8 },
  done: { alignSelf: 'stretch', marginTop: 18 },
});
