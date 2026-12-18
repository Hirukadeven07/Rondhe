import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import InkButton from '@/components/InkButton';
import HandText from '@/components/HandText';
import Icon, { type IconName } from '@/components/Icon';
import MapPlaceMarker, { KIND_ICON } from '@/components/MapPlaceMarker';
import { formatClock, formatDistance, formatDuration } from '@/lib/format';
import type { Coordinate } from '@/lib/geo';
import { progressAlong } from '@/lib/route';
import type { Maneuver } from '@/services/routing';
import { fetchWalkingRoute } from '@/services/routing';
import { wanderMinutes, type Trip } from '@/services/trip';
import { walkView } from '@/services/walk';
import { setTrip, useTrip } from '@/state/trip';
import { colors, WALKING_SPEED } from '@/theme';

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
  useEffect(() => {
    latestTrip.current = trip;
  }, [trip]);

  // Off the line for a while: plan again from here, through the stops still ahead.
  const reroute = useCallback((position: Coordinate, nextStop: number | null) => {
    const current = latestTrip.current;
    reroutingNow.current = true;
    setRerouting(true);
    const ahead = nextStop === null ? [] : current.stops.slice(nextStop);
    fetchWalkingRoute([position, ...ahead, current.destination])
      .then((route) => {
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

  // Watch the location and the compass while walking.
  useEffect(() => {
    const subscriptions: Location.LocationSubscription[] = [];
    let cancelled = false;
    (async () => {
      const watch = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 3, timeInterval: 2000 },
        ({ coords }) => onPosition({ latitude: coords.latitude, longitude: coords.longitude }),
      );
      const compass = await Location.watchHeadingAsync((h) => {
        const next = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
        setHeading((previous) => (Math.abs(next - previous) > 4 ? next : previous));
      });
      if (cancelled) {
        watch.remove();
        compass.remove();
      } else {
        subscriptions.push(watch, compass);
      }
    })().catch((error) => console.warn(error));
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
        <Polyline coordinates={trip.route.line} strokeColor={colors.blue} strokeWidth={6} />
        {trip.stops.map((place, i) => (
          <MapPlaceMarker
            key={place.id}
            coordinate={place}
            kind={place.kind}
            title={place.name}
            faded={view.nextStop === null || i < view.nextStop}
          />
        ))}
        <Marker coordinate={trip.destination} anchor={{ x: 0.5, y: 0.5 }} title={trip.destination.name}>
          <View style={styles.endDot} />
        </Marker>
        <Marker coordinate={position} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges>
          {/* Following turns the map to the walker's heading, so the arrow points up. */}
          <WalkerArrow rotation={follow ? 0 : heading - cameraHeading} />
        </Marker>
      </MapView>

      <View style={[styles.topCard, { top: insets.top + 8 }]}>
        <View style={styles.turnRow}>
          <Icon name={turn.name} mirrored={turn.mirrored} size={64} color={colors.nightText} strokeWidth={1.5} />
          <View style={styles.turnText}>
            <Text style={styles.turnDistance}>{formatDistance(view.toNextStep)}</Text>
            <Text style={styles.turnStreet} numberOfLines={1}>
              {rerouting ? 'finding the way back...' : view.nextStepLabel}
            </Text>
          </View>
        </View>
        <View style={styles.nextRow}>
          <Icon name={nextStop ? KIND_ICON[nextStop.kind] : 'arrive'} size={34} color={colors.nightText} strokeWidth={1.6} />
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

      <ProgressRail trip={trip} along={progress.distanceAlong} top={insets.top + 260} />

      <Pressable
        onPress={overview}
        style={[styles.mapButton, styles.eyeButton, { bottom: insets.bottom + 120 }]}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="see the whole walk"
      >
        <Icon name="eye" size={40} strokeWidth={1.6} />
      </Pressable>
      <Pressable
        onPress={() => setFollow(true)}
        style={[styles.mapButton, styles.followButton, { bottom: insets.bottom + 120 }]}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="follow me"
      >
        <Icon name="locate" size={36} strokeWidth={1.5} color={follow ? colors.blue : colors.ink} />
      </Pressable>

      {view.arrived ? (
        <View style={[styles.arrived, { paddingBottom: insets.bottom + 20 }]}>
          <HandText size={34} color={colors.ink}>
            you made it.
          </HandText>
          <Text style={styles.arrivedText}>
            {trip.stops.length === 0
              ? `${formatDistance(trip.route.distance)} walked.`
              : `${formatDistance(trip.route.distance)} walked, ${trip.stops.length} nice ${trip.stops.length === 1 ? 'thing' : 'things'} on the way.`}
          </Text>
          <InkButton label="done" onPress={finish} style={styles.done} />
        </View>
      ) : (
        <View style={[styles.bottomBar, { bottom: insets.bottom + 10 }]}>
          <Stat value={formatClock(now, view.remaining / WALKING_SPEED)} label="arrival" />
          <Stat value={remainingTime.value} label={remainingTime.unit} />
          <Stat value={`+${wanderMins}`} label="wander" />
          <Stat value={formatDistance(view.remaining)} label="left" />
          <Pressable onPress={stop} style={styles.close} hitSlop={8} accessibilityRole="button" accessibilityLabel="stop wandering">
            <CloseCircle />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function CloseCircle() {
  return (
    <Svg width={54} height={54} viewBox="0 0 60 60">
      <Path
        d="M30 4 C14 4 4.5 15 4.5 30 C4.5 45 15 55.5 30 55.5 C45 55.5 55.5 45 55.5 30 C55.5 16 47 5.5 33 4.6"
        fill="none"
        stroke={colors.nightText}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path d="M22 22 C26 26 34 34 38 38.4 M38 22 C34 26 26 34 21.8 38" stroke={colors.nightText} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

/** The walker: a hand-drawn arrow pointing the way they face. */
function WalkerArrow({ rotation }: { rotation: number }) {
  return (
    <View style={styles.walker}>
      <View style={{ transform: [{ rotate: `${rotation}deg` }] }}>
        <Svg width={46} height={46} viewBox="0 0 46 46">
          <Path
            d="M23 5 C27 15 32 26 37 39 C32 35 27.5 32.5 23 31.5 C18.5 32.5 14 35 9 39 C14 26 19 15 23 5 Z"
            fill={colors.paper}
            stroke={colors.blue}
            strokeWidth={3}
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    </View>
  );
}

/**
 * The whole walk as a line up the left edge: the walker's dot climbs from
 * the start at the bottom to the destination at the top, past each stop.
 */
function ProgressRail({ trip, along, top }: { trip: Trip; along: number; top: number }) {
  const height = 260;
  const total = Math.max(trip.route.distance, 1);
  const y = (distance: number) => height - (Math.min(Math.max(distance, 0), total) / total) * height;

  return (
    <View style={[styles.rail, { top, height }]}>
      <View style={styles.railLine} />
      {trip.stops.map((place, i) => (
        <View key={place.id} style={[styles.railIcon, { top: y(trip.route.legEnds[i] ?? 0) - 16 }]}>
          <Icon
            name={KIND_ICON[place.kind]}
            size={32}
            color={trip.route.legEnds[i] < along ? colors.faint : colors.blue}
            strokeWidth={1.8}
          />
        </View>
      ))}
      <View style={[styles.railDot, { top: y(along) - 8 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  topCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 26,
    backgroundColor: colors.night,
    overflow: 'hidden',
  },
  turnRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 18, gap: 22 },
  turnText: { flex: 1 },
  turnDistance: { fontSize: 46, fontWeight: '700', color: colors.nightText, letterSpacing: -0.5 },
  turnStreet: { fontSize: 24, fontWeight: '500', color: '#CFCBC0' },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.nightLine,
  },
  nextName: { flex: 1, fontSize: 19, color: '#D8D5CB' },
  nextDistance: { fontSize: 19, color: colors.nightMuted },
  note: { color: colors.nightMuted, fontSize: 15, lineHeight: 20, paddingHorizontal: 22, paddingBottom: 14 },
  rail: { position: 'absolute', left: 14, width: 40, alignItems: 'center', pointerEvents: 'none' },
  railLine: { position: 'absolute', top: 0, bottom: 0, width: 1.5, backgroundColor: colors.faint },
  railIcon: { position: 'absolute' },
  railDot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.blue,
  },
  mapButton: { position: 'absolute', padding: 6 },
  eyeButton: { left: 16 },
  followButton: { right: 20 },
  bottomBar: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 26,
    backgroundColor: colors.night,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 12,
  },
  stat: { flexGrow: 1, flexShrink: 1, alignItems: 'center', paddingHorizontal: 2 },
  statValue: { fontSize: 23, fontWeight: '600', color: colors.nightText, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 15, color: colors.nightMuted, marginTop: 1 },
  close: { marginLeft: 4 },
  walker: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
  endDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.blue,
    borderWidth: 2,
    borderColor: colors.paper,
  },
  arrived: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 24,
    alignItems: 'center',
    gap: 8,
  },
  done: { alignSelf: 'stretch', marginHorizontal: 24, marginTop: 12 },
  arrivedText: { fontSize: 17, color: colors.muted, paddingHorizontal: 32, textAlign: 'center' },
});
